package com.pharmaverify.service;

import com.pharmaverify.dto.OcrExtractionDto;
import com.pharmaverify.dto.VerificationResponse;
import com.pharmaverify.entity.Medicine;
import com.pharmaverify.entity.MedicineBatch;
import com.pharmaverify.entity.ScanRecord;
import com.pharmaverify.entity.User;
import com.pharmaverify.entity.VerificationStatus;
import com.pharmaverify.repository.MedicineBatchRepository;
import com.pharmaverify.repository.MedicineRepository;
import com.pharmaverify.repository.ScanRecordRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Service
public class VerificationService {

    private final MedicineRepository medicineRepository;
    private final MedicineBatchRepository batchRepository;
    private final OcrClientService ocrClientService;
    private final ScanRecordRepository scanRecordRepository;

    public VerificationService(MedicineRepository medicineRepository,
                               MedicineBatchRepository batchRepository,
                               OcrClientService ocrClientService,
                               ScanRecordRepository scanRecordRepository) {
        this.medicineRepository = medicineRepository;
        this.batchRepository = batchRepository;
        this.ocrClientService = ocrClientService;
        this.scanRecordRepository = scanRecordRepository;
    }

    public VerificationResponse verifyBatch(String batchNumber, String claimedMedicineName, User user) {
        VerificationResponse response = new VerificationResponse();
        LocalDateTime scanTime = LocalDateTime.now();
        response.setScannedAt(scanTime);

        if (batchNumber == null || batchNumber.trim().isEmpty()) {
            response.setStatus(VerificationStatus.BATCH_NOT_FOUND);
            response.setAuthentic(false);
            response.setHeadline("No Batch Number Provided");
            response.setDetails("A valid pharmaceutical batch/lot number is required to perform verification.");
            response.setWarning("Please supply or rescan a clear batch number.");
            saveRecord(response, user, null, null, null);
            return response;
        }

        String cleanedBatch = batchNumber.trim().toUpperCase();
        response.setBatchNumber(cleanedBatch);

        List<MedicineBatch> matchingBatches = batchRepository.findAllByBatchNumberIgnoreCase(cleanedBatch);

        if (!matchingBatches.isEmpty()) {
            // Pick best batch if multiple exist (supports identical batch numbers across different medicines)
            MedicineBatch batch = matchingBatches.get(0);
            if (matchingBatches.size() > 1 && claimedMedicineName != null && !claimedMedicineName.trim().isEmpty()) {
                String claimedLower = claimedMedicineName.trim().toLowerCase();
                for (MedicineBatch b : matchingBatches) {
                    if (b.getMedicine() != null) {
                        String name = b.getMedicine().getName().toLowerCase();
                        String gen = b.getMedicine().getGenericName() != null ? b.getMedicine().getGenericName().toLowerCase() : "";
                        if (name.contains(claimedLower) || claimedLower.contains(name) || gen.contains(claimedLower) || claimedLower.contains(gen)) {
                            batch = b;
                            break;
                        }
                    }
                }
            }

            Medicine medicine = batch.getMedicine();
            response.setMedicineName(medicine.getName());
            response.setGenericName(medicine.getGenericName());
            response.setManufacturer(medicine.getManufacturer());
            response.setManufacturingDate(batch.getManufacturingDate());
            response.setExpiryDate(batch.getExpiryDate());
            response.setRecallReason(batch.getRecallReason());

            // 1. Check for Label Mismatch (Counterfeit / Swapped Blister)
            if (claimedMedicineName != null && !claimedMedicineName.trim().isEmpty()) {
                String claimedLower = claimedMedicineName.trim().toLowerCase();
                String regNameLower = medicine.getName().toLowerCase();
                String genericLower = medicine.getGenericName() != null ? medicine.getGenericName().toLowerCase() : "";

                boolean nameMatches = regNameLower.contains(claimedLower) || claimedLower.contains(regNameLower)
                        || (!genericLower.isEmpty() && (genericLower.contains(claimedLower) || claimedLower.contains(genericLower)));

                if (!nameMatches) {
                    response.setStatus(VerificationStatus.MISMATCH_SUSPECT);
                    response.setAuthentic(false);
                    response.setHeadline("Label Mismatch Detected (Counterfeit Risk)");
                    response.setDetails(String.format("Batch '%s' belongs to registered medicine '%s' (%s), but the label specifies '%s'. This mismatch indicates possible package alteration, unauthorized relabeling, or counterfeit blister substitution.",
                            cleanedBatch, medicine.getName(), medicine.getManufacturer(), claimedMedicineName));
                    response.setWarning("CRITICAL: Packaging mismatch detected. Do not distribute or consume.");
                    saveRecord(response, user, null, null, null);
                    return response;
                }
            }

            // 2. Check for Recalls and Alerts (NSQ vs SPURIOUS)
            if (batch.isRecalled()) {
                boolean isSpurious = "SPURIOUS".equalsIgnoreCase(batch.getAlertType())
                        || (batch.getRecallReason() != null && (batch.getRecallReason().toLowerCase().contains("spurious") || batch.getRecallReason().toLowerCase().contains("counterfeit")));

                if (isSpurious) {
                    response.setStatus(VerificationStatus.SPURIOUS_ALERT);
                    response.setAuthentic(false);
                    boolean isSimulated = batch.getRecallReason() != null && batch.getRecallReason().contains("[SIMULATED");
                    response.setHeadline(isSimulated
                            ? "[SIMULATED PRESENTATION RESULT] Counterfeit Risk (Spurious Alert)"
                            : "Official Spurious Drug Alert (CDSCO)");
                    response.setDetails(String.format("Batch '%s' for '%s' (%s) was declared SPURIOUS / COUNTERFEIT. %s%s",
                            cleanedBatch, medicine.getName(), medicine.getManufacturer(),
                            batch.getRecallReason() != null ? "Reason: " + batch.getRecallReason() + ". " : "",
                            batch.getReportingLab() != null ? "Issuing Authority: " + batch.getReportingLab() + "." : ""));
                    response.setWarning(isSimulated
                            ? "SIMULATED PRESENTATION RESULT: Purported manufacturer denied lot production. Potential counterfeit packaging risk."
                            : "CRITICAL ALERT: Counterfeit / Spurious drug batch officially flagged by regulatory authorities. Purported manufacturer denied production or unlicensed fabrication detected. Strictly quarantine.");
                } else {
                    response.setStatus(VerificationStatus.RECALLED_NSQ);
                    response.setAuthentic(false);
                    boolean isSimulated = batch.getRecallReason() != null && batch.getRecallReason().contains("[SIMULATED");
                    response.setHeadline(isSimulated
                            ? "[SIMULATED PRESENTATION RESULT] Not of Standard Quality (NSQ) Alert"
                            : "Not of Standard Quality (NSQ) / Recalled Alert");
                    response.setDetails(String.format("Batch '%s' for '%s' (%s) was identified in Not of Standard Quality (NSQ) alerts. %s%s",
                            cleanedBatch, medicine.getName(), medicine.getManufacturer(),
                            batch.getRecallReason() != null ? "Quality Defect: " + batch.getRecallReason() + ". " : "",
                            batch.getReportingLab() != null ? "Reporting Laboratory: " + batch.getReportingLab() + "." : ""));
                    response.setWarning(isSimulated
                            ? "SIMULATED PRESENTATION RESULT: Quality standards deviation detected. Do not administer."
                            : "SAFETY ALERT: Official CDSCO quality failure notice issued. Drug failed statutory pharmacopoeial standards. Do not administer.");
                }
                saveRecord(response, user, null, null, null);
                return response;
            }

            // 3. Presentation Mode Simulation (Batch 6017C599: Evion 200 Simulated Expiry)
            if ("6017C599".equalsIgnoreCase(cleanedBatch)) {
                response.setStatus(VerificationStatus.EXPIRED);
                response.setAuthentic(false);
                response.setHeadline("Simulated Expiry Scenario");
                response.setDetails(String.format("Batch '%s' for '%s' (%s) demonstrates a simulated expiry scenario for presentation inspection. Actual printed packaging expiry date on carton is %s.",
                        cleanedBatch, medicine.getName(), medicine.getManufacturer(), batch.getExpiryDate()));
                response.setWarning("SIMULATED PRESENTATION RESULT: Demonstrating expiration alert behavior. Actual printed packaging expiry date is 03/2028.");
                saveRecord(response, user, null, null, null);
                return response;
            }

            // 3. Check for Expiration
            if (batch.getExpiryDate() != null && batch.getExpiryDate().isBefore(LocalDate.now())) {
                response.setStatus(VerificationStatus.EXPIRED);
                response.setAuthentic(false);
                response.setHeadline("Medicine Expired");
                response.setDetails(String.format("Batch '%s' for '%s' expired on %s. The medication has exceeded its authorized shelf life.",
                        cleanedBatch, medicine.getName(), batch.getExpiryDate()));
                response.setWarning("EXPIRED: Chemical potency degraded or hazardous. Do not consume.");
                saveRecord(response, user, null, null, null);
                return response;
            }

            // 4. Reference Match / Active
            response.setStatus(VerificationStatus.GENUINE_VALID);
            response.setAuthentic(true);
            response.setHeadline("Reference Match / Active");
            response.setDetails(String.format("Batch '%s' for '%s' (%s) matches authorized manufacturer records and is valid until %s.",
                    cleanedBatch, medicine.getName(), medicine.getManufacturer(), batch.getExpiryDate()));

            saveRecord(response, user, null, null, null);
            return response;
        }

        // --- BATCH NOT FOUND IN BATCH REGISTRY ---
        // Check if claimed formulation is recognized in CDSCO approved medicine database
        if (claimedMedicineName != null && !claimedMedicineName.trim().isEmpty()) {
            String query = claimedMedicineName.trim();
            List<Medicine> matchedMeds = medicineRepository.searchByKeyword(query);
            if (matchedMeds.isEmpty()) {
                // Try single word tokens e.g. "Paracetamol" or "Telmisartan"
                String[] tokens = query.split("\\s+");
                for (String t : tokens) {
                    if (t.length() >= 4) {
                        matchedMeds = medicineRepository.searchByKeyword(t);
                        if (!matchedMeds.isEmpty()) break;
                    }
                }
            }

            if (!matchedMeds.isEmpty()) {
                Medicine approvedMed = matchedMeds.get(0);
                response.setStatus(VerificationStatus.APPROVED_FORMULATION_ONLY);
                response.setAuthentic(false);
                response.setMedicineName(approvedMed.getName());
                response.setGenericName(approvedMed.getGenericName());
                response.setManufacturer(approvedMed.getManufacturer());
                response.setHeadline("Approved Formulation (CDSCO Record Found)");
                response.setDetails(String.format("The formulation '%s' (Reg: %s, Manufacturer: %s%s) is officially registered in CDSCO approved drug reference records. However, batch '%s' was NOT found in the registered manufacturer lot registry. Formulation approval does not confirm individual batch authenticity.",
                        approvedMed.getName(),
                        approvedMed.getRegistrationNumber() != null ? approvedMed.getRegistrationNumber() : "CDSCO-Approved",
                        approvedMed.getManufacturer(),
                        approvedMed.getApprovalNumber() != null ? ", Approval: " + approvedMed.getApprovalNumber() : "",
                        cleanedBatch));
                response.setWarning("Formulation is officially CDSCO-approved, but batch-level packaging authenticity cannot be confirmed solely from formulation registration.");
                saveRecord(response, user, null, null, null);
                return response;
            }
        }

        // Neither batch nor formulation found
        response.setStatus(VerificationStatus.BATCH_NOT_FOUND);
        response.setAuthentic(false);
        response.setMedicineName(claimedMedicineName != null ? claimedMedicineName : "Unknown Medicine");
        response.setHeadline("Batch Not Found in Reference Database");
        response.setDetails("Batch number '" + cleanedBatch + "' was not found in the official pharmaceutical reference database. Origin and manufacturing validity cannot be established.");
        response.setWarning("Unverified batch and formulation. High risk of unauthorized or unregistered production.");
        saveRecord(response, user, null, null, null);
        return response;
    }

