package shopzy;

import java.util.Map;
import org.springframework.boot.availability.ApplicationAvailability;
import org.springframework.boot.availability.ReadinessState;
import org.springframework.dao.DataAccessException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ReadinessController {
    private final ApplicationAvailability availability;
    private final Products products;

    ReadinessController(ApplicationAvailability availability, Products products) {
        this.availability = availability;
        this.products = products;
    }

    @GetMapping("/api/health")
    ResponseEntity<Map<String,String>> health() {
        boolean ready = availability.getReadinessState() == ReadinessState.ACCEPTING_TRAFFIC;
        if (ready) {
            try {
                products.count();
            } catch (DataAccessException | org.springframework.transaction.TransactionException ex) {
                ready = false;
            }
        }
        return ResponseEntity.status(ready ? 200 : 503)
            .body(Map.of("status",ready ? "UP" : "DOWN"));
    }
}
