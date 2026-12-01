package com.pharmaverify.controller;

import com.pharmaverify.dto.ImportSummaryDto;
import com.pharmaverify.entity.*;
import com.pharmaverify.repository.*;
import com.pharmaverify.service.MedicineImportService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasAuthority('ROLE_ADMIN')")
public class AdminController {

    private final MedicineRepository medicineRepository;
    private final MedicineBatchRepository batchRepository;
    private final SuspiciousReportRepository reportRepository;
    private final ScanRecordRepository scanRecordRepository;
    private final UserRepository userRepository;
    private final MedicineImportService medicineImportService;

    public AdminController(MedicineRepository medicineRepository,
                           MedicineBatchRepository batchRepository,
                           SuspiciousReportRepository reportRepository,
                           ScanRecordRepository scanRecordRepository,
                           UserRepository userRepository,
                           MedicineImportService medicineImportService) {
        this.medicineRepository = medicineRepository;
        this.batchRepository = batchRepository;
        this.reportRepository = reportRepository;
        this.scanRecordRepository = scanRecordRepository;
        this.userRepository = userRepository;
        this.medicineImportService = medicineImportService;
    }

    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> getAdminStats() {
        Map<String, Object> stats = new HashMap<>();
        long totalUsers = userRepository.count();
        long totalMeds = medicineRepository.count();
        long totalBatches = batchRepository.count();
        long totalScans = scanRecordRepository.count();

        long genuineCount = scanRecordRepository.countByStatus(VerificationStatus.GENUINE_VALID);
        long mismatchCount = scanRecordRepository.countByStatus(VerificationStatus.MISMATCH_SUSPECT);
        long unknownCount = scanRecordRepository.countByStatus(VerificationStatus.UNKNOWN_UNREGISTERED)
                + scanRecordRepository.countByStatus(VerificationStatus.BATCH_NOT_FOUND);
        long expiredCount = scanRecordRepository.countByStatus(VerificationStatus.EXPIRED);
        long recalledCount = scanRecordRepository.countByStatus(VerificationStatus.RECALLED)
                + scanRecordRepository.countByStatus(VerificationStatus.RECALLED_NSQ);
        long spuriousCount = scanRecordRepository.countByStatus(VerificationStatus.SPURIOUS_ALERT);
        long approvedFormulationCount = scanRecordRepository.countByStatus(VerificationStatus.APPROVED_FORMULATION_ONLY);
        long suspiciousCount = mismatchCount + unknownCount + spuriousCount;

        stats.put("totalUsers", totalUsers);
        stats.put("totalMedicines", totalMeds);
        stats.put("totalBatches", totalBatches);
        stats.put("totalScans", totalScans);
        stats.put("genuineResults", genuineCount);
        stats.put("suspiciousResults", suspiciousCount);
        stats.put("expiredResults", expiredCount);
        stats.put("recalledResults", recalledCount);
        stats.put("spuriousResults", spuriousCount);
        stats.put("approvedFormulationResults", approvedFormulationCount);
        stats.put("pendingReports", reportRepository.findAll().stream().filter(r -> "PENDING_REVIEW".equals(r.getStatus())).count());
        stats.put("allReportsCount", reportRepository.count());

        List<ScanRecord> allScans = scanRecordRepository.findAllByOrderByScannedAtDesc();
        stats.put("recentActivity", allScans.stream().limit(8).toList());

        return ResponseEntity.ok(stats);
    }

    @GetMapping("/users")
    public ResponseEntity<List<User>> getAllUsers() {
        return ResponseEntity.ok(userRepository.findAll());
    }

    @GetMapping("/verifications")
    public ResponseEntity<List<ScanRecord>> getAllVerifications() {
        return ResponseEntity.ok(scanRecordRepository.findAllByOrderByScannedAtDesc());
    }

