package com.pharmaverify.dto;

import java.util.ArrayList;
import java.util.List;

public class ImportSummaryDto {
    private String datasetType;
    private int totalProcessed;
    private int insertedCount;
    private int updatedCount;
    private int skippedCount;
    private List<String> errors = new ArrayList<>();
    private String message;

    public ImportSummaryDto() {}

    public ImportSummaryDto(String datasetType) {
        this.datasetType = datasetType;
    }

    public String getDatasetType() { return datasetType; }
    public void setDatasetType(String datasetType) { this.datasetType = datasetType; }

    public int getTotalProcessed() { return totalProcessed; }
    public void setTotalProcessed(int totalProcessed) { this.totalProcessed = totalProcessed; }

    public int getInsertedCount() { return insertedCount; }
    public void setInsertedCount(int insertedCount) { this.insertedCount = insertedCount; }

    public int getUpdatedCount() { return updatedCount; }
    public void setUpdatedCount(int updatedCount) { this.updatedCount = updatedCount; }

    public int getSkippedCount() { return skippedCount; }
    public void setSkippedCount(int skippedCount) { this.skippedCount = skippedCount; }

    public List<String> getErrors() { return errors; }
    public void setErrors(List<String> errors) { this.errors = errors; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
}
