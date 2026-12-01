package com.pharmaverify.config;

import com.pharmaverify.entity.*;
import com.pharmaverify.repository.*;
import com.pharmaverify.service.MedicineImportService;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Component
@Profile("dev")
public class DataInitializer implements CommandLineRunner {

    private final MedicineRepository medicineRepository;
    private final MedicineBatchRepository batchRepository;
    private final UserRepository userRepository;
    private final ScanRecordRepository scanRecordRepository;
    private final SuspiciousReportRepository reportRepository;
    private final PasswordEncoder passwordEncoder;
    private final MedicineImportService medicineImportService;

    public DataInitializer(MedicineRepository medicineRepository,
                           MedicineBatchRepository batchRepository,
                           UserRepository userRepository,
                           ScanRecordRepository scanRecordRepository,
                           SuspiciousReportRepository reportRepository,
                           PasswordEncoder passwordEncoder,
                           MedicineImportService medicineImportService) {
        this.medicineRepository = medicineRepository;
        this.batchRepository = batchRepository;
        this.userRepository = userRepository;
        this.scanRecordRepository = scanRecordRepository;
        this.reportRepository = reportRepository;
        this.passwordEncoder = passwordEncoder;
        this.medicineImportService = medicineImportService;
    }

    @Override
    @Transactional
    public void run(String... args) {
        // 1. Seed Users (if not present)
        User admin = userRepository.findByEmail("admin@pharmaverify.com").orElseGet(() -> {
            User u = new User(
                    "Dr. Regulatory Officer",
                    "admin@pharmaverify.com",
                    passwordEncoder.encode("Admin@123"),
                    Role.ROLE_ADMIN
            );
            return userRepository.save(u);
        });

        User demoUser = userRepository.findByEmail("user@pharmaverify.com").orElseGet(() -> {
            User u = new User(
                    "Sarah Jenkins",
                    "user@pharmaverify.com",
                    passwordEncoder.encode("User@123"),
                    Role.ROLE_USER
            );
            return userRepository.save(u);
        });

        // 2. Seed Baseline Demo Medicines (if database is empty)
        if (medicineRepository.count() == 0) {
            String demoSource = "DEMO - Reference Dataset";

            // Paracetamol 500mg
            Medicine paracetamol = new Medicine(
                    "Paracetamol 500mg",
                    "Acetaminophen",
                    "Apex Pharmaceuticals",
                    "Tablet",
                    "500mg",
                    "REG-IN-2021-9981"
            );
            paracetamol.setDataSource(demoSource);
            paracetamol.setSourceReference("Demonstration Reference Baseline");
            medicineRepository.save(paracetamol);

            MedicineBatch b1 = new MedicineBatch(
                    "PARA2026",
                    paracetamol,
                    LocalDate.of(2024, 1, 10),
                    LocalDate.of(2028, 12, 31),
                    false,
                    null
            );
            b1.setDataSource(demoSource);
            b1.setSourceReference("Demonstration Reference Baseline");
            batchRepository.save(b1);

            // Amoxicillin 250mg
            Medicine amoxicillin = new Medicine(
                    "Amoxicillin 250mg",
                    "Amoxicillin Trihydrate",
                    "HealthCorp Laboratories",
                    "Capsule",
                    "250mg",
                    "REG-IN-2019-4412"
            );
            amoxicillin.setDataSource(demoSource);
            amoxicillin.setSourceReference("Demonstration Reference Baseline");
            medicineRepository.save(amoxicillin);

            MedicineBatch b2 = new MedicineBatch(
                    "AMX1099",
                    amoxicillin,
                    LocalDate.of(2022, 5, 1),
                    LocalDate.of(2024, 5, 15),
                    false,
                    null
            );
            b2.setDataSource(demoSource);
            b2.setSourceReference("Demonstration Reference Baseline");
            batchRepository.save(b2);

            // Valsartan 80mg
            Medicine valsartan = new Medicine(
                    "Valsartan 80mg",
                    "Valsartan",
                    "GlobalMed Healthcare",
                    "Tablet",
                    "80mg",
                    "REG-IN-2020-7731"
            );
            valsartan.setDataSource(demoSource);
            valsartan.setSourceReference("Demonstration Reference Baseline");
            medicineRepository.save(valsartan);

            MedicineBatch b3 = new MedicineBatch(
                    "VAL7782",
                    valsartan,
                    LocalDate.of(2023, 2, 1),
                    LocalDate.of(2027, 1, 1),
                    true,
                    "Trace N-nitrosodimethylamine (NDMA) impurity exceeded allowable safety threshold"
            );
            b3.setDataSource(demoSource);
            b3.setAlertType("NSQ");
            b3.setSourceReference("Demonstration Reference Baseline");
            batchRepository.save(b3);

            // Metformin 500mg
            Medicine metformin = new Medicine(
                    "Metformin 500mg",
                    "Metformin Hydrochloride",
                    "BioCare Pharmaceuticals",
                    "Tablet",
                    "500mg",
                    "REG-IN-2022-1088"
            );
            metformin.setDataSource(demoSource);
            metformin.setSourceReference("Demonstration Reference Baseline");
            medicineRepository.save(metformin);

            MedicineBatch b4 = new MedicineBatch(
                    "MET5512",
                    metformin,
                    LocalDate.of(2023, 8, 1),
                    LocalDate.of(2027, 8, 1),
                    false,
                    null
            );
            b4.setDataSource(demoSource);
            b4.setSourceReference("Demonstration Reference Baseline");
            batchRepository.save(b4);

            // Ibuprofen 400mg
            Medicine ibuprofen = new Medicine(
                    "Ibuprofen 400mg",
                    "Ibuprofen",
                    "BioCare Pharmaceuticals",
                    "Softgel",
                    "400mg",
                    "REG-IN-2021-3349"
            );
            ibuprofen.setDataSource(demoSource);
            ibuprofen.setSourceReference("Demonstration Reference Baseline");
            medicineRepository.save(ibuprofen);

            MedicineBatch b5 = new MedicineBatch(
                    "IBU8840",
                    ibuprofen,
                    LocalDate.of(2023, 11, 15),
                    LocalDate.of(2026, 11, 20),
                    false,
                    null
            );
            b5.setDataSource(demoSource);
            b5.setSourceReference("Demonstration Reference Baseline");
            batchRepository.save(b5);
        }

        // 3. Seed Demo User Scan History (if user has 0 scans)
        if (scanRecordRepository.countByUser(demoUser) == 0) {
            ScanRecord s1 = new ScanRecord();
            s1.setUser(demoUser);
            s1.setMedicineName("Paracetamol 500mg");
            s1.setBatchNumber("PARA2026");
            s1.setStatus(VerificationStatus.GENUINE_VALID);
            s1.setAuthentic(true);
            s1.setHeadline("Verified Authentic & Active");
            s1.setDetails("Batch 'PARA2026' for 'Paracetamol 500mg' (Apex Pharmaceuticals) matches authorized manufacturer records and is valid until 2028-12-31.");
            s1.setManufacturer("Apex Pharmaceuticals");
            s1.setExpiryDate("2028-12-31");
            s1.setMfgDate("2024-01-10");
            s1.setOcrConfidence(0.95);
            s1.setOcrEngine("rapidocr_onnxruntime");
            s1.setScannedAt(LocalDateTime.now().minusHours(3));
            scanRecordRepository.save(s1);

            ScanRecord s2 = new ScanRecord();
            s2.setUser(demoUser);
            s2.setMedicineName("Amoxicillin 250mg");
            s2.setBatchNumber("AMX1099");
            s2.setStatus(VerificationStatus.EXPIRED);
            s2.setAuthentic(false);
            s2.setHeadline("Medicine Expired");
            s2.setDetails("Batch 'AMX1099' for 'Amoxicillin 250mg' expired on 2024-05-15. The medication has exceeded its authorized shelf life.");
            s2.setWarning("EXPIRED: Chemical potency degraded or hazardous. Do not consume.");
            s2.setManufacturer("HealthCorp Laboratories");
            s2.setExpiryDate("2024-05-15");
            s2.setMfgDate("2022-05-01");
            s2.setOcrConfidence(0.88);
            s2.setOcrEngine("pytesseract");
            s2.setScannedAt(LocalDateTime.now().minusDays(1));
            scanRecordRepository.save(s2);

            ScanRecord s3 = new ScanRecord();
            s3.setUser(demoUser);
            s3.setMedicineName("Valsartan 80mg");
            s3.setBatchNumber("VAL7782");
            s3.setStatus(VerificationStatus.RECALLED_NSQ);
            s3.setAuthentic(false);
            s3.setHeadline("Official Recall Notice");
            s3.setDetails("This batch was produced by 'GlobalMed Healthcare' but has been officially RECALLED from circulation.");
            s3.setWarning("RECALL NOTICE: Trace N-nitrosodimethylamine (NDMA) impurity exceeded allowable safety threshold");
            s3.setManufacturer("GlobalMed Healthcare");
            s3.setExpiryDate("2027-01-01");
            s3.setMfgDate("2023-02-01");
            s3.setRecallReason("Trace N-nitrosodimethylamine (NDMA) impurity exceeded allowable safety threshold");
            s3.setScannedAt(LocalDateTime.now().minusDays(2));
            scanRecordRepository.save(s3);
        }

        // 4. Seed Demo Suspicious Reports for Admin Review (if empty)
        if (reportRepository.count() == 0) {
            SuspiciousReport r1 = new SuspiciousReport();
            r1.setUser(demoUser);
            r1.setMedicineName("CoughRelief Expectorant");
            r1.setBatchNumber("PARA2026");
            r1.setPurchaseLocation("Metro Chemist, Downtown Branch");
            r1.setIssueDescription("Packaging box showed CoughRelief, but blister foil stamped PARA2026 (Paracetamol). Blister packaging looked glued or resealed.");
            r1.setReportedAt(LocalDateTime.now().minusDays(1));
            r1.setStatus("INVESTIGATING");
            r1.setAdminNotes("Inspector assigned. Sample requested from pharmacy branch.");
            reportRepository.save(r1);

            SuspiciousReport r2 = new SuspiciousReport();
            r2.setUser(demoUser);
            r2.setMedicineName("Generic Anti-Viral 200mg");
            r2.setBatchNumber("FAKE9999");
            r2.setPurchaseLocation("Unverified Online Pharmacy (rx-discount-direct)");
            r2.setIssueDescription("Batch number FAKE9999 not recognized in national registry. Hologram was printed on paper rather than embossed foil.");
            r2.setReportedAt(LocalDateTime.now().minusHours(5));
            r2.setStatus("PENDING_REVIEW");
            reportRepository.save(r2);
        }

        // 5. Seed / Sync Official CDSCO Datasets (Idempotent: merges new records without overwriting existing)
        medicineImportService.seedOfficialCdscoDataIfEmpty();
    }
}
