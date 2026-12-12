package shopzy;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties={
    "spring.datasource.url=jdbc:h2:mem:railway;MODE=MySQL;DB_CLOSE_DELAY=-1",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop",
    "shopzy.demo="
})
@ActiveProfiles("railway")
class RailwayBootstrapTest {
    private static final String ADMIN = UUID.randomUUID().toString();
    private static final String SELLER = UUID.randomUUID().toString();

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("shopzy.secret", () -> UUID.randomUUID().toString());
        registry.add("BOOTSTRAP_ADMIN_PASSWORD", () -> ADMIN);
        registry.add("BOOTSTRAP_SELLER_PASSWORD", () -> SELLER);
    }

    @Autowired DemoData seed;
    @Autowired Accounts accounts;
    @Autowired Products products;
    @Autowired Campaigns campaigns;
    @Autowired BCryptPasswordEncoder encoder;

    @Test void startsWithDistinctPrivilegedUsersAndKeepsTheirData() {
        Account admin = accounts.findByEmail("admin@shopzy.test").orElseThrow();
        Account seller = accounts.findByEmail("seller@shopzy.test").orElseThrow();
        assertTrue(encoder.matches(ADMIN,admin.password));
        assertTrue(encoder.matches(SELLER,seller.password));
        assertFalse(encoder.matches(SELLER,admin.password));
        assertEquals("ADMIN",admin.role);
        assertEquals("SELLER",seller.role);
        assertEquals(2,accounts.count());
        seed.run();
        assertEquals(64,products.count());
        assertEquals(15,campaigns.count());
        assertEquals(admin.password, accounts.findById(admin.id).orElseThrow().password);
    }
}
