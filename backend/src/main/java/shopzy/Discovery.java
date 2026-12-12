package shopzy;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;
import java.util.function.ToIntFunction;
import java.util.stream.Collectors;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import static shopzy.StoreService.require;

record Preferences(@Size(max=40) String gender, @NotNull @Size(max=20) List<@NotBlank @Size(max=40) String> interests) {}
record Promotion(@Pattern(regexp="Category|Banner|Ad|Coupon") @NotNull String kind,
                 @NotBlank @Size(max=80) String title, @Size(max=40) String category,
                 @Size(max=200) String caption, @Size(max=255) String image,
                 @Min(0) @Max(90) int percent, @Min(0) long minimum, boolean active) {}

@RestController
@RequestMapping("/api")
class DiscoveryController {
    private final Discovery service;
    DiscoveryController(Discovery service) { this.service = service; }

    @GetMapping("/discover")
    Object discover(@AuthenticationPrincipal Jwt jwt, @RequestParam(required=false) Long product,
                    @RequestParam(defaultValue="") List<Long> recent) {
        return service.discover(jwt != null, product, recent);
    }

    @PutMapping("/preferences")
    void preferences(@Valid @RequestBody Preferences form) { service.preferences(form); }

    @PostMapping("/views/{id}")
    void viewed(@PathVariable Long id) { service.viewed(id); }

    @PostMapping("/campaigns")
    void create(@Valid @RequestBody Promotion form) { service.save(null,form); }

    @PutMapping("/campaigns/{id}")
    void update(@PathVariable Long id,@Valid @RequestBody Promotion form) { service.save(id,form); }

    @GetMapping("/delivery")
    Object delivery(@RequestParam String pin) {
        int days = deliveryDays(pin);
        return Map.of("date",LocalDate.now(ZoneId.of("Asia/Kolkata")).plusDays(days),"days",days);
    }

    static int deliveryDays(String pin) {
        int days = ShopRules.deliveryDays(pin);
        require(days > 0,"Outside our demo delivery area");
        return days;
    }
}

@Service
@Transactional
class Discovery {
    private final StoreService store;
    private final Purchases purchases;
    private final Entries entries;
    private final Campaigns campaigns;
    private final Razorpay gateway;

    Discovery(StoreService store, Purchases purchases, Entries entries, Campaigns campaigns, Razorpay gateway) {
        this.store = store;
        this.purchases = purchases;
        this.entries = entries;
        this.campaigns = campaigns;
        this.gateway = gateway;
    }

    void preferences(Preferences form) {
        Account a = store.actor("CUSTOMER");
        a.gender = form.gender();
        a.interests = String.join(",",form.interests());
    }

    void viewed(Long id) {
        Account a = store.actor("CUSTOMER");
        require(store.catalog().stream().anyMatch(p -> p.id.equals(id)), "Product unavailable");
        var ids = new LinkedHashSet<String>();
        ids.add(id.toString());
        if (a.history != null) ids.addAll(Arrays.asList(a.history.split(",")));
        a.history = ids.stream().limit(20).collect(Collectors.joining(","));
    }

    void save(Long id, Promotion f) {
        store.actor("ADMIN");
        Campaign c = id == null ? new Campaign() : campaigns.findById(id).orElseThrow();
        require(id == null || f.kind().equals(c.kind), "Cannot change promotion type");
        String name = f.title().trim();
        if (f.kind().equals("Coupon")) {
            name = name.toUpperCase(Locale.ROOT);
            require(name.matches("[A-Z0-9]{3,20}") && f.percent()>0, "Enter a coupon code and percentage");
        } else if (f.kind().equals("Category")) {
            require(name.length()<=40 && !name.contains(","), "Invalid category");
            if (id!=null && !name.equals(c.title)) store.renameCategory(c.title,name);
        } else {
            require(f.image()!=null && f.image().matches("https://[^ ]+|/photos/[a-z0-9-]+[.]jpg"),"Invalid image");
            require(store.catalog().stream().anyMatch(p->p.category.equals(f.category())), "Choose a stocked category");
        }
        if(f.active()) campaigns.findFirstByKindAndTitleIgnoreCaseAndActiveTrue(f.kind(),name)
            .ifPresent(other->require(other.id.equals(id),"Title already used"));
        c.kind=f.kind();
        c.title=name;
        c.category=f.category();
        c.caption=f.caption();
        c.image=f.image();
        c.percent=f.percent();
        c.minimum=f.minimum();
        c.active=f.active();
        campaigns.save(c);
    }

