package com.pharmaverify.repository;

import com.pharmaverify.entity.SuspiciousReport;
import com.pharmaverify.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface SuspiciousReportRepository extends JpaRepository<SuspiciousReport, Long> {
    List<SuspiciousReport> findAllByOrderByReportedAtDesc();
    List<SuspiciousReport> findByUserOrderByReportedAtDesc(User user);
}
