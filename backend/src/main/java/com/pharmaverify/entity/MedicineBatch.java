package com.pharmaverify.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import com.fasterxml.jackson.annotation.JsonBackReference;

@Entity
@Table(name = "medicine_batches", uniqueConstraints = {
    @UniqueConstraint(name = "uq_medicine_batches_med_batch", columnNames = {"medicine_id", "batch_number"})
})
public class MedicineBatch {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "batch_number", nullable = false)
    private String batchNumber;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "medicine_id", nullable = false)
    @JsonBackReference
    private Medicine medicine;

    @Column(name = "manufacturing_date", nullable = false)
    private LocalDate manufacturingDate;

    @Column(name = "expiry_date", nullable = false)
    private LocalDate expiryDate;

    @Column(name = "is_recalled", nullable = false)
    private boolean isRecalled = false;

    @Column(name = "recall_reason")
    private String recallReason;

    @Column(name = "is_authentic_batch", nullable = false)
    private boolean isAuthenticBatch = true;

    @Column(name = "alert_type", length = 50)
    private String alertType = "STANDARD"; // STANDARD, NSQ, SPURIOUS

    @Column(name = "source_reference", length = 500)
    private String sourceReference;

    @Column(name = "reporting_lab")
    private String reportingLab;

    @Column(name = "recall_date")
    private LocalDate recallDate;

    @Column(name = "data_source")
    private String dataSource = "Official Drug Authority Registry (Demonstration Dataset)";

    @Column(name = "last_updated")
    private LocalDateTime lastUpdated = LocalDateTime.now();

    public MedicineBatch() {}

    public MedicineBatch(String batchNumber, Medicine medicine, LocalDate manufacturingDate, LocalDate expiryDate, boolean isRecalled, String recallReason) {
        this.batchNumber = batchNumber;
        this.medicine = medicine;
        this.manufacturingDate = manufacturingDate;
        this.expiryDate = expiryDate;
        this.isRecalled = isRecalled;
        this.recallReason = recallReason;
        this.isAuthenticBatch = true;
        this.alertType = isRecalled ? "NSQ" : "STANDARD";
        this.dataSource = "Official Drug Authority Registry (Demonstration Dataset)";
        this.lastUpdated = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getBatchNumber() { return batchNumber; }
    public void setBatchNumber(String batchNumber) { this.batchNumber = batchNumber; }

    public Medicine getMedicine() { return medicine; }
    public void setMedicine(Medicine medicine) { this.medicine = medicine; }

    public LocalDate getManufacturingDate() { return manufacturingDate; }
    public void setManufacturingDate(LocalDate manufacturingDate) { this.manufacturingDate = manufacturingDate; }

    public LocalDate getExpiryDate() { return expiryDate; }
    public void setExpiryDate(LocalDate expiryDate) { this.expiryDate = expiryDate; }

    public boolean isRecalled() { return isRecalled; }
    public void setRecalled(boolean recalled) { isRecalled = recalled; }

    public String getRecallReason() { return recallReason; }
    public void setRecallReason(String recallReason) { this.recallReason = recallReason; }

    public boolean isAuthenticBatch() { return isAuthenticBatch; }
    public void setAuthenticBatch(boolean authenticBatch) { isAuthenticBatch = authenticBatch; }

    public String getAlertType() { return alertType; }
    public void setAlertType(String alertType) { this.alertType = alertType; }

    public String getSourceReference() { return sourceReference; }
    public void setSourceReference(String sourceReference) { this.sourceReference = sourceReference; }

    public String getReportingLab() { return reportingLab; }
    public void setReportingLab(String reportingLab) { this.reportingLab = reportingLab; }

    public LocalDate getRecallDate() { return recallDate; }
    public void setRecallDate(LocalDate recallDate) { this.recallDate = recallDate; }

    public String getDataSource() { return dataSource; }
    public void setDataSource(String dataSource) { this.dataSource = dataSource; }

    public LocalDateTime getLastUpdated() { return lastUpdated; }
    public void setLastUpdated(LocalDateTime lastUpdated) { this.lastUpdated = lastUpdated; }
}