    private List<Long> ranked(List<Product> products, ToIntFunction<Product> score) {
        return products.stream().sorted(Comparator.comparingInt(score).reversed())
            .limit(10).map(p->p.id).toList();
    }

    Map<String,Object> discover(boolean signedIn, Long product, List<Long> recent) {
        Account account = signedIn ? store.actor() : null;
        List<Product> catalog = store.catalog();
        var result = new HashMap<String,Object>();
        result.put("campaigns",campaigns.findByActiveTrueOrderById());
        result.put("razorpay",gateway.enabled());
        Map<Long,Integer> signals = new HashMap<>();
        var history = new LinkedHashSet<Long>();
        if(account!=null && account.history!=null)
            for(String id:account.history.split(",")) history.add(Long.valueOf(id));
        history.addAll(recent.stream().limit(20).toList());
        history.forEach(id->signals.put(id,2));
        if(account!=null) for(Entry e:entries.findByOwnerOrderByProduct(account.id))
            signals.merge(e.product,e.kind.equals("wishlist")?6:4,Integer::sum);

        var sales = new HashMap<Long,Integer>();
        var pairs = new HashMap<Long,Integer>();
        var orders = purchases.findAll();
        Set<String> containing = orders.stream().filter(o->o.product.equals(product))
            .map(o->o.reference).collect(Collectors.toSet());
        for(Purchase o:orders) {
            sales.merge(o.product,o.quantity,Integer::sum);
            if(containing.contains(o.reference)) pairs.merge(o.product,1,Integer::sum);
            if(account!=null && o.owner.equals(account.id)) signals.merge(o.product,5,Integer::sum);
        }
        Map<String,Integer> affinity = new HashMap<>();
        if(account!=null && account.interests!=null)
            for(String interest:account.interests.split(",")) affinity.merge(interest,10,Integer::sum);
        for(Product p:catalog) if(signals.containsKey(p.id)) {
            int weight=signals.get(p.id);
            affinity.merge(p.category,weight,Integer::sum);
            affinity.merge(p.subcategory,weight*2,Integer::sum);
            affinity.merge(p.brand,weight,Integer::sum);
        }
        var available=catalog.stream().filter(p->!p.id.equals(product) && p.stock>0).toList();
        ToIntFunction<Product> personal = p->affinity.getOrDefault(p.category,0)
            +affinity.getOrDefault(p.subcategory,0)+affinity.getOrDefault(p.brand,0)
            +(account!=null && account.gender!=null && !account.gender.isBlank() && account.gender.equals(p.gender)?8:0)
            +(int)(p.rating*4)-signals.getOrDefault(p.id,0);
        result.put("recommended",ranked(available,personal));
        result.put("recent",history);
        result.put("best",ranked(available,p->sales.getOrDefault(p.id,0)*10000+Objects.requireNonNullElse(p.popularity,0)));
        result.put("trending",ranked(available,p->(int)(p.rating*100)+sales.getOrDefault(p.id,0)*50
            +Objects.requireNonNullElse(p.popularity,0)%130));
        result.put("deals",ranked(available,p->(int)(1000.0*(p.mrp-p.price)/p.mrp)));
        catalog.stream().filter(p->p.id.equals(product)).findFirst().ifPresent(source->{
            result.put("similar",ranked(available.stream().filter(p->p.category.equals(source.category)).toList(),
                p->(Objects.equals(p.subcategory,source.subcategory)?100:0)+(int)(p.rating*10)));
            var companions=available.stream().filter(p->pairs.containsKey(p.id)).toList();
            result.put("paired",!companions.isEmpty());
            result.put("together",ranked(companions.isEmpty()?available.stream()
                .filter(p->p.category.equals(source.category) && !Objects.equals(source.subcategory,p.subcategory)).toList()
                :companions,p->pairs.getOrDefault(p.id,0)*100+(int)(p.rating*10)));
        });
        return result;
    }
}
