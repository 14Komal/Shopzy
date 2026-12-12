package shopzy;

import java.util.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.ResponseEntity;

record Login(@NotBlank @Email String email, @NotBlank @Size(max=72) String password) {}
record Registration(@NotBlank @Size(max=80) String name, @NotBlank @Email @Size(max=200) String email,
                    @NotBlank @Size(min=8,max=72) String password) {}
record SupportForm(@NotBlank @Size(max=100) String subject,@NotBlank @Size(max=1200) String message) {}
record Access(@NotNull @Pattern(regexp="CUSTOMER|SELLER") String role, boolean enabled) {}
record Item(@NotBlank @Size(max=100) String name, @NotBlank @Size(max=40) String category,
            @NotBlank @Pattern(regexp="https://[^ ]+|/photos/[a-z0-9-]+[.]jpg") @Size(max=255) String image,
            @NotBlank @Size(max=1200) String description, @Positive @Max(10000000) int price,
            @Positive int mrp, @Min(0) int stock, boolean active,
            @Size(max=100) String brand, @Size(max=80) String subcategory,
            @Size(max=1200) String gallery, @Size(max=200) String colours,
            @Size(max=200) String sizes, @Size(max=40) String gender) {}
record Location(@NotBlank @Size(max=80) String recipient, @NotNull @Pattern(regexp="[6-9][0-9]{9}") String phone,
                @NotBlank @Size(max=200) String street, @NotBlank @Size(max=80) String city,
                @NotBlank @Size(max=80) String state, @NotNull @Pattern(regexp="[1-9][0-9]{5}") String pin) {}
@RestController
@RequestMapping("/api")
class StoreController {
    private final StoreService service;

    StoreController(StoreService service) { this.service = service; }

    @PostMapping("/support")
    void support(@Valid @RequestBody SupportForm form) { service.support(null,form); }

    @PutMapping("/support/{id}")
    void reply(@PathVariable Long id, @Valid @RequestBody SupportForm form) { service.support(id,form); }

    @GetMapping("/products")
    Object products() { return service.catalog(); }

    @PostMapping("/register")
    Object register(@Valid @RequestBody Registration form) { return service.register(form); }

    @PostMapping("/login")
    Object login(@Valid @RequestBody Login form) { return service.login(form); }

    @PostMapping("/logout")
    void logout() { service.logout(); }

    @GetMapping("/me")
    Object me() { return service.profile(); }

    @PutMapping("/users/{id}")
    void account(@PathVariable Long id, @Valid @RequestBody Access form) { service.account(id,form); }

    @PostMapping("/products")
    void create(@Valid @RequestBody Item form) { service.product(null,form); }

    @PutMapping("/products/{id}")
    void update(@PathVariable Long id, @Valid @RequestBody Item form) { service.product(id,form); }

    @PutMapping("/lists/{kind}/{id}")
    void entry(@PathVariable String kind, @PathVariable Long id, @RequestParam int quantity,
               @RequestParam(required=false) String size, @RequestParam(required=false) String colour) {
        service.entry(kind,id,quantity,size,colour);
    }

    @PostMapping("/addresses")
    void add(@Valid @RequestBody Location form) { service.address(null,form); }

    @PutMapping("/addresses/{id}")
    void edit(@PathVariable Long id, @Valid @RequestBody Location form) { service.address(id,form); }

    @DeleteMapping("/addresses/{id}")
    void remove(@PathVariable Long id) { service.address(id,null); }

    @PutMapping("/orders/{id}")
    void advance(@PathVariable Long id, @RequestParam String status) { service.advance(id,status); }
}

@RestControllerAdvice
class Errors {
    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<?> status(ResponseStatusException ex) {
        return ResponseEntity.status(ex.getStatusCode()).body(Map.of("message",ex.getReason()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    Map<String,String> invalid(MethodArgumentNotValidException ex) {
        var error = ex.getBindingResult().getFieldError();
        return Map.of("message",error.getField()+" "+error.getDefaultMessage());
    }

    @ExceptionHandler(NoSuchElementException.class)
    @ResponseStatus(HttpStatus.NOT_FOUND)
    Map<String,String> missing() { return Map.of("message","Record unavailable"); }

    @ExceptionHandler(DataIntegrityViolationException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    Map<String,String> conflict() { return Map.of("message","Record already exists"); }
}
