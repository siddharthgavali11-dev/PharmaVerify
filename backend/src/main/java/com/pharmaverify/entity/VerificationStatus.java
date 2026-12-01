package com.pharmaverify.entity;

public enum VerificationStatus {
    GENUINE_VALID("Verified authentic and within shelf life"),
    EXPIRED("Authentic batch record found, but the medicine is expired"),
    RECALLED("Batch is registered, but has been officially recalled"),
    RECALLED_NSQ("Batch identified in official CDSCO Not of Standard Quality (NSQ) alert"),
    SPURIOUS_ALERT("Batch identified in official CDSCO Spurious / Counterfeit drug alert"),
    APPROVED_FORMULATION_ONLY("Medicine formulation approved by CDSCO, but specific batch is not documented in lot registry"),
    BATCH_NOT_FOUND("Batch number not found in reference database"),
    MISMATCH_SUSPECT("Batch exists, but medicine details do not match - suspected counterfeit/tampered"),
    UNKNOWN_UNREGISTERED("Batch number not found in authorized database - unverified origin");

    private final String description;

    VerificationStatus(String description) {
        this.description = description;
    }

    public String getDescription() {
        return description;
    }
}
