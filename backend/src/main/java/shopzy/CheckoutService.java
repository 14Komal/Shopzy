package shopzy;

import java.util.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import static shopzy.StoreService.require;

record Checkout(@NotNull Long address, @NotNull @Pattern(regexp="UPI|Card|COD|Razorpay") String payment,
                @Positive long total, @Size(max=20) String coupon, Long product) {}
record Outcome(@NotBlank String order, String payment, String signature,
               @NotNull @Pattern(regexp="verify|cancel|failed|check") String action) {}

@RestController
@RequestMapping("/api")
class CheckoutController {
    private final CheckoutService service;
    CheckoutController(CheckoutService service) { this.service=service; }

    @PostMapping("/checkout")
    Object checkout(@Valid @RequestBody Checkout form) { return service.checkout(form); }

    @PostMapping("/payments")
    Object finish(@Valid @RequestBody Outcome outcome) { return service.finish(outcome); }
}

@Service
@Transactional
class CheckoutService {
    private final Accounts accounts;
    private final StoreService store;
    private final Entries entries;
    private final Addresses addresses;
    private final Products products;
    private final Purchases purchases;
    private final Campaigns campaigns;
    private final Payments payments;
    private final Reservations reservations;
    private final Razorpay gateway;

    CheckoutService(Accounts accounts, StoreService store, Entries entries, Addresses addresses, Products products,
                    Purchases purchases, Campaigns campaigns, Payments payments,
                    Reservations reservations, Razorpay gateway) {
        this.accounts=accounts;
        this.store=store;
        this.entries=entries;
        this.addresses=addresses;
        this.products=products;
        this.purchases=purchases;
        this.campaigns=campaigns;
        this.payments=payments;
        this.reservations=reservations;
        this.gateway=gateway;
    }

    Map<String,Object> checkout(Checkout form) {
        Account a=store.actor("CUSTOMER");
        require(payments.findByOwnerAndState(a.id,"Pending").isEmpty(),"Resolve the pending payment in Orders first");
        Address address=addresses.findByIdAndOwner(form.address(),a.id).orElseThrow();
        DiscoveryController.deliveryDays(address.pin);
        Payment pay=new Payment();
        pay.owner=a.id;
        pay.reference=UUID.randomUUID().toString();
        pay.shipping=address.summary();
        pay.method=form.payment();
        pay.state="Pending";
        payments.save(pay);
        int percent=0;
        long minimum=0;
        if(form.coupon()!=null && !form.coupon().isBlank()) {
            Campaign coupon=campaigns.findFirstByKindAndTitleIgnoreCaseAndActiveTrue("Coupon",form.coupon())
                .orElseThrow(()->new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST,"Coupon unavailable"));
            pay.coupon=coupon.title;
            percent=coupon.percent;
            minimum=coupon.minimum;
        }
        long subtotal=0;
        List<Reservation> lines=new ArrayList<>();
        for(Entry e:entries.findByOwnerOrderByProduct(a.id)) {
            if(!"cart".equals(e.kind) || (form.product()!=null && !form.product().equals(e.product))) continue;
            Product p=products.locked(e.product).orElseThrow();
            require(p.active && p.stock>=e.quantity,p.name+" unavailable");
            Reservation r=new Reservation();
            r.attempt=pay.id;
            r.entryId=e.id;
            r.product=p.id;
            r.seller=p.seller;
            r.name=p.name;
            r.image=p.image;
            r.quantity=e.quantity;
            r.price=p.price;
            r.chosenSize=StoreService.option(p.sizes,e.chosenSize,null);
            r.colour=StoreService.option(p.colours,e.colour,null);
            e.chosenSize=r.chosenSize;
            e.colour=r.colour;
            long line=(long)p.price*e.quantity;
            r.savings=ShopRules.savings(subtotal+line,percent)-ShopRules.savings(subtotal,percent);
            subtotal+=line;
            p.stock-=e.quantity;
            lines.add(r);
        }
        require(!lines.isEmpty(),"Cart is empty");
        require(subtotal>=minimum,"Coupon minimum not met");
        pay.amount=subtotal-ShopRules.savings(subtotal,percent);
        require(form.total()==pay.amount,"Cart or offer changed. Refresh before paying.");
        if("Razorpay".equals(pay.method)) {
            pay.providerOrder=gateway.create(pay);
            reservations.saveAll(lines);
            return Map.of("key",gateway.publicKey(),"order",pay.providerOrder,"amount",pay.amount*100);
        }
        return complete(pay,lines);
    }

    Map<String,Object> finish(Outcome response) {
        Account a=store.actor("CUSTOMER");
        return settle(a.id,response);
    }

    void recover(Long owner,String order) {
        accounts.locked(owner).orElseThrow();
        settle(owner,new Outcome(order,null,null,"cancel"));
    }

    private Map<String,Object> settle(Long owner, Outcome response) {
        Payment pay=payments.findByProviderOrderAndOwner(response.order(),owner).orElseThrow();
        if(!"Pending".equals(pay.state)) return result(pay);
        var lines=reservations.findByAttemptOrderByProduct(pay.id);
        if("verify".equals(response.action())) {
            gateway.verify(pay,response.payment(),response.signature());
            pay.providerPayment=response.payment();
        } else {
            pay.providerPayment=gateway.reconcile(pay);
            if(pay.providerPayment==null) {
                if("check".equals(response.action())) return result(pay);
                for(Reservation line:lines) products.locked(line.product).orElseThrow().stock+=line.quantity;
                pay.state="failed".equals(response.action())?"Failed":"Cancelled";
                reservations.deleteAll(lines);
                return result(pay);
            }
        }
        reservations.deleteAll(lines);
        return complete(pay,lines);
    }

    private Map<String,Object> complete(Payment pay,List<Reservation> lines) {
        pay.state="COD".equals(pay.method)?"Due on delivery":"Paid";
        for(Reservation line:lines) {
            Purchase o=new Purchase();
            o.owner=pay.owner;
            o.seller=line.seller;
            o.product=line.product;
            o.name=line.name;
            o.image=line.image;
            o.quantity=line.quantity;
            o.price=line.price;
            o.shipping=pay.shipping;
            o.chosenSize=line.chosenSize;
            o.colour=line.colour;
            o.payment=pay.method;
            o.paymentId=pay.providerPayment;
            o.reference=pay.reference;
            o.coupon=pay.coupon;
            o.savings=line.savings;
            purchases.save(o);
            entries.findById(line.entryId).filter(e->e.quantity==line.quantity &&
                Objects.equals(e.colour,line.colour) && Objects.equals(e.chosenSize,line.chosenSize))
                .ifPresent(entries::delete);
        }
        return result(pay);
    }

    private Map<String,Object> result(Payment pay) {
        return Map.of("state",pay.state,"reference",pay.reference);
    }
}
