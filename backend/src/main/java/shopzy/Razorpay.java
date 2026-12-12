package shopzy;

import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import java.nio.charset.StandardCharsets;
import java.util.*;
import com.fasterxml.jackson.databind.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.BAD_GATEWAY;
import static shopzy.StoreService.require;

@Component
class Razorpay {
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private final ObjectMapper json;
    private final String key;
    private final String secret;

    Razorpay(ObjectMapper json,@Value("${RAZORPAY_KEY_ID:}") String key,
             @Value("${RAZORPAY_KEY_SECRET:}") String secret) {
        this.json=json;
        this.key=key;
        this.secret=secret;
    }

    String publicKey() { return key; }

    boolean enabled() { return key.startsWith("rzp_test_") && !secret.isBlank(); }

    private JsonNode request(String path, Object data) {
        require(enabled(),"Razorpay test mode is unavailable");
        try {
            String auth=Base64.getEncoder().encodeToString((key+":"+secret).getBytes(StandardCharsets.UTF_8));
            var builder=HttpRequest.newBuilder(URI.create("https://api.razorpay.com/v1/"+path))
                .timeout(Duration.ofSeconds(12)).header("Authorization","Basic "+auth);
            if(data!=null) builder.header("Content-Type","application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(data)));
            var response=client.send(builder.build(),HttpResponse.BodyHandlers.ofString());
            if(response.statusCode()/100==2) return json.readTree(response.body());
        } catch(InterruptedException ex) {
            Thread.currentThread().interrupt();
        } catch(java.io.IOException ignored) {
            // Do not expose provider responses or credentials to clients.
        }
        throw new ResponseStatusException(BAD_GATEWAY,"Cannot reach Razorpay test API. Please retry.");
    }

    String create(Payment payment) {
        String id=request("orders",Map.of("amount",payment.amount*100,"currency","INR",
            "receipt",payment.reference)).path("id").asText();
        require(id.matches("order_[A-Za-z0-9]+"),"Invalid Razorpay order");
        return id;
    }

    void verify(Payment order,String payment,String signature) {
        require(payment!=null && payment.matches("pay_[A-Za-z0-9]+") && enabled() && ShopRules.signed(secret,order.providerOrder,payment,signature),
            "Invalid payment signature");
        JsonNode data=request("payments/"+payment,null);
        require(captured(order,data),"Payment not captured yet. Retry verification.");
    }

    boolean captured(Payment order, JsonNode data) {
        return order.providerOrder.equals(data.path("order_id").asText())
            && data.path("amount").asLong()==order.amount*100 && "INR".equals(data.path("currency").asText())
            && "captured".equals(data.path("status").asText());
    }

    String reconcile(Payment order) {
        JsonNode items=request("orders/"+order.providerOrder+"/payments",null).path("items");
        require(items.isArray(),"Unable to confirm payment state");
        for(JsonNode item:items) {
            if(captured(order,item)) return item.path("id").asText();
            require("failed".equals(item.path("status").asText()),"Payment still processing. Check back shortly.");
        }
        return null;
    }
}
