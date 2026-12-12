package shopzy;

public class RulesCheck {
    public static void main(String[] args) {
        check(ShopRules.deliveryDays("411001")==2);
        check(ShopRules.deliveryDays("302001")==5);
        check(ShopRules.deliveryDays("000000")==0);
        check(ShopRules.deliveryDays("41100x")==0);
        check(ShopRules.savings(999,10)==99);
        check(ShopRules.savings(9999,15)==1499);
        check(ShopRules.savings(20000000000L,20)==4000000000L);
        String signature="784141be698ba4beca21696604b94a325661c44b301522f038b47bac65ebe7f7";
        check(ShopRules.signed("sample-secret","order_123","pay_456",signature));
        check(!ShopRules.signed("sample-secret","order_122","pay_456",signature));
        check(!ShopRules.signed("sample-secret","order_123","pay_123",signature));
        check(!ShopRules.signed("sample-secret","order_123","pay_456","invalid"));
        System.out.println("11 Java rule checks passed");
    }
    static void check(boolean condition) {
        if (!condition) throw new AssertionError();
    }
}
