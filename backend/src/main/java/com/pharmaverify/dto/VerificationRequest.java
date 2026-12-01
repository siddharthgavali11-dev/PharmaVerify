package com.pharmaverify.dto;

public class VerificationRequest {
    private String batchNumber;
    private String medicineName;
    private String scannedText;

    public VerificationRequest() {}

    public VerificationRequest(String batchNumber, String medicineName) {
        this.batchNumber = batchNumber;
        this.medicineName = medicineName;
    }

    public String getBatchNumber() { return batchNumber; }
    public void setBatchNumber(String batchNumber) { this.batchNumber = batchNumber; }

    public String getMedicineName() { return medicineName; }
    public void setMedicineName(String medicineName) { this.medicineName = medicineName; }

    public String getScannedText() { return scannedText; }
    public void setScannedText(String scannedText) { this.scannedText = scannedText; }
}
