package shopzy;

import java.time.Instant;
import java.util.*;
import java.nio.charset.StandardCharsets;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@Service
@Transactional
class StoreService {
    private final Tickets tickets;
    private final Payments payments;
    private final Campaigns campaigns;
    private final Accounts accounts;
    private final Products products;
    private final Purchases purchases;
    private final Addresses addresses;
    private final Entries entries;
    private final BCryptPasswordEncoder passwords;
    private final JwtEncoder encoder;

    StoreService(Tickets tickets, Payments payments, Campaigns campaigns, Accounts accounts, Products products, Purchases purchases, Addresses addresses,
                 Entries entries, BCryptPasswordEncoder passwords, JwtEncoder encoder) {
        this.tickets = tickets;
        this.payments = payments;
        this.campaigns = campaigns;
        this.accounts = accounts;
        this.products = products;
        this.purchases = purchases;
        this.addresses = addresses;
        this.entries = entries;
        this.passwords = passwords;
        this.encoder = encoder;
    }

    static void require(boolean ok, String reason) {
        if (!ok) throw new ResponseStatusException(BAD_REQUEST, reason);
    }

    Account actor(String... roles) {
        Jwt jwt = (Jwt) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        Account user = accounts.locked(Long.valueOf(jwt.getSubject())).orElseThrow();
        if (!user.enabled || !String.valueOf(user.revision).equals(jwt.getClaimAsString("rev")))
            throw new ResponseStatusException(UNAUTHORIZED, "Please sign in again");
        if (roles.length > 0 && !Arrays.asList(roles).contains(user.role))
            throw new ResponseStatusException(FORBIDDEN, "Access denied");
        return user;
    }

    Map<String,Object> register(Registration form) {
        String email = form.email().toLowerCase(Locale.ROOT);
        require(accounts.findByEmail(email).isEmpty(), "Email already registered");
        require(form.password().getBytes(StandardCharsets.UTF_8).length <= 72, "Password too long");
        Account user = new Account();
        user.name = form.name().trim();
        user.email = email;
        user.password = passwords.encode(form.password());
        user.role = "CUSTOMER";
        return session(accounts.save(user));
    }

    Map<String,Object> login(Login form) {
        Account user = accounts.findByEmail(form.email().toLowerCase(Locale.ROOT)).orElse(null);
        require(user != null && user.enabled && passwords.matches(form.password(), user.password),
                "Invalid credentials or disabled account");
        return session(user);
    }

