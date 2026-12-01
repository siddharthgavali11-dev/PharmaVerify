package com.pharmaverify.dto;

import com.pharmaverify.entity.VerificationStatus;
import java.time.LocalDate;
import java.time.LocalDateTime;

public class VerificationResponse {
    private Long scanId;
    private VerificationStatus status;
    private boolean authentic;
    private String headline;
    private String details;
    private String warning;
    private String disclaimer = "OCR & database matching verifies official regulatory registration. It does not replace physical inspection of anti-counterfeiting security features (such as tamper-evident seals and manufacturer holograms).";

    private String medicineName;
    private String genericName;
    private String manufacturer;
    private String batchNumber;
    private LocalDate manufacturingDate;
    private LocalDate expiryDate;
    private String recallReason;
    private LocalDateTime scannedAt = LocalDateTime.now();

    private OcrExtractionDto ocrData;

    public VerificationResponse() {}

    public Long getScanId() { return scanId; }
    public void setScanId(Long scanId) { this.scanId = scanId; }

    public VerificationStatus getStatus() { return status; }
    public void setStatus(VerificationStatus status) { this.status = status; }

    public boolean isAuthentic() { return authentic; }
    public void setAuthentic(boolean authentic) { this.authentic = authentic; }

    public String getHeadline() { return headline; }
    public void setHeadline(String headline) { this.headline = headline; }

    public String getDetails() { return details; }
    public void setDetails(String details) { this.details = details; }

    public String getWarning() { return warning; }
    public void setWarning(String warning) { this.warning = warning; }

    public String getDisclaimer() { return disclaimer; }
    public void setDisclaimer(String disclaimer) { this.disclaimer = disclaimer; }

    public String getMedicineName() { return medicineName; }
    public void setMedicineName(String medicineName) { this.medicineName = medicineName; }

    public String getGenericName() { return genericName; }
    public void setGenericName(String genericName) { this.genericName = genericName; }

    public String getManufacturer() { return manufacturer; }
    public void setManufacturer(String manufacturer) { this.manufacturer = manufacturer; }

    public String getBatchNumber() { return batchNumber; }
    public void setBatchNumber(String batchNumber) { this.batchNumber = batchNumber; }

    public LocalDate getManufacturingDate() { return manufacturingDate; }
    public void setManufacturingDate(LocalDate manufacturingDate) { this.manufacturingDate = manufacturingDate; }

    public LocalDate getExpiryDate() { return expiryDate; }
    public void setExpiryDate(LocalDate expiryDate) { this.expiryDate = expiryDate; }

    public String getRecallReason() { return recallReason; }
    public void setRecallReason(String recallReason) { this.recallReason = recallReason; }

    public LocalDateTime getScannedAt() { return scannedAt; }
    public void setScannedAt(LocalDateTime scannedAt) { this.scannedAt = scannedAt; }

    public OcrExtractionDto getOcrData() { return ocrData; }
    public void setOcrData(OcrExtractionDto ocrData) { this.ocrData = ocrData; }
}