    @GetMapping("/verifications/{id}")
    public ResponseEntity<?> getVerificationDetail(@PathVariable Long id) {
        return scanRecordRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/analytics")
    public ResponseEntity<Map<String, Object>> getAnalytics() {
        Map<String, Object> analytics = new HashMap<>();
        List<ScanRecord> allScans = scanRecordRepository.findAllByOrderByScannedAtDesc();

        // 1. Status breakdown
        Map<String, Long> statusBreakdown = new HashMap<>();
        statusBreakdown.put("GENUINE_VALID", scanRecordRepository.countByStatus(VerificationStatus.GENUINE_VALID));
        statusBreakdown.put("EXPIRED", scanRecordRepository.countByStatus(VerificationStatus.EXPIRED));
        statusBreakdown.put("RECALLED_NSQ", scanRecordRepository.countByStatus(VerificationStatus.RECALLED_NSQ) + scanRecordRepository.countByStatus(VerificationStatus.RECALLED));
        statusBreakdown.put("SPURIOUS_ALERT", scanRecordRepository.countByStatus(VerificationStatus.SPURIOUS_ALERT));
        statusBreakdown.put("APPROVED_FORMULATION_ONLY", scanRecordRepository.countByStatus(VerificationStatus.APPROVED_FORMULATION_ONLY));
        statusBreakdown.put("MISMATCH_SUSPECT", scanRecordRepository.countByStatus(VerificationStatus.MISMATCH_SUSPECT));
        statusBreakdown.put("BATCH_NOT_FOUND", scanRecordRepository.countByStatus(VerificationStatus.BATCH_NOT_FOUND) + scanRecordRepository.countByStatus(VerificationStatus.UNKNOWN_UNREGISTERED));
        analytics.put("statusBreakdown", statusBreakdown);

        // 2. Activity grouped by date (last 14 days)
        Map<String, Long> activityTimeline = new TreeMap<>();
        DateTimeFormatter df = DateTimeFormatter.ofPattern("yyyy-MM-dd");
        LocalDate now = LocalDate.now();
        for (int i = 13; i >= 0; i--) {
            activityTimeline.put(now.minusDays(i).format(df), 0L);
        }
        allScans.forEach(s -> {
            if (s.getScannedAt() != null) {
                String dKey = s.getScannedAt().format(df);
                if (activityTimeline.containsKey(dKey)) {
                    activityTimeline.put(dKey, activityTimeline.get(dKey) + 1);
                }
            }
        });
        analytics.put("activityTimeline", activityTimeline);

        // 3. Registered users growth
        List<User> users = userRepository.findAll();
        Map<String, Long> usersByMonth = new TreeMap<>();
        DateTimeFormatter monthFmt = DateTimeFormatter.ofPattern("yyyy-MM");
        for (User u : users) {
            if (u.getCreatedAt() != null) {
                String mKey = u.getCreatedAt().format(monthFmt);
                usersByMonth.put(mKey, usersByMonth.getOrDefault(mKey, 0L) + 1);
            }
        }
        analytics.put("usersGrowth", usersByMonth);
        analytics.put("totalUsers", users.size());
        analytics.put("totalScans", allScans.size());

        return ResponseEntity.ok(analytics);
    }

    @GetMapping("/batches")
    public ResponseEntity<List<MedicineBatch>> getAllBatches() {
        return ResponseEntity.ok(batchRepository.findAll());
    }

    @GetMapping("/medicines")
    public ResponseEntity<List<Medicine>> getAllMedicines() {
        return ResponseEntity.ok(medicineRepository.findAll());
    }

    @PostMapping("/medicines")
    public ResponseEntity<?> createMedicine(@RequestBody Map<String, String> payload) {
        String name = payload.get("name");
        String manufacturer = payload.get("manufacturer");

        if (name == null || manufacturer == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "Name and manufacturer are required"));
        }

