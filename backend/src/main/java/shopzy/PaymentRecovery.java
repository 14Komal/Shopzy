package shopzy;

import java.time.Instant;
import org.springframework.scheduling.annotation.*;
import org.springframework.stereotype.Component;
import org.slf4j.LoggerFactory;

@Component
@EnableScheduling
class PaymentRecovery {
    private final Payments payments;
    private final CheckoutService checkout;
    private final Razorpay gateway;

    PaymentRecovery(Payments payments, CheckoutService checkout, Razorpay gateway) {
        this.payments=payments;
        this.checkout=checkout;
        this.gateway=gateway;
    }

    @Scheduled(fixedDelayString="${shopzy.recovery-delay:300000}",initialDelayString="${shopzy.recovery-delay:300000}")
    void reconcile() {
        if (!gateway.enabled()) return;
        for (Payment payment:payments.findByStateAndCreatedBefore("Pending",Instant.now().minusSeconds(1800))) {
            try {
                checkout.recover(payment.owner,payment.providerOrder);
            } catch (RuntimeException ex) {
                LoggerFactory.getLogger(getClass()).warn("Payment {} still pending, retrying later",payment.id);
            }
        }
    }
}
