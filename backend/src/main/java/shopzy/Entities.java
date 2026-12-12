package shopzy;

import jakarta.persistence.*;
import com.fasterxml.jackson.annotation.JsonIgnore;
import java.time.Instant;

@MappedSuperclass
abstract class Row {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY)
    public Long id;
}

@Entity
class Account extends Row {
    @Column(unique=true)
    public String email;
    public String name, role, gender;
    @Column(length=1000) public String interests, history;
    public boolean enabled = true;
    @JsonIgnore public String password;
    @JsonIgnore public int revision;
}

@Entity
class Product extends Row {
    public Long seller;
    public String name, category, image, subcategory, brand, colours, sizes, gender;
    @Column(length=1200) public String gallery;
    public Integer popularity;
    @Column(length=1200) public String description;
    public int price, mrp, stock;
    public boolean active = true;
    @Column(length=600) public String review;
    public double rating;
}

@Entity
@Table(uniqueConstraints=@UniqueConstraint(columnNames={"owner","product","kind"}))
class Entry extends Row {
    public Long owner, product;
    public String kind;
    public int quantity;
    public String chosenSize, colour;
}

@Entity
class Address extends Row {
    public Long owner;
    public String recipient, phone, street, city, state, pin;

    String summary() {
        return String.join(", ", recipient, street, city, state, pin, phone);
    }
}

@Entity
class Purchase extends Row {
    public Long owner, seller, product;
    public String name, image, payment, reference;
    @Column(length=600) public String shipping;
    public int quantity, price;
    public String chosenSize, colour, coupon, paymentId;
    public Long savings;
    public Instant placed = Instant.now();
    public String status = "Placed";
}

@Entity
class Campaign extends Row {
    public String kind, title, category, image, caption;
    public boolean active;
    @Column(name="discount_percent") public int percent;
    public long minimum;
}

@Entity
class Payment extends Row {
    public Long owner;
    public String reference, method, state, providerOrder, providerPayment, coupon;
    @Column(length=600) public String shipping;
    public long amount;
    public Instant created = Instant.now();
}

@Entity
class Reservation extends Row {
    public Long attempt, product, seller, entryId;
    public String name, image, chosenSize, colour;
    public int quantity, price;
    public long savings;
}

@Entity
class Ticket extends Row {
    public Long owner;
    public String subject;
    @Column(length=1200) public String message, reply;
    public Instant created = Instant.now();
}
