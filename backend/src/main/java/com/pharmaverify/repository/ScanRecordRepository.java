package com.pharmaverify.repository;

import com.pharmaverify.entity.ScanRecord;
import com.pharmaverify.entity.User;
import com.pharmaverify.entity.VerificationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ScanRecordRepository extends JpaRepository<ScanRecord, Long> {
    List<ScanRecord> findByUserOrderByScannedAtDesc(User user);
    List<ScanRecord> findAllByOrderByScannedAtDesc();
    long countByUser(User user);
    long countByUserAndStatus(User user, VerificationStatus status);
    long countByStatus(VerificationStatus status);
}
