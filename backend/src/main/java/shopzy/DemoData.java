package shopzy;

import java.util.*;
import org.springframework.core.io.ClassPathResource;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
class DemoData implements CommandLineRunner {
    private final Campaigns campaigns;
    private final Products products;
    private final Accounts accounts;
    private final BCryptPasswordEncoder encoder;
    @Value("${shopzy.demo}") private String password;

    @Value("${shopzy.railway:false}") private boolean railway;
    @Value("${BOOTSTRAP_ADMIN_PASSWORD:}") private String adminPassword;
    @Value("${BOOTSTRAP_SELLER_PASSWORD:}") private String sellerPassword;

    DemoData(Campaigns campaigns, Products products, Accounts accounts, BCryptPasswordEncoder encoder) {
        this.campaigns = campaigns;
        this.products = products;
        this.accounts = accounts;
        this.encoder = encoder;
    }

    @Override @Transactional
    public void run(String... args) {
        if (railway) {
            if (!password.isBlank()) throw new IllegalStateException("Unset DEMO_PASSWORD on Railway");
            // Bootstrap only a new database. Never reset passwords or repopulate edited data.
            if (accounts.count() != 0) return;
            if (!validSecret(adminPassword) || !validSecret(sellerPassword) || adminPassword.equals(sellerPassword)) {
                throw new IllegalStateException("Set separate BOOTSTRAP_ADMIN_PASSWORD and BOOTSTRAP_SELLER_PASSWORD (16-72 bytes)");
            }
            account("Admin","ADMIN",adminPassword);
            account("Studio","SELLER",sellerPassword);
        } else {
            if (password.isBlank() || campaigns.count()!=0) return;
            StoreService.require(password.length()>=12,"Use a longer demo password");
            if (accounts.count()==0) {
                account("Admin","ADMIN",password);
                account("Aditi","CUSTOMER",password);
                account("Studio","SELLER",password);
            }
        }
        var demo=accounts.findByEmail("seller@shopzy.test");
        if(demo.isEmpty() || !"SELLER".equals(demo.get().role) || !demo.get().enabled) return;
        Long seller=demo.get().id;
        String[] legacy={"Luma Desk Lamp","Field Notes Camera","Canvas Daypack","Everyday Cotton Tee",
            "Nord Lounge Chair","Aero Classic Sunglasses","Street Low Sneakers","Orbit Wireless Earbuds",
            "Meridian Analog Watch","Nike Red Run","Studio Pro Headphones"};
        int[] indices={47,58,59,2,44,11,9,62,60,61,63};
        Map<Integer,Product> existing=new HashMap<>();
        for(Product p:products.findBySeller(seller)) {
            int index=Arrays.asList(legacy).indexOf(p.name);
            if(index>=0 && p.brand==null && p.image.startsWith("https://images.unsplash.com/"))
                existing.put(indices[index],p);
        }
        Set<String> categories=new LinkedHashSet<>();
        try(var input=new Scanner(new ClassPathResource("catalog.psv").getInputStream(),java.nio.charset.StandardCharsets.UTF_8)) {
            int i=0;
            while(input.hasNextLine()) {
                String[] row=input.nextLine().split("[|]");
                Product p=existing.getOrDefault(i,new Product());
                if(p.id==null) {
                    p.name=row[3];
                    p.price=Integer.parseInt(row[4]);
                    p.mrp=(int)Math.ceil(p.price*(1.15+(i*17%65)/100.0)/100)*100-1;
                    p.stock=6+i*13%44;
                    p.description=row[7];
                    p.rating=(41+i*7%9)/10.0;
                    p.review=List.of("Anika","Karan","Rhea","Aman","Ritu","Jay","Mira","Sam").get(i%8)+" • "+row[8];
                }
                p.seller=seller;
                p.category=row[0];
                categories.add(p.category);
                p.subcategory=row[1];
                p.brand=row[2];
                p.gender=switch(p.category) {
                    case "Men","Women","Kids" -> p.category;
                    default -> "Unisex";
                };
                p.colours=row[5];
                p.sizes=row[6];
                p.image="/photos/"+(2*i)+".jpg";
                p.gallery="/photos/"+(2*i+1)+".jpg";
                p.popularity=80+(i*337)%965;
                products.save(p);
                i++;
            }
        } catch(java.io.IOException ex) { throw new IllegalStateException(ex); }
        for(String c:categories) campaign("Category",c,null,null,null,0,0);
        campaign("Banner","The summer edit","Women","summer","Light layers, fresh prints and easy silhouettes",0,0);
        campaign("Banner","Sound in focus","Electronics","audio","Wireless audio and everyday tech",0,0);
        campaign("Banner","At home, in colour","Home & Living","living","Warm textures for your favourite corners",0,0);
        campaign("Ad","The shoe shop","Men","18","Court classics & everyday pairs",0,0);
        campaign("Ad","Beauty essentials","Beauty","78","Colour, care & fragrance",0,0);
        campaign("Ad","Ready for training","Sports & Fitness","108","Kit for your next session",0,0);
        campaign("Coupon","SUMMER10",null,null,null,10,999);
        campaign("Coupon","BIG15",null,null,null,15,4999);
    }

    private void campaign(String kind,String title,String category,String photo,String caption,int percent,long minimum) {
        Campaign c=new Campaign();
        c.kind=kind;
        c.title=title;
        c.category=category;
        c.image=photo==null?null:"/photos/"+photo+".jpg";
        c.caption=caption;
        c.percent=percent;
        c.minimum=minimum;
        c.active=true;
        campaigns.save(c);
    }

    private boolean validSecret(String value) {
        return value != null && !value.isBlank() && value.length() >= 16
            && value.getBytes(java.nio.charset.StandardCharsets.UTF_8).length <= 72;
    }

    private Account account(String name,String role,String rawPassword) {
        Account a = new Account();
        a.name = name;
        a.role = role;
        a.email = role.toLowerCase()+"@shopzy.test";
        a.password = encoder.encode(rawPassword);
        return accounts.save(a);
    }

}
