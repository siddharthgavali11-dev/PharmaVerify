package com.pharmaverify;

import com.pharmaverify.dto.ImportSummaryDto;
import com.pharmaverify.entity.Medicine;
import com.pharmaverify.entity.MedicineBatch;
import com.pharmaverify.repository.MedicineBatchRepository;
import com.pharmaverify.repository.MedicineRepository;
import com.pharmaverify.service.MedicineImportService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class MedicineImportServiceTest {

    private static final String HEADER = "medicine,manufacturer,batch_number,manufacturing_date,expiry_date,status\n";
    private static final String KAGGLE_SOURCE = "Kaggle - Indian Medicine Verification 1200 v2";

    private MedicineRepository medicineRepository;
    private MedicineBatchRepository batchRepository;
    private MedicineImportService service;
    private final Map<String, Medicine> medicines = new HashMap<>();
    private final Map<String, MedicineBatch> batches = new HashMap<>();
    private final AtomicLong medicineIds = new AtomicLong();
    private final AtomicLong batchIds = new AtomicLong();

    @BeforeEach
    void setUp() {
        medicineRepository = mock(MedicineRepository.class);
        batchRepository = mock(MedicineBatchRepository.class);
        service = new MedicineImportService(medicineRepository, batchRepository);

        when(medicineRepository.findByNameIgnoreCaseAndManufacturerIgnoreCase(anyString(), anyString()))
                .thenAnswer(invocation -> medicines.values().stream()
                        .filter(medicine -> medicine.getName().equalsIgnoreCase(invocation.getArgument(0)))
                        .filter(medicine -> medicine.getManufacturer().equalsIgnoreCase(invocation.getArgument(1)))
                        .findFirst());
        when(medicineRepository.save(any(Medicine.class))).thenAnswer(invocation -> {
            Medicine medicine = invocation.getArgument(0);
            if (medicine.getId() == null) medicine.setId(medicineIds.incrementAndGet());
            medicines.put(medicineKey(medicine.getName(), medicine.getManufacturer()), medicine);
            return medicine;
        });
        when(batchRepository.findByMedicineIdAndBatchNumberIgnoreCase(anyLong(), anyString()))
                .thenAnswer(invocation -> Optional.ofNullable(batches.get(batchKey(
                        invocation.getArgument(0), invocation.getArgument(1)
                ))));
        when(batchRepository.save(any(MedicineBatch.class))).thenAnswer(invocation -> {
            MedicineBatch batch = invocation.getArgument(0);
            if (batch.getId() == null) batch.setId(batchIds.incrementAndGet());
            batches.put(batchKey(batch.getMedicine().getId(), batch.getBatchNumber()), batch);
            return batch;
        });
    }

    @Test
    void importsKaggleRowsAndMapsStatuses() {
        String csv = HEADER
                + "Cystone,Himalaya Wellness Company,M13278,2024-07-17,2026-07-16,Expired\n"
                + "Zocon 150,Cipla Ltd,P90173,2024-01-01,2030-08-30,Recalled / Flagged\n"
                + "Dolo 650,Micro Labs Ltd,K65392,2024-11-27,2027-11-26,Reference Match / Active\n";

        ImportSummaryDto summary = service.importKaggleCsv(input(csv));

        assertEquals("KAGGLE", summary.getDatasetType());
        assertEquals(3, summary.getTotalProcessed());
        assertEquals(3, summary.getInsertedCount());
        assertEquals(0, summary.getUpdatedCount());
        assertEquals(0, summary.getSkippedCount());
        assertTrue(summary.getErrors().isEmpty());
        assertEquals(3, medicines.size());
        assertEquals(3, batches.size());
        assertTrue(medicines.values().stream().allMatch(medicine -> KAGGLE_SOURCE.equals(medicine.getDataSource())));
        assertEquals("Not specified", medicines.values().iterator().next().getDosageForm());

        MedicineBatch expired = batches.get(batchKey(1L, "M13278"));
        assertNotNull(expired);
        assertEquals(LocalDate.of(2024, 7, 17), expired.getManufacturingDate());
        assertEquals(LocalDate.of(2026, 7, 16), expired.getExpiryDate());
        assertFalse(expired.isRecalled());
        assertEquals("STANDARD", expired.getAlertType());

        MedicineBatch recalled = batches.get(batchKey(2L, "P90173"));
        assertNotNull(recalled);
        assertTrue(recalled.isRecalled());
        assertEquals("NSQ", recalled.getAlertType());
        assertEquals("Kaggle dataset status: Recalled / Flagged", recalled.getRecallReason());
    }

    @Test
    void reusesExistingMedicineWithoutUpdatingIt() {
        Medicine existing = new Medicine();
        existing.setId(10L);
        existing.setName("O2");
        existing.setManufacturer("Medley Pharmaceuticals Ltd");
        existing.setDosageForm("Tablet");
        existing.setDataSource("Existing Registry");
        existing.setSourceReference("Original source");
        existing.setLastUpdated(LocalDateTime.of(2020, 1, 1, 0, 0));
        medicines.put(medicineKey(existing.getName(), existing.getManufacturer()), existing);

        ImportSummaryDto summary = service.importKaggleCsv(input(HEADER
                + "O2,Medley Pharmaceuticals Ltd,NEW-O2-1,2024-01-01,2028-01-01,Reference Match / Active\n"));

        assertEquals(1, summary.getInsertedCount());
        assertEquals(0, summary.getSkippedCount());
        verify(medicineRepository, never()).save(any(Medicine.class));
        assertEquals("Existing Registry", existing.getDataSource());
        assertEquals("Original source", existing.getSourceReference());
        assertEquals(LocalDateTime.of(2020, 1, 1, 0, 0), existing.getLastUpdated());
        assertSame(existing, batches.get(batchKey(10L, "NEW-O2-1")).getMedicine());
    }

    @Test
    void skipsExistingBatchWithoutUpdatingIt() {
        Medicine existingMedicine = new Medicine();
        existingMedicine.setId(20L);
        existingMedicine.setName("O2");
        existingMedicine.setManufacturer("Medley Pharmaceuticals Ltd");
        medicines.put(medicineKey(existingMedicine.getName(), existingMedicine.getManufacturer()), existingMedicine);

        MedicineBatch existingBatch = new MedicineBatch();
        existingBatch.setId(30L);
        existingBatch.setMedicine(existingMedicine);
        existingBatch.setBatchNumber("E41488");
        existingBatch.setManufacturingDate(LocalDate.of(2020, 1, 1));
        existingBatch.setExpiryDate(LocalDate.of(2022, 1, 1));
        existingBatch.setRecalled(false);
        existingBatch.setAlertType("STANDARD");
        existingBatch.setDataSource("Existing Registry");
        existingBatch.setLastUpdated(LocalDateTime.of(2020, 1, 1, 0, 0));
        batches.put(batchKey(20L, "E41488"), existingBatch);

        ImportSummaryDto summary = service.importKaggleCsv(input(HEADER
                + "O2,Medley Pharmaceuticals Ltd,E41488,2024-10-01,2028-09-30,Recalled / Flagged\n"));

        assertEquals(0, summary.getInsertedCount());
        assertEquals(1, summary.getSkippedCount());
        verify(batchRepository, never()).save(any(MedicineBatch.class));
        assertEquals(LocalDate.of(2020, 1, 1), existingBatch.getManufacturingDate());
        assertEquals(LocalDate.of(2022, 1, 1), existingBatch.getExpiryDate());
        assertFalse(existingBatch.isRecalled());
        assertEquals("STANDARD", existingBatch.getAlertType());
        assertEquals("Existing Registry", existingBatch.getDataSource());
        assertEquals(LocalDateTime.of(2020, 1, 1, 0, 0), existingBatch.getLastUpdated());
    }

    @Test
    void skipsInvalidRowsWithoutSavingRecords() {
        String csv = HEADER
                + "Bad Date,Example Pharma,BAD1,not-a-date,2028-01-01,Reference Match / Active\n"
                + "Bad Status,Example Pharma,BAD2,2024-01-01,2028-01-01,Unknown\n"
                + "Bad Range,Example Pharma,BAD3,2029-01-01,2028-01-01,Reference Match / Active\n"
                + "Missing Manufacturer,,BAD4,2024-01-01,2028-01-01,Reference Match / Active\n";

        ImportSummaryDto summary = service.importKaggleCsv(input(csv));

        assertEquals(4, summary.getTotalProcessed());
        assertEquals(4, summary.getSkippedCount());
        assertEquals(4, summary.getErrors().size());
        verify(medicineRepository, never()).save(any(Medicine.class));
        verify(batchRepository, never()).save(any(MedicineBatch.class));
    }

    @Test
    void repeatedImportIsIdempotent() {
        ByteArrayInputStream csv = input(HEADER
                + "Cystone,Himalaya Wellness Company,M13278,2024-07-17,2026-07-16,Expired\n");

        ImportSummaryDto first = service.importKaggleCsv(csv);
        ImportSummaryDto second = service.importKaggleCsv(input(HEADER
                + "Cystone,Himalaya Wellness Company,M13278,2024-07-17,2026-07-16,Expired\n"));

        assertEquals(1, first.getInsertedCount());
        assertEquals(0, second.getInsertedCount());
        assertEquals(1, second.getSkippedCount());
        verify(medicineRepository, times(1)).save(any(Medicine.class));
        verify(batchRepository, times(1)).save(any(MedicineBatch.class));
    }

    @Test
    void rejectsInvalidHeaderWithoutSavingRecords() {
        ImportSummaryDto summary = service.importKaggleCsv(input("name,batch_number\nExample,ABC123\n"));

        assertEquals("Invalid Kaggle CSV header", summary.getMessage());
        assertEquals(1, summary.getErrors().size());
        verify(medicineRepository, never()).save(any(Medicine.class));
        verify(batchRepository, never()).save(any(MedicineBatch.class));
    }

    private ByteArrayInputStream input(String csv) {
        return new ByteArrayInputStream(csv.getBytes(StandardCharsets.UTF_8));
    }

    private String medicineKey(String name, String manufacturer) {
        return name.toLowerCase(Locale.ROOT) + "\u0000" + manufacturer.toLowerCase(Locale.ROOT);
    }

    private String batchKey(Long medicineId, String batchNumber) {
        return medicineId + "\u0000" + batchNumber.toUpperCase(Locale.ROOT);
    }
}
