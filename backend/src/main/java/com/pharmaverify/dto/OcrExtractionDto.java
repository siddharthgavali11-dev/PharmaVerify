package com.pharmaverify.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;

@JsonIgnoreProperties(ignoreUnknown = true)
public class OcrExtractionDto {
    @JsonProperty("raw_text")
    private String rawText;

    @JsonProperty("batch_number")
    private String batchNumber;

    @JsonProperty("expiry_date")
    private String expiryDate;

    @JsonProperty("mfg_date")
    private String mfgDate;

    @JsonProperty("medicine_name")
    private String medicineName;

    @JsonProperty("manufacturer")
    private String manufacturer;

    @JsonProperty("engine_used")
    private String engineUsed;

    @JsonProperty("review_required")
    private boolean reviewRequired;

    @JsonProperty("mfg_confidence")
    private Double mfgConfidence;

    @JsonProperty("exp_confidence")
    private Double expConfidence;

    @JsonProperty("mfg_status")
    private String mfgStatus;

    @JsonProperty("exp_status")
    private String expStatus;

    @JsonProperty("date_validation_message")
    private String dateValidationMessage;

    private double confidence;
    private List<String> lines;

    public OcrExtractionDto() {}

    public String getRawText() { return rawText; }
    public void setRawText(String rawText) { this.rawText = rawText; }

    public String getBatchNumber() { return batchNumber; }
    public void setBatchNumber(String batchNumber) { this.batchNumber = batchNumber; }

    public String getExpiryDate() { return expiryDate; }
    public void setExpiryDate(String expiryDate) { this.expiryDate = expiryDate; }

    public String getMfgDate() { return mfgDate; }
    public void setMfgDate(String mfgDate) { this.mfgDate = mfgDate; }

    public String getMedicineName() { return medicineName; }
    public void setMedicineName(String medicineName) { this.medicineName = medicineName; }

    public String getManufacturer() { return manufacturer; }
    public void setManufacturer(String manufacturer) { this.manufacturer = manufacturer; }

    public String getEngineUsed() { return engineUsed; }
    public void setEngineUsed(String engineUsed) { this.engineUsed = engineUsed; }

    public boolean isReviewRequired() { return reviewRequired; }
    public void setReviewRequired(boolean reviewRequired) { this.reviewRequired = reviewRequired; }

    public Double getMfgConfidence() { return mfgConfidence; }
    public void setMfgConfidence(Double mfgConfidence) { this.mfgConfidence = mfgConfidence; }

    public Double getExpConfidence() { return expConfidence; }
    public void setExpConfidence(Double expConfidence) { this.expConfidence = expConfidence; }

    public String getMfgStatus() { return mfgStatus; }
    public void setMfgStatus(String mfgStatus) { this.mfgStatus = mfgStatus; }

    public String getExpStatus() { return expStatus; }
    public void setExpStatus(String expStatus) { this.expStatus = expStatus; }

    public String getDateValidationMessage() { return dateValidationMessage; }
    public void setDateValidationMessage(String dateValidationMessage) { this.dateValidationMessage = dateValidationMessage; }

    public double getConfidence() { return confidence; }
    public void setConfidence(double confidence) { this.confidence = confidence; }

    public List<String> getLines() { return lines; }
    public void setLines(List<String> lines) { this.lines = lines; }
}