        Medicine medicine = new Medicine();
        medicine.setName(name.trim());
        medicine.setGenericName(payload.get("genericName"));
        medicine.setManufacturer(manufacturer.trim());
        medicine.setDosageForm(payload.get("dosageForm"));
        medicine.setStrength(payload.get("strength"));
        medicine.setRegistrationNumber(payload.get("registrationNumber"));
        medicine.setComposition(payload.get("composition"));
        medicine.setCategory(payload.get("category"));
        medicine.setApprovalNumber(payload.get("approvalNumber"));
        if (payload.get("approvalDate") != null && !payload.get("approvalDate").trim().isEmpty()) {
            try { medicine.setApprovalDate(LocalDate.parse(payload.get("approvalDate").trim())); } catch (Exception ignored) {}
        }
        medicine.setSourceReference(payload.getOrDefault("sourceReference", "CDSCO SUGAM Reference Records"));
        medicine.setDataSource(payload.getOrDefault("dataSource", "CDSCO Official Registry"));
        medicine.setLastUpdated(LocalDateTime.now());

        Medicine saved = medicineRepository.save(medicine);
        return ResponseEntity.ok(saved);
    }

    @PutMapping("/medicines/{id}")
    public ResponseEntity<?> updateMedicine(@PathVariable Long id, @RequestBody Map<String, String> payload) {
        Optional<Medicine> medOpt = medicineRepository.findById(id);
        if (medOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        Medicine medicine = medOpt.get();
        if (payload.containsKey("name")) medicine.setName(payload.get("name"));
        if (payload.containsKey("genericName")) medicine.setGenericName(payload.get("genericName"));
        if (payload.containsKey("manufacturer")) medicine.setManufacturer(payload.get("manufacturer"));
        if (payload.containsKey("dosageForm")) medicine.setDosageForm(payload.get("dosageForm"));
        if (payload.containsKey("strength")) medicine.setStrength(payload.get("strength"));
        if (payload.containsKey("registrationNumber")) medicine.setRegistrationNumber(payload.get("registrationNumber"));
        if (payload.containsKey("composition")) medicine.setComposition(payload.get("composition"));
        if (payload.containsKey("category")) medicine.setCategory(payload.get("category"));
        if (payload.containsKey("approvalNumber")) medicine.setApprovalNumber(payload.get("approvalNumber"));
        if (payload.containsKey("approvalDate") && payload.get("approvalDate") != null && !payload.get("approvalDate").isEmpty()) {
            try { medicine.setApprovalDate(LocalDate.parse(payload.get("approvalDate"))); } catch (Exception ignored) {}
        }
        if (payload.containsKey("sourceReference")) medicine.setSourceReference(payload.get("sourceReference"));
        if (payload.containsKey("dataSource")) medicine.setDataSource(payload.get("dataSource"));
        medicine.setLastUpdated(LocalDateTime.now());

        return ResponseEntity.ok(medicineRepository.save(medicine));
    }

    @PostMapping("/batches")
    public ResponseEntity<?> createBatch(@RequestBody Map<String, Object> payload) {
        Long medicineId = Long.valueOf(payload.get("medicineId").toString());
        String batchNumber = (String) payload.get("batchNumber");
        String mfgDate = (String) payload.get("manufacturingDate");
        String expDate = (String) payload.get("expiryDate");
        boolean isRecalled = Boolean.TRUE.equals(payload.get("isRecalled"));
        String recallReason = (String) payload.get("recallReason");
        String alertType = payload.getOrDefault("alertType", isRecalled ? "NSQ" : "STANDARD").toString();
        String reportingLab = (String) payload.get("reportingLab");
        String sourceReference = (String) payload.get("sourceReference");

        Optional<Medicine> medOpt = medicineRepository.findById(medicineId);
        if (medOpt.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Medicine with ID " + medicineId + " not found"));
        }

        MedicineBatch batch = new MedicineBatch();
        batch.setBatchNumber(batchNumber.trim().toUpperCase());
        batch.setMedicine(medOpt.get());
        batch.setManufacturingDate(LocalDate.parse(mfgDate));
        batch.setExpiryDate(LocalDate.parse(expDate));
        batch.setRecalled(isRecalled);
        batch.setAlertType(alertType);
        batch.setRecallReason(recallReason);
        batch.setReportingLab(reportingLab);
        batch.setSourceReference(sourceReference);
        batch.setAuthenticBatch(!"SPURIOUS".equalsIgnoreCase(alertType));
        batch.setDataSource(payload.getOrDefault("dataSource", "Manufacturer Lot Filing Registry").toString());
        batch.setLastUpdated(LocalDateTime.now());

        MedicineBatch saved = batchRepository.save(batch);
        return ResponseEntity.ok(saved);
    }

    @PatchMapping("/batches/{id}/recall")
    public ResponseEntity<?> toggleRecall(@PathVariable Long id, @RequestBody Map<String, Object> payload) {
        Optional<MedicineBatch> batchOpt = batchRepository.findById(id);
        if (batchOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        MedicineBatch batch = batchOpt.get();
        boolean recalled = Boolean.TRUE.equals(payload.get("isRecalled"));
        batch.setRecalled(recalled);
        if (recalled) {
            String reason = (String) payload.getOrDefault("recallReason", "Mandatory safety recall issued by regulatory authority");
            batch.setRecallReason(reason);
            String alertType = (String) payload.getOrDefault("alertType", reason.toLowerCase().contains("spurious") ? "SPURIOUS" : "NSQ");
            batch.setAlertType(alertType);
        } else {
            batch.setRecallReason(null);
            batch.setAlertType("STANDARD");
        }
        batch.setLastUpdated(LocalDateTime.now());

        return ResponseEntity.ok(batchRepository.save(batch));
    }

    // --- CSV IMPORT & TEMPLATE EXPORT ENDPOINTS ---

    @PostMapping(value = "/medicines/import-csv", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ImportSummaryDto> importMedicinesCsv(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "type", defaultValue = "medicines") String type) {
        try {
            ImportSummaryDto summary;
            if ("batches".equalsIgnoreCase(type)) {
                summary = medicineImportService.importBatchesCsv(file.getInputStream());
            } else if ("kaggle".equalsIgnoreCase(type)) {
                summary = medicineImportService.importKaggleCsv(file.getInputStream());
            } else {
                summary = medicineImportService.importMedicinesCsv(file.getInputStream());
            }
            return ResponseEntity.ok(summary);
        } catch (Exception e) {
            ImportSummaryDto errSummary = new ImportSummaryDto(type.toUpperCase());
            errSummary.setMessage("File upload error: " + e.getMessage());
            errSummary.getErrors().add(e.getMessage());
            return ResponseEntity.badRequest().body(errSummary);
        }
    }

    @GetMapping("/medicines/csv-template")
    public ResponseEntity<byte[]> downloadCsvTemplate(@RequestParam(value = "type", defaultValue = "medicines") String type) {
        String csvContent = "batches".equalsIgnoreCase(type)
                ? medicineImportService.generateBatchCsvTemplate()
                : medicineImportService.generateMedicineCsvTemplate();

        String filename = "batches".equalsIgnoreCase(type) ? "pharma_batches_template.csv" : "cdsco_medicines_template.csv";

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(csvContent.getBytes(StandardCharsets.UTF_8));
    }

    @PostMapping("/medicines/seed-cdsco")
    public ResponseEntity<Map<String, Object>> seedCdscoData() {
        medicineImportService.seedOfficialCdscoDataIfEmpty();
        Map<String, Object> resp = new HashMap<>();
        resp.put("success", true);
        resp.put("totalMedicines", medicineRepository.count());
        resp.put("totalBatches", batchRepository.count());
        resp.put("message", "CDSCO official reference medicines and batches processed successfully.");
        return ResponseEntity.ok(resp);
    }

    @GetMapping("/reports")
    public ResponseEntity<List<SuspiciousReport>> getAllReports() {
        return ResponseEntity.ok(reportRepository.findAllByOrderByReportedAtDesc());
    }

    @PatchMapping("/reports/{id}/status")
    public ResponseEntity<?> updateReportStatus(@PathVariable Long id, @RequestBody Map<String, String> payload) {
        Optional<SuspiciousReport> reportOpt = reportRepository.findById(id);
        if (reportOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        SuspiciousReport report = reportOpt.get();
        if (payload.containsKey("status")) {
            report.setStatus(payload.get("status"));
        }
        if (payload.containsKey("adminNotes")) {
            report.setAdminNotes(payload.get("adminNotes"));
        }

        return ResponseEntity.ok(reportRepository.save(report));
    }
}