    private Map<String,Object> session(Account user) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder().subject(user.id.toString())
            .issuedAt(now).expiresAt(now.plusSeconds(28800))
            .claim("rev", String.valueOf(user.revision)).build();
        var header = JwsHeader.with(MacAlgorithm.HS256).build();
        return Map.of("user", user, "token", encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue());
    }

    void logout() { actor().revision++; }

    List<Product> catalog() { return products.findByActiveTrueOrderByIdDesc(); }

    Map<String,Object> profile() {
        Account a = actor();
        Map<String,Object> result = new HashMap<>();
        result.put("user", a);
        result.put("tickets",a.role.equals("ADMIN")?tickets.findAllByOrderByIdDesc():tickets.findByOwnerOrderByIdDesc(a.id));
        switch (a.role) {
            case "ADMIN" -> {
                result.put("campaigns", campaigns.findAll());
                result.put("users", accounts.findAll());
                result.put("inventory", products.findAll());
                result.put("orders", purchases.findAllByOrderByIdDesc());
            }
            case "SELLER" -> {
                result.put("inventory", products.findBySeller(a.id));
                result.put("orders", purchases.findBySellerOrderByIdDesc(a.id));
            }
            default -> {
                result.put("pending",payments.findByOwnerAndState(a.id,"Pending"));
                result.put("entries", entries.findByOwnerOrderByProduct(a.id));
                result.put("addresses", addresses.findByOwner(a.id));
                result.put("orders", purchases.findByOwnerOrderByIdDesc(a.id));
            }
        }
        return result;
    }

    void support(Long id, SupportForm form) {
        if (id==null) {
            Account a=actor("CUSTOMER","SELLER");
            Ticket ticket=new Ticket();
            ticket.owner=a.id;
            ticket.subject=form.subject();
            ticket.message=form.message();
            tickets.save(ticket);
        } else {
            actor("ADMIN");
            tickets.findById(id).orElseThrow().reply=form.message();
        }
    }

    void renameCategory(String oldName, String newName) {
        actor("ADMIN");
        for(Product p:products.findAll()) if(oldName.equals(p.category)) p.category=newName;
        for(Campaign c:campaigns.findAll()) if(oldName.equals(c.category)) c.category=newName;
        for(Account a:accounts.findAll()) if(a.interests!=null)
            a.interests=String.join(",",Arrays.stream(a.interests.split(",")).map(i->i.equals(oldName)?newName:i).toList());
    }

    void account(Long id, Access form) {
        Account admin = actor("ADMIN");
        require(!admin.id.equals(id), "Cannot change your own access");
        Account a = accounts.locked(id).orElseThrow();
        require(!a.role.equals("ADMIN"), "Administrator access is protected");
        require(!a.role.equals("SELLER") || form.role().equals("SELLER"), "Disable seller access instead");
        a.role = form.role();
        a.enabled = form.enabled();
        a.revision++;
        if (!a.enabled && a.role.equals("SELLER")) {
            for (Product p : products.findBySeller(id)) products.locked(p.id).orElseThrow().active = false;
        }
    }

    void product(Long id, Item form) {
        Account a = actor("SELLER","ADMIN");
        Product p = id == null ? new Product() : products.locked(id).orElseThrow();
        if (id == null) p.seller = a.id;
        require(a.role.equals("ADMIN") || p.seller.equals(a.id), "This product belongs to another seller");
        require(form.mrp() >= form.price(), "MRP must cover the selling price");
        require(!form.active() || accounts.findById(p.seller).orElseThrow().enabled, "Seller is disabled");
        p.name = form.name();
        p.description = form.description();
        p.price = form.price();
        p.mrp = form.mrp();
        p.stock = form.stock();
        p.category = form.category();
        p.brand = form.brand();
        p.subcategory = form.subcategory();
        p.gallery = form.gallery();
        p.colours = form.colours();
        p.sizes = form.sizes();
        p.gender = form.gender();
        if (p.gallery != null && !p.gallery.isBlank())
            for (String url : p.gallery.split(",")) require(url.trim().matches("https://[^ ]+|/photos/[a-z0-9-]+[.]jpg"), "Invalid gallery URL");
        p.image = form.image();
        p.active = form.active();
        products.save(p);
    }

    void entry(String kind, Long id, int quantity, String size, String colour) {
        Account a = actor("CUSTOMER");
        require(Set.of("cart","wishlist").contains(kind), "Invalid list");
        Entry e = entries.findByOwnerAndProductAndKind(a.id,id,kind).orElseGet(Entry::new);
        if (quantity == 0) {
            if (e.id != null) entries.delete(e);
            return;
        }
        Product p = products.locked(id).orElseThrow();
        require(p.active && quantity > 0 && (kind.equals("cart") ? quantity <= Math.min(99,p.stock) : quantity == 1),
            "Quantity unavailable");
        e.product = id;
        e.owner = a.id;
        e.kind = kind;
        e.quantity = quantity;
        e.chosenSize = option(p.sizes, size, e.chosenSize);
        e.colour = option(p.colours, colour, e.colour);
        entries.save(e);
    }

    void address(Long id, Location form) {
        Account a = actor("CUSTOMER");
        Address d = id == null ? new Address() : addresses.findByIdAndOwner(id,a.id).orElseThrow();
        if (form == null) {
            addresses.delete(d);
            return;
        }
        d.owner = a.id;
        d.recipient = form.recipient();
        d.street = form.street();
        d.city = form.city();
        d.state = form.state();
        d.pin = form.pin();
        d.phone = form.phone();
        addresses.save(d);
    }

    static String option(String options, String value, String previous) {
        if (options == null || options.isBlank()) {
            require(value==null,"Option unavailable");
            return null;
        }
        List<String> choices = Arrays.stream(options.split(",")).map(String::trim).filter(v->!v.isBlank()).toList();
        require(!choices.isEmpty(),"No options configured");
        String selected = value == null ? previous : value;
        if (selected == null) return choices.getFirst();
        require(choices.contains(selected), "Option unavailable");
        return selected;
    }

    void advance(Long id, String next) {
        Account a = actor("ADMIN","SELLER");
        Purchase order = purchases.locked(id).orElseThrow();
        require(a.role.equals("ADMIN") || a.id.equals(order.seller), "Access denied");
        var stages = List.of("Placed","Packed","Shipped","Delivered");
        require(stages.contains(next) && stages.indexOf(next) == stages.indexOf(order.status)+1,
            "Invalid order transition");
        order.status = next;
        if ("COD".equals(order.payment) && "Delivered".equals(next)
            && !purchases.existsByReferenceAndStatusNot(order.reference,next)) {
            payments.findByReference(order.reference).ifPresent(pay -> pay.state="Collected");
        }
    }
}
