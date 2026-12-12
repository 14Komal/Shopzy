package shopzy;

import com.fasterxml.jackson.databind.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.junit.jupiter.api.Assertions.*;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import static org.mockito.Mockito.*;

@SpringBootTest(properties={
    "spring.datasource.url=jdbc:h2:mem:shop;MODE=MySQL;DB_CLOSE_DELAY=-1",
    "spring.datasource.password=test",
    "spring.jpa.hibernate.ddl-auto=create-drop",
    "shopzy.secret=01234567890123456789012345678901",
    "shopzy.allowed-origins=https://shopzy-rho.vercel.app",
    "shopzy.demo=shopzy-test-123"
})
@AutoConfigureMockMvc
class StoreTest {
    @MockitoBean Razorpay gateway;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    private ResultActions call(MockHttpServletRequestBuilder request, String token, String body) throws Exception {
        if (token != null) request.header("Authorization","Bearer "+token);
        if (body != null) request.contentType("application/json").content(body);
        return mvc.perform(request);
    }

    private JsonNode ok(MockHttpServletRequestBuilder request, String token, String body) throws Exception {
        var result = call(request,token,body).andExpect(status().isOk()).andReturn();
        return json.readTree(result.getResponse().getContentAsByteArray());
    }

    private String login(String role) throws Exception {
        return ok(post("/api/login"),null,"""
            {"email":"%s@shopzy.test","password":"shopzy-test-123"}
            """.formatted(role)).get("token").asText();
    }

    @Test void readinessAndCors() throws Exception {
        mvc.perform(get("/api/health")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("UP"));
        String origin="https://shopzy-rho.vercel.app";
        mvc.perform(options("/api/me").header("Origin",origin)
            .header("Access-Control-Request-Method","GET")
            .header("Access-Control-Request-Headers","Authorization,Content-Type"))
            .andExpect(status().isOk()).andExpect(header().string("Access-Control-Allow-Origin",origin));
        mvc.perform(options("/api/me").header("Origin","https://unrelated.example")
            .header("Access-Control-Request-Method","GET")).andExpect(status().isForbidden());
        mvc.perform(get("/api/me").header("Origin",origin)).andExpect(status().isUnauthorized());
    }

    @Test void registrationAndRevocation() throws Exception {
        String data = """
            {"name":"New user","email":"new@example.org","password":"test-pass-123","role":"ADMIN"}
            """;
        var result = ok(post("/api/register"),null,data);
        assertEquals("CUSTOMER",result.at("/user/role").asText());
        assertFalse(result.get("user").has("password"));
        String token = result.get("token").asText();
        call(post("/api/register"),null,data).andExpect(status().isBadRequest());
        call(get("/api/me"),null,null).andExpect(status().isUnauthorized());
        ok(post("/api/logout"),token,null);
        call(get("/api/me"),token,null).andExpect(status().isUnauthorized());
    }

    @Test void checkoutAndFulfilment() throws Exception {
        String buyer = login("customer");
        String seller = login("seller");
        var item = ok(get("/api/products"),null,null).get(0);
        long id = item.get("id").asLong();
        call(put("/api/products/"+id),buyer,item.toString()).andExpect(status().isForbidden());
        ok(put("/api/lists/wishlist/"+id+"?quantity=1"),buyer,null);
        ok(put("/api/lists/cart/"+id+"?quantity=2"),buyer,null);
        ok(post("/api/addresses"),buyer,"""
            {"recipient":"Aditi","street":"10 Market Road","phone":"9876543210",
             "city":"Pune","state":"Maharashtra","pin":"411001"}
            """);
        long address = ok(get("/api/me"),buyer,null).at("/addresses/0/id").asLong();
        String payment = """
            {"address":%d,"payment":"UPI","total":%d}
            """;
        call(post("/api/checkout"),buyer,payment.formatted(address,1)).andExpect(status().isBadRequest());
        assertEquals(item.get("stock"),ok(get("/api/products"),null,null).at("/0/stock"));
        ok(post("/api/checkout"),buyer,payment.formatted(address,2*item.get("price").asInt()));
        var profile = ok(get("/api/me"),buyer,null);
        assertEquals(1,profile.get("entries").size());
        assertEquals("wishlist",profile.at("/entries/0/kind").asText());
        assertEquals(item.get("stock").asInt()-2,ok(get("/api/products"),null,null).at("/0/stock").asInt());
        String path = "/api/orders/"+profile.at("/orders/0/id").asLong()+"?status=";
        call(put(path+"Delivered"),seller,null).andExpect(status().isBadRequest());
        ok(put(path+"Packed"),seller,null);
        ok(put(path+"Shipped"),login("admin"),null);
        assertEquals("Shipped",ok(get("/api/me"),buyer,null).at("/orders/0/status").asText());
    }

