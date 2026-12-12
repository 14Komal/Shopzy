package shopzy;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Set;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

final class ShopRules {
    private ShopRules() {}

    static int deliveryDays(String pin) {
        if (pin == null || !pin.matches("[1-8][0-9]{5}") || pin.endsWith("00000")) return 0;
        return Set.of("110","400","411","560","600","700","500").contains(pin.substring(0,3)) ? 2 : 5;
    }

    static long savings(long subtotal, int percent) {
        if (subtotal < 0 || percent < 0 || percent > 90) throw new IllegalArgumentException();
        return Math.multiplyExact(subtotal,percent)/100;
    }

    static boolean signed(String secret, String order, String payment, String signature) {
        if (signature == null || !signature.matches("[0-9a-f]{64}")) return false;
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8),"HmacSHA256"));
            byte[] calculated = mac.doFinal((order+"|"+payment).getBytes(StandardCharsets.UTF_8));
            return MessageDigest.isEqual(calculated, HexFormat.of().parseHex(signature));
        } catch (java.security.GeneralSecurityException ex) {
            throw new IllegalStateException(ex);
        }
    }
}
