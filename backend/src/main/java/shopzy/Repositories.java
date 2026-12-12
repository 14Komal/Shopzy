package shopzy;

import java.util.*;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

interface Accounts extends JpaRepository<Account,Long> {
    Optional<Account> findByEmail(String email);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from Account a where a.id=:id")
    Optional<Account> locked(@Param("id") Long id);
}

interface Products extends JpaRepository<Product,Long> {
    List<Product> findBySeller(Long seller);
    List<Product> findByActiveTrueOrderByIdDesc();
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Product p where p.id=:id")
    Optional<Product> locked(@Param("id") Long id);
}

interface Entries extends JpaRepository<Entry,Long> {
    List<Entry> findByOwnerOrderByProduct(Long owner);
    Optional<Entry> findByOwnerAndProductAndKind(Long owner, Long product, String kind);
}

interface Addresses extends JpaRepository<Address,Long> {
    List<Address> findByOwner(Long owner);
    Optional<Address> findByIdAndOwner(Long id, Long owner);
}

interface Purchases extends JpaRepository<Purchase,Long> {
    boolean existsByReferenceAndStatusNot(String reference,String status);
    List<Purchase> findByOwnerOrderByIdDesc(Long owner);
    List<Purchase> findBySellerOrderByIdDesc(Long seller);
    List<Purchase> findAllByOrderByIdDesc();
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Purchase p where p.id=:id")
    Optional<Purchase> locked(@Param("id") Long id);
}

interface Campaigns extends JpaRepository<Campaign,Long> {
    List<Campaign> findByActiveTrueOrderById();
    Optional<Campaign> findFirstByKindAndTitleIgnoreCaseAndActiveTrue(String kind,String title);
}

interface Payments extends JpaRepository<Payment,Long> {
    Optional<Payment> findByReference(String reference);
    List<Payment> findByStateAndCreatedBefore(String state,java.time.Instant before);
    List<Payment> findByOwnerAndState(Long owner,String state);
    Optional<Payment> findByProviderOrderAndOwner(String providerOrder,Long owner);
}

interface Reservations extends JpaRepository<Reservation, Long> {
    List<Reservation> findByAttemptOrderByProduct(Long attempt);
}

interface Tickets extends JpaRepository<Ticket,Long> {
    List<Ticket> findByOwnerOrderByIdDesc(Long owner);
    List<Ticket> findAllByOrderByIdDesc();
}
