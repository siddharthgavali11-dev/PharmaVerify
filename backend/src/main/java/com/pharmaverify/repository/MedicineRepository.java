package com.pharmaverify.repository;

import com.pharmaverify.entity.Medicine;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface MedicineRepository extends JpaRepository<Medicine, Long> {
    Optional<Medicine> findByNameIgnoreCase(String name);
    Optional<Medicine> findByRegistrationNumber(String registrationNumber);
    List<Medicine> findByNameContainingIgnoreCase(String name);
    List<Medicine> findByGenericNameContainingIgnoreCase(String genericName);
    Optional<Medicine> findByNameIgnoreCaseAndManufacturerIgnoreCase(String name, String manufacturer);

    @Query("SELECT m FROM Medicine m WHERE LOWER(m.name) LIKE LOWER(CONCAT('%', :query, '%')) OR LOWER(m.genericName) LIKE LOWER(CONCAT('%', :query, '%'))")
    List<Medicine> searchByKeyword(@Param("query") String query);
}
