package com.pharmaverify.controller;

import com.pharmaverify.entity.ScanRecord;
import com.pharmaverify.entity.SuspiciousReport;
import com.pharmaverify.entity.User;
import com.pharmaverify.entity.VerificationStatus;
import com.pharmaverify.repository.ScanRecordRepository;
import com.pharmaverify.repository.SuspiciousReportRepository;
import com.pharmaverify.repository.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/user")
public class UserController {

    private final UserRepository userRepository;
    private final ScanRecordRepository scanRecordRepository;
    private final SuspiciousReportRepository suspiciousReportRepository;

    public UserController(UserRepository userRepository,
                          ScanRecordRepository scanRecordRepository,
                          SuspiciousReportRepository suspiciousReportRepository) {
        this.userRepository = userRepository;
        this.scanRecordRepository = scanRecordRepository;
        this.suspiciousReportRepository = suspiciousReportRepository;
    }

    private User getRequiredUser(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new RuntimeException("Unauthorized");
        }
        return userRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new RuntimeException("User not found"));
    }

    @GetMapping("/dashboard-stats")
    public ResponseEntity<Map<String, Object>> getDashboardStats(Authentication authentication) {
        User user = getRequiredUser(authentication);

        long total = scanRecordRepository.countByUser(user);
        long authentic = scanRecordRepository.countByUserAndStatus(user, VerificationStatus.GENUINE_VALID);
        long expired = scanRecordRepository.countByUserAndStatus(user, VerificationStatus.EXPIRED);
        long recalled = scanRecordRepository.countByUserAndStatus(user, VerificationStatus.RECALLED);
        long mismatch = scanRecordRepository.countByUserAndStatus(user, VerificationStatus.MISMATCH_SUSPECT);
        long unregistered = scanRecordRepository.countByUserAndStatus(user, VerificationStatus.UNKNOWN_UNREGISTERED);

        List<ScanRecord> allScans = scanRecordRepository.findByUserOrderByScannedAtDesc(user);
        List<ScanRecord> recent = allScans.stream().limit(5).toList();

        Map<String, Object> stats = new HashMap<>();
        stats.put("totalScans", total);
        stats.put("authenticCount", authentic);
        stats.put("expiredCount", expired);
        stats.put("recalledCount", recalled);
        stats.put("mismatchCount", mismatch);
        stats.put("unregisteredCount", unregistered);
        stats.put("recentScans", recent);

        return ResponseEntity.ok(stats);
    }

    @GetMapping("/scan-history")
    public ResponseEntity<List<ScanRecord>> getScanHistory(Authentication authentication) {
        User user = getRequiredUser(authentication);
        return ResponseEntity.ok(scanRecordRepository.findByUserOrderByScannedAtDesc(user));
    }

    @GetMapping("/scans/{id}")
    public ResponseEntity<?> getScanDetail(@PathVariable Long id, Authentication authentication) {
        User user = getRequiredUser(authentication);
        Optional<ScanRecord> recordOpt = scanRecordRepository.findById(id);

        if (recordOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        ScanRecord record = recordOpt.get();
        // Ensure user can only view their own scans (or admins)
        if (record.getUser() != null && !record.getUser().getId().equals(user.getId()) && !user.getRole().name().equals("ROLE_ADMIN")) {
            return ResponseEntity.status(403).body(Map.of("message", "Forbidden access to this scan record"));
        }

        return ResponseEntity.ok(record);
    }

    @PostMapping("/reports")
    public ResponseEntity<?> submitSuspiciousReport(@RequestBody Map<String, String> payload, Authentication authentication) {
        User user = getRequiredUser(authentication);

        String batchNumber = payload.get("batchNumber");
        String medicineName = payload.get("medicineName");
        String description = payload.get("description");
        String location = payload.get("purchaseLocation");

        if (batchNumber == null || medicineName == null || description == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "Batch number, medicine name, and description are required."));
        }

        SuspiciousReport report = new SuspiciousReport();
        report.setUser(user);
        report.setBatchNumber(batchNumber.trim().toUpperCase());
        report.setMedicineName(medicineName.trim());
        report.setPurchaseLocation(location != null ? location.trim() : "Not specified");
        report.setIssueDescription(description.trim());
        report.setReportedAt(LocalDateTime.now());
        report.setStatus("PENDING_REVIEW");

        SuspiciousReport saved = suspiciousReportRepository.save(report);
        return ResponseEntity.ok(Map.of(
                "message", "Report submitted successfully. Our regulatory team has received it for review.",
                "reportId", saved.getId()
        ));
    }

    @GetMapping("/reports")
    public ResponseEntity<List<SuspiciousReport>> getMyReports(Authentication authentication) {
        User user = getRequiredUser(authentication);
        return ResponseEntity.ok(suspiciousReportRepository.findByUserOrderByReportedAtDesc(user));
    }
}
