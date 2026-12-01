package com.pharmaverify;

import com.pharmaverify.dto.VerificationResponse;
import com.pharmaverify.entity.VerificationStatus;
import com.pharmaverify.repository.MedicineBatchRepository;
import com.pharmaverify.repository.MedicineRepository;
import com.pharmaverify.service.VerificationService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("dev")
public class VerificationServiceTest {

    @Autowired
    private VerificationService verificationService;

    @Autowired
    private MedicineRepository medicineRepository;

    @Autowired
    private MedicineBatchRepository batchRepository;

    @Test
    void testGenuineValidMedicine() {
        VerificationResponse response = verificationService.verifyBatch("PARA2026", "Paracetamol", null);
        assertEquals(VerificationStatus.GENUINE_VALID, response.getStatus());
        assertTrue(response.isAuthentic());
        assertNotNull(response.getDisclaimer());
    }

    @Test
    void testExpiredMedicine() {
        VerificationResponse response = verificationService.verifyBatch("AMX1099", "Amoxicillin", null);
        assertEquals(VerificationStatus.EXPIRED, response.getStatus());
        assertFalse(response.isAuthentic());
        assertTrue(response.getWarning().contains("EXPIRED"));
    }

    @Test
    void testRecalledMedicine() {
        VerificationResponse response = verificationService.verifyBatch("VAL7782", "Valsartan", null);
        assertEquals(VerificationStatus.RECALLED_NSQ, response.getStatus());
        assertFalse(response.isAuthentic());
        assertNotNull(response.getRecallReason());
        assertTrue(response.getWarning().contains("SAFETY ALERT"));
    }

    @Test
    void testMismatchSuspectCounterfeit() {
        // PARA2026 is registered for Paracetamol, but claimed as Cough Syrup
        VerificationResponse response = verificationService.verifyBatch("PARA2026", "Cough Syrup", null);
        assertEquals(VerificationStatus.MISMATCH_SUSPECT, response.getStatus());
        assertFalse(response.isAuthentic());
        assertTrue(response.getHeadline().contains("Mismatch"));
    }

    @Test
    void testUnknownBatch() {
        VerificationResponse response = verificationService.verifyBatch("UNKNOWN_BATCH_999", "RandomMed", null);
        assertEquals(VerificationStatus.BATCH_NOT_FOUND, response.getStatus());
        assertFalse(response.isAuthentic());
    }
}
