package com.pharmaverify.service;

import com.pharmaverify.dto.ImportSummaryDto;
import com.pharmaverify.entity.Medicine;
import com.pharmaverify.entity.MedicineBatch;
import com.pharmaverify.repository.MedicineBatchRepository;
import com.pharmaverify.repository.MedicineRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@Service
public class MedicineImportService {

    private static final Logger log = LoggerFactory.getLogger(MedicineImportService.class);
    private static final String KAGGLE_DATA_SOURCE = "Kaggle - Indian Medicine Verification 1200 v2";
    private static final String KAGGLE_SOURCE_FILE = "indian_medicine_verification_1200-v2.csv";
    private static final Set<String> KAGGLE_STATUSES = Set.of(
            "Reference Match / Active", "Expired", "Recalled / Flagged"
    );

    private final MedicineRepository medicineRepository;
    private final MedicineBatchRepository batchRepository;

    public MedicineImportService(MedicineRepository medicineRepository, MedicineBatchRepository batchRepository) {
        this.medicineRepository = medicineRepository;
        this.batchRepository = batchRepository;
    }

    @Transactional
    public ImportSummaryDto importMedicinesCsv(InputStream inputStream) {
        ImportSummaryDto summary = new ImportSummaryDto("MEDICINES");
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(inputStream, StandardCharsets.UTF_8))) {
            String headerLine = reader.readLine();
            if (headerLine == null) {
                summary.setMessage("CSV file is empty");
                return summary;
            }

            List<String> headers = parseCsvLine(headerLine);
            Map<String, Integer> headerMap = new HashMap<>();
            for (int i = 0; i < headers.size(); i++) {
                headerMap.put(headers.get(i).trim().toLowerCase(), i);
            }

            String line;
            int rowIdx = 1;
            while ((line = reader.readLine()) != null) {
                rowIdx++;
                if (line.trim().isEmpty()) continue;
                summary.setTotalProcessed(summary.getTotalProcessed() + 1);

                List<String> fields = parseCsvLine(line);
                try {
                    String regNum = getField(fields, headerMap, "registration_number");
                    String name = getField(fields, headerMap, "name");
                    String genericName = getField(fields, headerMap, "generic_name");
                    String manufacturer = getField(fields, headerMap, "manufacturer");
                    String dosageForm = getField(fields, headerMap, "dosage_form");
                    String strength = getField(fields, headerMap, "strength");
                    String composition = getField(fields, headerMap, "composition");
                    String category = getField(fields, headerMap, "category");
                    String approvalNumber = getField(fields, headerMap, "approval_number");
                    String approvalDateStr = getField(fields, headerMap, "approval_date");
                    String dataSource = getField(fields, headerMap, "data_source");
                    String sourceRef = getField(fields, headerMap, "source_reference");

                    if (name == null || name.trim().isEmpty() || manufacturer == null || manufacturer.trim().isEmpty()) {
                        summary.getErrors().add("Row " + rowIdx + ": Name and Manufacturer are mandatory");
                        summary.setSkippedCount(summary.getSkippedCount() + 1);
                        continue;
                    }

                    LocalDate approvalDate = null;
                    if (approvalDateStr != null && !approvalDateStr.trim().isEmpty()) {
                        try {
                            approvalDate = LocalDate.parse(approvalDateStr.trim());
                        } catch (Exception e) {
                            // Ignored or logged
                        }
                    }

                    // Check if medicine already exists by registration_number or (name + manufacturer)
                    Optional<Medicine> existingOpt = Optional.empty();
                    if (regNum != null && !regNum.trim().isEmpty()) {
                        existingOpt = medicineRepository.findByRegistrationNumber(regNum.trim());
                    }
                    if (existingOpt.isEmpty()) {
                        existingOpt = medicineRepository.findByNameIgnoreCaseAndManufacturerIgnoreCase(name.trim(), manufacturer.trim());
                    }

                    if (existingOpt.isPresent()) {
                        Medicine existing = existingOpt.get();
                        existing.setName(name.trim());
                        if (genericName != null) existing.setGenericName(genericName.trim());
                        if (dosageForm != null) existing.setDosageForm(dosageForm.trim());
                        if (strength != null) existing.setStrength(strength.trim());
                        if (composition != null) existing.setComposition(composition.trim());
                        if (category != null) existing.setCategory(category.trim());
                        if (approvalNumber != null) existing.setApprovalNumber(approvalNumber.trim());
                        if (approvalDate != null) existing.setApprovalDate(approvalDate);
                        if (dataSource != null && !dataSource.trim().isEmpty()) existing.setDataSource(dataSource.trim());
                        if (sourceRef != null && !sourceRef.trim().isEmpty()) existing.setSourceReference(sourceRef.trim());
                        existing.setLastUpdated(LocalDateTime.now());
                        medicineRepository.save(existing);
                        summary.setUpdatedCount(summary.getUpdatedCount() + 1);
                    } else {
                        Medicine newMed = new Medicine();
                        newMed.setName(name.trim());
                        newMed.setManufacturer(manufacturer.trim());
                        newMed.setGenericName(genericName != null ? genericName.trim() : null);
                        newMed.setDosageForm(dosageForm != null ? dosageForm.trim() : "Tablet");
                        newMed.setStrength(strength != null ? strength.trim() : null);
                        newMed.setRegistrationNumber(regNum != null && !regNum.trim().isEmpty() ? regNum.trim() : null);
                        newMed.setComposition(composition != null ? composition.trim() : null);
                        newMed.setCategory(category != null ? category.trim() : null);
                        newMed.setApprovalNumber(approvalNumber != null ? approvalNumber.trim() : null);
                        newMed.setApprovalDate(approvalDate);
                        newMed.setDataSource(dataSource != null && !dataSource.trim().isEmpty() ? dataSource.trim() : "CDSCO Official Drug Registry");
                        newMed.setSourceReference(sourceRef != null && !sourceRef.trim().isEmpty() ? sourceRef.trim() : "Official Regulatory Publication");
                        newMed.setLastUpdated(LocalDateTime.now());
                        medicineRepository.save(newMed);
                        summary.setInsertedCount(summary.getInsertedCount() + 1);
                    }
                } catch (Exception ex) {
                    summary.getErrors().add("Row " + rowIdx + " error: " + ex.getMessage());
                    summary.setSkippedCount(summary.getSkippedCount() + 1);
                }
            }
            summary.setMessage(String.format("Medicines processed: %d (New: %d, Updated: %d, Errors/Skipped: %d)",
                    summary.getTotalProcessed(), summary.getInsertedCount(), summary.getUpdatedCount(), summary.getSkippedCount()));
        } catch (Exception e) {
            summary.setMessage("Import failed: " + e.getMessage());
            summary.getErrors().add(e.getMessage());
        }
        return summary;
    }

    @Transactional
    public ImportSummaryDto importBatchesCsv(InputStream inputStream) {
        ImportSummaryDto summary = new ImportSummaryDto("BATCHES");
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(inputStream, StandardCharsets.UTF_8))) {
            String headerLine = reader.readLine();
            if (headerLine == null) {
                summary.setMessage("CSV file is empty");
                return summary;
            }

            List<String> headers = parseCsvLine(headerLine);
            Map<String, Integer> headerMap = new HashMap<>();
            for (int i = 0; i < headers.size(); i++) {
                headerMap.put(headers.get(i).trim().toLowerCase(), i);
            }

            String line;
            int rowIdx = 1;
            while ((line = reader.readLine()) != null) {
                rowIdx++;
                if (line.trim().isEmpty()) continue;
                summary.setTotalProcessed(summary.getTotalProcessed() + 1);

                List<String> fields = parseCsvLine(line);
                try {
                    String regNum = getField(fields, headerMap, "registration_number");
                    String medicineName = getField(fields, headerMap, "medicine_name");
                    String batchNumber = getField(fields, headerMap, "batch_number");
                    String mfgDateStr = getField(fields, headerMap, "manufacturing_date");
                    String expDateStr = getField(fields, headerMap, "expiry_date");
                    String isRecalledStr = getField(fields, headerMap, "is_recalled");
                    String alertType = getField(fields, headerMap, "alert_type");
                    String recallReason = getField(fields, headerMap, "recall_reason");
                    String reportingLab = getField(fields, headerMap, "reporting_lab");
                    String dataSource = getField(fields, headerMap, "data_source");
                    String sourceRef = getField(fields, headerMap, "source_reference");

                    if (batchNumber == null || batchNumber.trim().isEmpty()) {
                        summary.getErrors().add("Row " + rowIdx + ": Batch number is mandatory");
                        summary.setSkippedCount(summary.getSkippedCount() + 1);
                        continue;
                    }

                    // Find parent medicine
                    Optional<Medicine> medOpt = Optional.empty();
                    if (regNum != null && !regNum.trim().isEmpty()) {
                        medOpt = medicineRepository.findByRegistrationNumber(regNum.trim());
                    }
                    if (medOpt.isEmpty() && medicineName != null && !medicineName.trim().isEmpty()) {
                        medOpt = medicineRepository.findByNameIgnoreCase(medicineName.trim());
                    }

                    if (medOpt.isEmpty()) {
                        summary.getErrors().add("Row " + rowIdx + ": Medicine not found for registration/name: " + (regNum != null ? regNum : medicineName));
                        summary.setSkippedCount(summary.getSkippedCount() + 1);
                        continue;
                    }

                    Medicine medicine = medOpt.get();
                    String cleanBatchNum = batchNumber.trim().toUpperCase();

                    LocalDate mfgDate = LocalDate.now().minusMonths(6);
                    if (mfgDateStr != null && !mfgDateStr.trim().isEmpty()) {
                        try { mfgDate = LocalDate.parse(mfgDateStr.trim()); } catch (Exception ignored) {}
                    }

                    LocalDate expDate = LocalDate.now().plusYears(2);
                    if (expDateStr != null && !expDateStr.trim().isEmpty()) {
                        try { expDate = LocalDate.parse(expDateStr.trim()); } catch (Exception ignored) {}
                    }

                    boolean isRecalled = Boolean.parseBoolean(isRecalledStr) || (alertType != null && ("NSQ".equalsIgnoreCase(alertType) || "SPURIOUS".equalsIgnoreCase(alertType)));
                    String cleanAlertType = alertType != null && !alertType.trim().isEmpty() ? alertType.trim().toUpperCase() : (isRecalled ? "NSQ" : "STANDARD");

                    // Composite check: (medicine_id, batch_number)
                    Optional<MedicineBatch> existingBatchOpt = batchRepository.findByMedicineIdAndBatchNumberIgnoreCase(medicine.getId(), cleanBatchNum);

                    if (existingBatchOpt.isPresent()) {
                        MedicineBatch existing = existingBatchOpt.get();
                        existing.setManufacturingDate(mfgDate);
                        existing.setExpiryDate(expDate);
                        existing.setRecalled(isRecalled);
                        existing.setAlertType(cleanAlertType);
                        existing.setRecallReason(recallReason != null ? recallReason.trim() : null);
                        existing.setReportingLab(reportingLab != null ? reportingLab.trim() : null);
                        if (dataSource != null && !dataSource.trim().isEmpty()) existing.setDataSource(dataSource.trim());
                        if (sourceRef != null && !sourceRef.trim().isEmpty()) existing.setSourceReference(sourceRef.trim());
                        existing.setLastUpdated(LocalDateTime.now());
                        batchRepository.save(existing);
                        summary.setUpdatedCount(summary.getUpdatedCount() + 1);
                    } else {
                        MedicineBatch newBatch = new MedicineBatch();
                        newBatch.setMedicine(medicine);
                        newBatch.setBatchNumber(cleanBatchNum);
                        newBatch.setManufacturingDate(mfgDate);
                        newBatch.setExpiryDate(expDate);
                        newBatch.setRecalled(isRecalled);
                        newBatch.setAlertType(cleanAlertType);
                        newBatch.setRecallReason(recallReason != null ? recallReason.trim() : null);
                        newBatch.setReportingLab(reportingLab != null ? reportingLab.trim() : null);
                        newBatch.setDataSource(dataSource != null && !dataSource.trim().isEmpty() ? dataSource.trim() : "CDSCO Batch Filing");
                        newBatch.setSourceReference(sourceRef != null && !sourceRef.trim().isEmpty() ? sourceRef.trim() : "Regulatory Batch Release");
                        newBatch.setAuthenticBatch(!"SPURIOUS".equalsIgnoreCase(cleanAlertType));
                        newBatch.setLastUpdated(LocalDateTime.now());
                        batchRepository.save(newBatch);
                        summary.setInsertedCount(summary.getInsertedCount() + 1);
                    }
                } catch (Exception ex) {
                    summary.getErrors().add("Row " + rowIdx + " error: " + ex.getMessage());
                    summary.setSkippedCount(summary.getSkippedCount() + 1);
                }
            }
            summary.setMessage(String.format("Batches processed: %d (New: %d, Updated: %d, Errors/Skipped: %d)",
                    summary.getTotalProcessed(), summary.getInsertedCount(), summary.getUpdatedCount(), summary.getSkippedCount()));
        } catch (Exception e) {
            summary.setMessage("Batch import failed: " + e.getMessage());
            summary.getErrors().add(e.getMessage());
        }
        return summary;
    }

    @Transactional
    public ImportSummaryDto importKaggleCsv(InputStream inputStream) {
        ImportSummaryDto summary = new ImportSummaryDto("KAGGLE");
        Map<String, Medicine> medicineCache = new HashMap<>();
        int newMedicineCount = 0;

        try (BufferedReader reader = new BufferedReader(new InputStreamReader(inputStream, StandardCharsets.UTF_8))) {
            String headerLine = reader.readLine();
            if (headerLine == null) {
                summary.setMessage("CSV file is empty");
                return summary;
            }

            List<String> headers = parseCsvLine(headerLine.replace("\uFEFF", ""));
            Map<String, Integer> headerMap = new HashMap<>();
            for (int i = 0; i < headers.size(); i++) {
                headerMap.put(headers.get(i).trim().toLowerCase(Locale.ROOT), i);
            }

            List<String> requiredHeaders = List.of(
                    "medicine", "manufacturer", "batch_number", "manufacturing_date", "expiry_date", "status"
            );
            if (!headerMap.keySet().containsAll(requiredHeaders)) {
                summary.setMessage("Invalid Kaggle CSV header");
                summary.getErrors().add("Required columns: " + String.join(", ", requiredHeaders));
                return summary;
            }

            String line;
            int rowIdx = 1;
            while ((line = reader.readLine()) != null) {
                rowIdx++;
                if (line.trim().isEmpty()) continue;
                summary.setTotalProcessed(summary.getTotalProcessed() + 1);

                List<String> fields = parseCsvLine(line);
                try {
                    String name = getField(fields, headerMap, "medicine");
                    String manufacturer = getField(fields, headerMap, "manufacturer");
                    String batchNumber = getField(fields, headerMap, "batch_number");
                    String manufacturingDateStr = getField(fields, headerMap, "manufacturing_date");
                    String expiryDateStr = getField(fields, headerMap, "expiry_date");
                    String status = getField(fields, headerMap, "status");

                    if (name == null || manufacturer == null || batchNumber == null
                            || manufacturingDateStr == null || expiryDateStr == null || status == null) {
                        summary.getErrors().add("Row " + rowIdx + ": All Kaggle columns are mandatory");
                        summary.setSkippedCount(summary.getSkippedCount() + 1);
                        continue;
                    }
                    if (!KAGGLE_STATUSES.contains(status)) {
                        summary.getErrors().add("Row " + rowIdx + ": Unsupported status: " + status);
                        summary.setSkippedCount(summary.getSkippedCount() + 1);
                        continue;
                    }

                    LocalDate manufacturingDate = LocalDate.parse(manufacturingDateStr);
                    LocalDate expiryDate = LocalDate.parse(expiryDateStr);
                    if (manufacturingDate.isAfter(expiryDate)) {
                        summary.getErrors().add("Row " + rowIdx + ": Manufacturing date is after expiry date");
                        summary.setSkippedCount(summary.getSkippedCount() + 1);
                        continue;
                    }

                    String medicineKey = name.toLowerCase(Locale.ROOT) + "\u0000"
                            + manufacturer.toLowerCase(Locale.ROOT);
                    Medicine medicine = medicineCache.get(medicineKey);
                    if (medicine == null) {
                        Optional<Medicine> existingMedicine = medicineRepository
                                .findByNameIgnoreCaseAndManufacturerIgnoreCase(name, manufacturer);
                        if (existingMedicine.isPresent()) {
                            medicine = existingMedicine.get();
                        } else {
                            medicine = new Medicine();
                            medicine.setName(name);
                            medicine.setManufacturer(manufacturer);
                            medicine.setDosageForm("Not specified");
                            medicine.setDataSource(KAGGLE_DATA_SOURCE);
                            medicine.setSourceReference("Kaggle dataset: " + KAGGLE_SOURCE_FILE);
                            medicine.setLastUpdated(LocalDateTime.now());
                            medicine = medicineRepository.save(medicine);
                            newMedicineCount++;
                        }
                        medicineCache.put(medicineKey, medicine);
                    }

                    String cleanBatchNumber = batchNumber.toUpperCase(Locale.ROOT);
                    Optional<MedicineBatch> existingBatch = batchRepository
                            .findByMedicineIdAndBatchNumberIgnoreCase(medicine.getId(), cleanBatchNumber);
                    if (existingBatch.isPresent()) {
                        summary.setSkippedCount(summary.getSkippedCount() + 1);
                        continue;
                    }

                    boolean recalled = "Recalled / Flagged".equals(status);
                    MedicineBatch batch = new MedicineBatch();
                    batch.setMedicine(medicine);
                    batch.setBatchNumber(cleanBatchNumber);
                    batch.setManufacturingDate(manufacturingDate);
                    batch.setExpiryDate(expiryDate);
                    batch.setRecalled(recalled);
                    batch.setAlertType(recalled ? "NSQ" : "STANDARD");
                    batch.setRecallReason(recalled ? "Kaggle dataset status: Recalled / Flagged" : null);
                    batch.setAuthenticBatch(true);
                    batch.setDataSource(KAGGLE_DATA_SOURCE);
                    batch.setSourceReference("Kaggle dataset: " + KAGGLE_SOURCE_FILE + "; status: " + status);
                    batch.setLastUpdated(LocalDateTime.now());
                    batchRepository.save(batch);
                    summary.setInsertedCount(summary.getInsertedCount() + 1);
                } catch (Exception ex) {
                    summary.getErrors().add("Row " + rowIdx + " error: " + ex.getMessage());
                    summary.setSkippedCount(summary.getSkippedCount() + 1);
                }
            }

            summary.setMessage(String.format(
                    "Kaggle rows processed: %d (New batches: %d, New medicines: %d, Skipped existing: %d, Errors: %d)",
                    summary.getTotalProcessed(), summary.getInsertedCount(), newMedicineCount,
                    summary.getSkippedCount(), summary.getErrors().size()
            ));
        } catch (Exception e) {
            summary.setMessage("Kaggle import failed: " + e.getMessage());
            summary.getErrors().add(e.getMessage());
        }
        return summary;
    }

    @Transactional
    public void seedOfficialCdscoDataIfEmpty() {
        try {
            ClassPathResource medResource = new ClassPathResource("data/cdsco_approved_medicines.csv");
            if (medResource.exists()) {
                log.info("Seeding / updating official CDSCO medicines from classpath CSV...");
                importMedicinesCsv(medResource.getInputStream());
            }

            ClassPathResource batchResource = new ClassPathResource("data/cdsco_drug_batches.csv");
            if (batchResource.exists()) {
                log.info("Seeding / updating official CDSCO batches from classpath CSV...");
                importBatchesCsv(batchResource.getInputStream());
            }
        } catch (Exception e) {
            log.warn("Auto-seeding CDSCO data encountered exception: {}", e.getMessage());
        }
    }

    public String generateMedicineCsvTemplate() {
        return "registration_number,name,generic_name,manufacturer,dosage_form,strength,composition,category,approval_number,approval_date,data_source,source_reference\n" +
                "CDSCO-APV-2024-0001,Example Drug 500mg,Example Active API,Example Pharma Ltd,Tablet,500mg,Each tablet contains Example API 500mg,Therapeutic Category,F.No. 01-01/2024-DC,2024-01-15,CDSCO SUGAM Official Registry,CDSCO Approved New Drugs List Form 46\n";
    }

    public String generateBatchCsvTemplate() {
        return "registration_number,batch_number,manufacturing_date,expiry_date,is_recalled,alert_type,recall_reason,reporting_lab,data_source,source_reference\n" +
                "CDSCO-APV-2024-0001,EXA2401,2024-01-10,2026-12-31,false,STANDARD,,,CDSCO Authorized Manufacturer Registry,Batch Release Certificate Ref EXA2401\n" +
                "CDSCO-APV-2024-0001,NSQ-EXA-102,2023-06-01,2025-05-31,true,NSQ,Fails Dissolution Test under IP specifications,Central Drugs Laboratory (CDL) Kolkata,CDSCO Monthly NSQ Drug Alert,Monthly Alert Notice QA/2023\n" +
                "CDSCO-APV-2024-0001,SPUR-EXA-999,2023-11-01,2026-10-31,true,SPURIOUS,Purported firm denied manufacturing lot (Counterfeit packaging),State Drugs Control Administration,CDSCO Spurious Drug Alert,Enforcement Bulletin 2023-SPUR\n";
    }

    private List<String> parseCsvLine(String line) {
        List<String> tokens = new ArrayList<>();
        StringBuilder sb = new StringBuilder();
        boolean inQuotes = false;
        for (int i = 0; i < line.length(); i++) {
            char c = line.charAt(i);
            if (c == '\"') {
                inQuotes = !inQuotes;
            } else if (c == ',' && !inQuotes) {
                tokens.add(sb.toString().trim());
                sb.setLength(0);
            } else {
                sb.append(c);
            }
        }
        tokens.add(sb.toString().trim());
        return tokens;
    }

    private String getField(List<String> fields, Map<String, Integer> headerMap, String key) {
        Integer idx = headerMap.get(key);
        if (idx == null || idx >= fields.size()) return null;
        String val = fields.get(idx).trim();
        if (val.startsWith("\"") && val.endsWith("\"") && val.length() >= 2) {
            val = val.substring(1, val.length() - 1).trim();
        }
        return val.isEmpty() ? null : val;
    }
}