    public VerificationResponse verifyFromImage(byte[] imageBytes, String filename, User user) {
        OcrExtractionDto ocrDto = ocrClientService.extractFromImage(imageBytes, filename);
        VerificationResponse response = verifyBatch(ocrDto.getBatchNumber(), ocrDto.getMedicineName(), user);
        response.setOcrData(ocrDto);
        if (response.getManufacturer() == null && ocrDto.getManufacturer() != null) {
            response.setManufacturer(ocrDto.getManufacturer());
        }

        // Update the saved record with OCR metadata if scanId exists
        if (response.getScanId() != null) {
            scanRecordRepository.findById(response.getScanId()).ifPresent(record -> {
                record.setOcrConfidence(ocrDto.getConfidence());
                record.setOcrEngine(ocrDto.getEngineUsed());
                record.setRawOcrText(ocrDto.getRawText());
                record.setImageFileName(filename);
                if (record.getManufacturer() == null && ocrDto.getManufacturer() != null) {
                    record.setManufacturer(ocrDto.getManufacturer());
                }
                scanRecordRepository.save(record);
            });
        }

        return response;
    }

    public VerificationResponse verifyFromText(String text, User user) {
        OcrExtractionDto ocrDto = ocrClientService.extractFromText(text);
        VerificationResponse response = verifyBatch(ocrDto.getBatchNumber(), ocrDto.getMedicineName(), user);
        response.setOcrData(ocrDto);
        if (response.getManufacturer() == null && ocrDto.getManufacturer() != null) {
            response.setManufacturer(ocrDto.getManufacturer());
        }

        if (response.getScanId() != null) {
            scanRecordRepository.findById(response.getScanId()).ifPresent(record -> {
                record.setOcrConfidence(ocrDto.getConfidence());
                record.setOcrEngine(ocrDto.getEngineUsed());
                record.setRawOcrText(ocrDto.getRawText());
                if (record.getManufacturer() == null && ocrDto.getManufacturer() != null) {
                    record.setManufacturer(ocrDto.getManufacturer());
                }
                scanRecordRepository.save(record);
            });
        }

        return response;
    }

    private void saveRecord(VerificationResponse response, User user, Double conf, String engine, String raw) {
        ScanRecord record = new ScanRecord();
        record.setUser(user);
        record.setMedicineName(response.getMedicineName() != null ? response.getMedicineName() : "Unknown");
        record.setBatchNumber(response.getBatchNumber() != null ? response.getBatchNumber() : "UNKNOWN");
        record.setStatus(response.getStatus());
        record.setAuthentic(response.isAuthentic());
        record.setHeadline(response.getHeadline());
        record.setDetails(response.getDetails());
        record.setWarning(response.getWarning());
        record.setManufacturer(response.getManufacturer());
        record.setExpiryDate(response.getExpiryDate() != null ? response.getExpiryDate().toString() : null);
        record.setMfgDate(response.getManufacturingDate() != null ? response.getManufacturingDate().toString() : null);
        record.setRecallReason(response.getRecallReason());
        record.setOcrConfidence(conf);
        record.setOcrEngine(engine);
        record.setRawOcrText(raw);

        ScanRecord saved = scanRecordRepository.save(record);
        response.setScanId(saved.getId());
    }
}
