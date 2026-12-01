import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { PharmaService, DashboardStats, ScanRecord, VerificationResponse, OcrExtractionDto } from '../../services/pharma.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly pharma = inject(PharmaService);

  // Stats & History
  stats = signal<DashboardStats | null>(null);
  history = signal<ScanRecord[]>([]);
  loadingStats = signal(true);

  // Tabs: 'manual' | 'samples' | 'history'
  activeTab = signal<'manual' | 'samples' | 'history'>('manual');

  // OCR state
  selectedFile = signal<File | null>(null);
  previewUrl = signal<string | null>(null);
  ocrExtracted = signal<boolean>(false);
  ocrLoading = signal<boolean>(false);

  // Editable fields before verification
  editableName = signal('');
  editableManufacturer = signal('');
  editableBatch = signal('');
  editableExpiry = signal('');
  editableMfg = signal('');
  ocrRawText = signal('');
  ocrConfidence = signal(0);
  ocrEngine = signal('');

  // Date detection & confidence details
  mfgConfidence = signal<number | null>(null);
  expConfidence = signal<number | null>(null);
  mfgStatus = signal<string>('');
  expStatus = signal<string>('');
  dateValidationMsg = signal<string | null>(null);
  reviewRequired = signal<boolean>(false);

  // Manual search fields
  manualBatch = signal('PARA2026');
  manualMedicine = signal('Paracetamol 500mg');

  // Verification state
  verifying = signal(false);
  verificationResult = signal<VerificationResponse | null>(null);
  errorMessage = signal<string | null>(null);

  // Report Modal
  showReportModal = signal(false);
  reportBatch = signal('');
  reportMedicine = signal('');
  reportLocation = signal('');
  reportDescription = signal('');
  reportSuccessMessage = signal<string | null>(null);
  submittingReport = signal(false);

  // Detail Modal for Scan Record
  selectedScanDetail = signal<ScanRecord | null>(null);

  ngOnInit() {
    this.loadUserData();
  }

  loadUserData() {
    this.loadingStats.set(true);
    this.pharma.getUserDashboardStats().subscribe({
      next: (data) => {
        this.stats.set(data);
        this.history.set(data.recentScans || []);
        this.loadingStats.set(false);
      },
      error: () => this.loadingStats.set(false)
    });

    this.pharma.getUserScanHistory().subscribe({
      next: (records) => this.history.set(records),
      error: () => {}
    });
  }

  setTab(tab: 'manual' | 'samples' | 'history') {
    this.activeTab.set(tab);
    this.errorMessage.set(null);
  }

  // FILE SELECTION & PREVIEW
  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      this.selectedFile.set(file);

      const reader = new FileReader();
      reader.onload = () => this.previewUrl.set(reader.result as string);
      reader.readAsDataURL(file);

      // Reset extracted state
      this.ocrExtracted.set(false);
      this.verificationResult.set(null);
      this.editableName.set('');
      this.editableManufacturer.set('');
      this.editableBatch.set('');
      this.editableExpiry.set('');
      this.editableMfg.set('');
      this.mfgConfidence.set(null);
      this.expConfidence.set(null);
      this.mfgStatus.set('');
      this.expStatus.set('');
      this.dateValidationMsg.set(null);
      this.reviewRequired.set(false);
    }
  }

  // STEP 1: OCR EXTRACTION ONLY (Populates Editable Fields)
  runOcrExtraction() {
    const file = this.selectedFile();
    if (!file) {
      this.errorMessage.set('Please upload a medicine package photo first.');
      return;
    }

    this.ocrLoading.set(true);
    this.errorMessage.set(null);
    this.verificationResult.set(null);

    // Call dedicated OCR extraction endpoint via backend
    this.pharma.extractOcr(file).subscribe({
      next: (ocr: OcrExtractionDto) => {
        this.ocrLoading.set(false);
        this.ocrExtracted.set(true);

        this.editableName.set(ocr?.medicine_name || '');
        this.editableManufacturer.set(ocr?.manufacturer || '');
        this.editableBatch.set(ocr?.batch_number || '');
        this.editableExpiry.set(ocr?.expiry_date || '');
        this.editableMfg.set(ocr?.mfg_date || '');
        this.ocrRawText.set(ocr?.raw_text || '');
        this.ocrConfidence.set(ocr?.confidence || 0);
        this.ocrEngine.set(ocr?.engine_used || 'RapidOCR Engine');

        this.mfgConfidence.set(ocr?.mfg_confidence !== undefined && ocr?.mfg_confidence !== null ? ocr.mfg_confidence : null);
        this.expConfidence.set(ocr?.exp_confidence !== undefined && ocr?.exp_confidence !== null ? ocr.exp_confidence : null);
        this.mfgStatus.set(ocr?.mfg_status || (ocr?.mfg_date ? 'CONFIDENT' : 'NOT_DETECTED'));
        this.expStatus.set(ocr?.exp_status || (ocr?.expiry_date ? 'CONFIDENT' : 'NOT_DETECTED'));
        this.dateValidationMsg.set(ocr?.date_validation_message || null);
        this.reviewRequired.set(!!ocr?.review_required);
      },
      error: (err) => {
        this.ocrLoading.set(false);
        this.errorMessage.set(err.error?.message || 'OCR processing failed. Ensure Python OCR microservice is running.');
      }
    });
  }

  // STEP 2: VERIFY EDITED / CONFIRMED FIELDS IN REGISTRY
  verifyEditedFields() {
    if (!this.editableBatch().trim()) {
      this.errorMessage.set('Batch number is required for verification.');
      return;
    }

    this.verifying.set(true);
    this.errorMessage.set(null);

    this.pharma.verifyBatch(this.editableBatch().trim(), this.editableName().trim() || undefined).subscribe({
      next: (res) => {
        this.verifying.set(false);
        this.verificationResult.set(res);
        this.loadUserData();
      },
      error: (err) => {
        this.verifying.set(false);
        this.errorMessage.set(err.error?.message || 'Verification failed.');
      }
    });
  }

  // DIRECT MANUAL VERIFICATION
  verifyManual() {
    if (!this.manualBatch().trim()) {
      this.errorMessage.set('Please enter a batch code.');
      return;
    }

    this.verifying.set(true);
    this.errorMessage.set(null);
    this.verificationResult.set(null);

    this.pharma.verifyBatch(this.manualBatch().trim(), this.manualMedicine().trim() || undefined).subscribe({
      next: (res) => {
        this.verifying.set(false);
        this.verificationResult.set(res);
        this.loadUserData();
      },
      error: (err) => {
        this.verifying.set(false);
        this.errorMessage.set(err.error?.message || 'Batch verification failed.');
      }
    });
  }

  // 1-CLICK DEMO SAMPLES
  runSample(batch: string, medicine: string) {
    this.manualBatch.set(batch);
    this.manualMedicine.set(medicine);
    this.setTab('manual');
    this.verifyManual();
  }

  // SUSPICIOUS REPORT MODAL
  openReportModal(batch?: string, medicine?: string) {
    this.reportBatch.set(batch || this.verificationResult()?.batchNumber || '');
    this.reportMedicine.set(medicine || this.verificationResult()?.medicineName || '');
    this.reportLocation.set('');
    this.reportDescription.set(
      this.verificationResult()?.status === 'MISMATCH_SUSPECT'
        ? 'Scanned package label mismatched the manufacturer record. Suspected counterfeit packaging.'
        : ''
    );
    this.reportSuccessMessage.set(null);
    this.showReportModal.set(true);
  }

  closeReportModal() {
    this.showReportModal.set(false);
    this.reportSuccessMessage.set(null);
  }

  submitReport() {
    if (!this.reportBatch() || !this.reportMedicine() || !this.reportDescription()) {
      this.errorMessage.set('Batch number, medicine name, and description are required.');
      return;
    }

    this.submittingReport.set(true);
    this.pharma.submitReport({
      batchNumber: this.reportBatch(),
      medicineName: this.reportMedicine(),
      purchaseLocation: this.reportLocation(),
      description: this.reportDescription()
    }).subscribe({
      next: () => {
        this.submittingReport.set(false);
        this.reportSuccessMessage.set('Report submitted successfully! The regulatory compliance team has been notified.');
        setTimeout(() => this.closeReportModal(), 2000);
      },
      error: () => {
        this.submittingReport.set(false);
        this.errorMessage.set('Failed to submit report. Please try again.');
      }
    });
  }

  // DETAIL REPORT MODAL
  viewScanDetail(record: ScanRecord) {
    this.selectedScanDetail.set(record);
  }

  closeScanDetail() {
    this.selectedScanDetail.set(null);
  }

  clearScan() {
    this.verificationResult.set(null);
    this.selectedFile.set(null);
    this.previewUrl.set(null);
    this.ocrExtracted.set(false);
    this.editableName.set('');
    this.editableManufacturer.set('');
    this.editableBatch.set('');
    this.editableExpiry.set('');
    this.editableMfg.set('');
    this.mfgConfidence.set(null);
    this.expConfidence.set(null);
    this.mfgStatus.set('');
    this.expStatus.set('');
    this.dateValidationMsg.set(null);
    this.reviewRequired.set(false);
    this.errorMessage.set(null);
  }
}
