package com.pharmaverify.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import com.fasterxml.jackson.annotation.JsonManagedReference;

@Entity
@Table(name = "medicines")
public class Medicine {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(name = "generic_name")
    private String genericName;

    @Column(nullable = false)
    private String manufacturer;

    @Column(name = "dosage_form")
    private String dosageForm;

    private String strength;

    @Column(name = "registration_number", unique = true)
    private String registrationNumber;

    @Column(name = "composition", length = 1000)
    private String composition;

    @Column(name = "approval_date")
    private LocalDate approvalDate;

    @Column(name = "approval_number")
    private String approvalNumber;

    @Column(name = "category")
    private String category;

    @Column(name = "source_reference", length = 500)
    private String sourceReference;

    @Column(name = "data_source")
    private String dataSource = "Official Drug Authority Registry (Demonstration Dataset)";

    @Column(name = "last_updated")
    private LocalDateTime lastUpdated = LocalDateTime.now();

    @OneToMany(mappedBy = "medicine", cascade = CascadeType.ALL, orphanRemoval = true)
    @JsonManagedReference
    private List<MedicineBatch> batches = new ArrayList<>();

    public Medicine() {}

    public Medicine(String name, String genericName, String manufacturer, String dosageForm, String strength, String registrationNumber) {
        this.name = name;
        this.genericName = genericName;
        this.manufacturer = manufacturer;
        this.dosageForm = dosageForm;
        this.strength = strength;
        this.registrationNumber = registrationNumber;
        this.dataSource = "Official Drug Authority Registry (Demonstration Dataset)";
        this.lastUpdated = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getGenericName() { return genericName; }
    public void setGenericName(String genericName) { this.genericName = genericName; }

    public String getManufacturer() { return manufacturer; }
    public void setManufacturer(String manufacturer) { this.manufacturer = manufacturer; }

    public String getDosageForm() { return dosageForm; }
    public void setDosageForm(String dosageForm) { this.dosageForm = dosageForm; }

    public String getStrength() { return strength; }
    public void setStrength(String strength) { this.strength = strength; }

    public String getRegistrationNumber() { return registrationNumber; }
    public void setRegistrationNumber(String registrationNumber) { this.registrationNumber = registrationNumber; }

    public String getComposition() { return composition; }
    public void setComposition(String composition) { this.composition = composition; }

    public LocalDate getApprovalDate() { return approvalDate; }
    public void setApprovalDate(LocalDate approvalDate) { this.approvalDate = approvalDate; }

    public String getApprovalNumber() { return approvalNumber; }
    public void setApprovalNumber(String approvalNumber) { this.approvalNumber = approvalNumber; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public String getSourceReference() { return sourceReference; }
    public void setSourceReference(String sourceReference) { this.sourceReference = sourceReference; }

    public String getDataSource() { return dataSource; }
    public void setDataSource(String dataSource) { this.dataSource = dataSource; }

    public LocalDateTime getLastUpdated() { return lastUpdated; }
    public void setLastUpdated(LocalDateTime lastUpdated) { this.lastUpdated = lastUpdated; }

    public List<MedicineBatch> getBatches() { return batches; }
    public void setBatches(List<MedicineBatch> batches) { this.batches = batches; }
}
