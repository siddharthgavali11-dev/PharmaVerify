package com.pharmaverify.repository;

import com.pharmaverify.entity.MedicineBatch;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface MedicineBatchRepository extends JpaRepository<MedicineBatch, Long> {
    Optional<MedicineBatch> findByBatchNumberIgnoreCase(String batchNumber);
    List<MedicineBatch> findAllByBatchNumberIgnoreCase(String batchNumber);
    Optional<MedicineBatch> findByMedicineIdAndBatchNumberIgnoreCase(Long medicineId, String batchNumber);
    boolean existsByMedicineIdAndBatchNumberIgnoreCase(Long medicineId, String batchNumber);
}