    @Test void standaloneRules() { RulesCheck.main(new String[0]); }

    private String customer(String email) throws Exception {
        return ok(post("/api/register"),null,"""
            {"name":"Tester","email":"%s","password":"safe-demo-pass"}
            """.formatted(email)).get("token").asText();
    }

    @Test void catalogDiscoveryAndAdminControls() throws Exception {
        var catalog = ok(get("/api/products"),null,null);
        assertEquals(64,catalog.size());
        String buyer=customer("interests@example.org");
        ok(put("/api/preferences"),buyer,"""
            {"gender":"Women","interests":["Women"]}
            """);
        var ranks=ok(get("/api/discover?recent="),buyer,null);
        long first=ranks.at("/recommended/0").asLong();
        assertTrue(first>0);
        for(JsonNode product:catalog) if(product.get("id").asLong()==first)
            assertEquals("Women",product.get("category").asText());
        ok(post("/api/views/"+first),buyer,null);
        var detail=ok(get("/api/discover?product="+first),buyer,null);
        assertEquals(first,detail.at("/recent/0").asLong());
        assertNotEquals(first,detail.at("/similar/0").asLong());
        call(get("/api/delivery?pin=000000"),null,null).andExpect(status().isBadRequest());
        assertEquals(2,ok(get("/api/delivery?pin=411001"),null,null).get("days").asInt());
        String campaign="""
            {"kind":"Coupon","title":"TEST20","percent":20,"minimum":900,"active":true}
            """;
        call(post("/api/campaigns"),buyer,campaign).andExpect(status().isForbidden());
        ok(post("/api/campaigns"),login("admin"),campaign);
        assertTrue(ok(get("/api/discover"),null,null).toString().contains("TEST20"));
    }

    @Test void reserveCancelAndRedeemCoupon() throws Exception {
        String buyer=customer("offers@example.org");
        var item=ok(get("/api/products"),null,null).get(0);
        String path="/api/lists/cart/"+item.get("id").asLong()+"?quantity=1";
        call(put(path+"&colour=Invalid"),buyer,null).andExpect(status().isBadRequest());
        ok(put(path),buyer,null);
        ok(post("/api/addresses"),buyer,"""
            {"recipient":"Test","street":"Market Road","phone":"9876543210",
             "city":"Pune","state":"Maharashtra","pin":"411001"}
            """);
        long address=ok(get("/api/me"),buyer,null).at("/addresses/0/id").asLong();
        int price=item.get("price").asInt();
        String request="""
            {"address":%d,"payment":"Razorpay","coupon":"SUMMER10","total":%d}
            """.formatted(address,price-price/10);
        when(gateway.publicKey()).thenReturn("rzp_test_example");
        when(gateway.create(any())).thenReturn("order_example");
        var result=ok(post("/api/checkout"),buyer,request);
        assertEquals("order_example",result.get("order").asText());
        assertEquals((price-price/10)*100,result.get("amount").asInt());
        call(post("/api/checkout"),buyer,request).andExpect(status().isBadRequest());
        String cancel="""
            {"order":"order_example","action":"cancel"}
            """;
        call(post("/api/payments"),login("customer"),cancel).andExpect(status().isNotFound());
        assertEquals("Cancelled",ok(post("/api/payments"),buyer,cancel).get("state").asText());
        ok(post("/api/payments"),buyer,cancel);
        assertEquals(item.get("stock"),ok(get("/api/products"),null,null).at("/0/stock"));
        ok(post("/api/checkout"),buyer,request.replace("Razorpay","COD"));
        assertEquals(price/10,ok(get("/api/me"),buyer,null).at("/orders/0/savings").asInt());
    }
}
