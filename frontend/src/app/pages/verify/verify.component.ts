import { Component, inject, signal, OnInit, OnDestroy, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { PharmaService, VerificationResponse, OcrExtractionDto, ScanRecord } from '../../services/pharma.service';

@Component({
  selector: 'app-verify',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './verify.component.html',
  styleUrl: './verify.component.css'
})
export class VerifyComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  private readonly pharma = inject(PharmaService);

  // Active Verification Mode: 'ocr' | 'manual' | 'samples'
  activeMode = signal<'ocr' | 'manual' | 'samples'>('ocr');

  // OCR Upload State
  selectedFile = signal<File | null>(null);
  previewUrl = signal<string | null>(null);
  ocrLoading = signal<boolean>(false);
  ocrExtracted = signal<boolean>(false);

  // Editable Form Fields (Pre-verification Review)
  editableName = signal('');
  editableManufacturer = signal('');
  editableBatch = signal('');
  editableMfg = signal('');
  editableExpiry = signal('');
  ocrRawText = signal('');
  ocrConfidence = signal(0);
  ocrEngine = signal('Packaging Vision Engine');

  // Date Recognition & Confidence Metrics
  mfgConfidence = signal<number | null>(null);
  expConfidence = signal<number | null>(null);
  mfgStatus = signal<string>('');
  expStatus = signal<string>('');
  dateValidationMsg = signal<string | null>(null);
  reviewRequired = signal<boolean>(false);

  // Manual Mode Inputs
  manualBatch = signal('PARA2026');
  manualMedicine = signal('Paracetamol 500mg');

  // Verification Status & Output
  verifying = signal(false);
  verificationResult = signal<VerificationResponse | null>(null);
  errorMessage = signal<string | null>(null);

  // Barcode / QR State
  cameraActive = signal<boolean>(false);
  barcodeResult = signal<string | null>(null);
  barcodeError = signal<string | null>(null);
  cameraStream: MediaStream | null = null;
  @ViewChild('videoElement') videoRef!: ElementRef<HTMLVideoElement>;
  private scanInterval: any = null;

  // Suspicious Report Modal
  showReportModal = signal(false);
  reportBatch = signal('');
  reportMedicine = signal('');
  reportLocation = signal('');
  reportDescription = signal('');
  reportSuccessMessage = signal<string | null>(null);
  submittingReport = signal(false);

  ngOnInit() {
    // Check if query params pre-select batch
    const urlParams = new URLSearchParams(window.location.search);
    const preBatch = urlParams.get('batch');
    const preMed = urlParams.get('med');
    if (preBatch) {
      this.manualBatch.set(preBatch);
      if (preMed) this.manualMedicine.set(preMed);
      this.setMode('manual');
      this.verifyManual();
    }
  }

  ngOnDestroy() {
    this.stopCamera();
  }

  setMode(mode: 'ocr' | 'manual' | 'samples') {
    this.activeMode.set(mode);
    this.errorMessage.set(null);
  }

  // --- 1. OCR PACKAGING FLOW ---
  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      this.selectedFile.set(file);

      const reader = new FileReader();
      reader.onload = () => this.previewUrl.set(reader.result as string);
      reader.readAsDataURL(file);

      // Reset state for new image
      this.ocrExtracted.set(false);
      this.verificationResult.set(null);
      this.editableName.set('');
      this.editableManufacturer.set('');
      this.editableBatch.set('');
      this.editableMfg.set('');
      this.editableExpiry.set('');
      this.mfgConfidence.set(null);
      this.expConfidence.set(null);
      this.mfgStatus.set('');
      this.expStatus.set('');
      this.dateValidationMsg.set(null);
      this.reviewRequired.set(false);
      this.errorMessage.set(null);
    }
  }

  runOcrExtraction() {
    const file = this.selectedFile();
    if (!file) {
      this.errorMessage.set('Please select or upload a medicine package photo first.');
      return;
    }

    this.ocrLoading.set(true);
    this.errorMessage.set(null);
    this.verificationResult.set(null);

    this.pharma.extractOcr(file).subscribe({
      next: (ocr: OcrExtractionDto) => {
        this.ocrLoading.set(false);
        this.ocrExtracted.set(true);

        this.editableName.set(ocr?.medicine_name || '');
        this.editableManufacturer.set(ocr?.manufacturer || '');
        this.editableBatch.set(ocr?.batch_number || '');
        this.editableMfg.set(ocr?.mfg_date || '');
        this.editableExpiry.set(ocr?.expiry_date || '');
        this.ocrRawText.set(ocr?.raw_text || '');
        this.ocrConfidence.set(ocr?.confidence || 0);
        this.ocrEngine.set('High-Resolution Vision Engine');

        this.mfgConfidence.set(ocr?.mfg_confidence !== undefined && ocr?.mfg_confidence !== null ? ocr.mfg_confidence : null);
        this.expConfidence.set(ocr?.exp_confidence !== undefined && ocr?.exp_confidence !== null ? ocr.exp_confidence : null);
        this.mfgStatus.set(ocr?.mfg_status || (ocr?.mfg_date ? 'CONFIDENT' : 'NOT_DETECTED'));
        this.expStatus.set(ocr?.exp_status || (ocr?.expiry_date ? 'CONFIDENT' : 'NOT_DETECTED'));
        this.dateValidationMsg.set(ocr?.date_validation_message || null);
        this.reviewRequired.set(!!ocr?.review_required);
      },
      error: (err) => {
        this.ocrLoading.set(false);
        this.errorMessage.set(err.error?.message || 'Optical analysis service unavailable. Please enter batch details manually.');
      }
    });
  }

  verifyEditedFields() {
    if (!this.editableBatch().trim()) {
      this.errorMessage.set('A valid batch number is required to perform verification.');
      return;
    }

    this.verifying.set(true);
    this.errorMessage.set(null);

    this.pharma.verifyBatch(this.editableBatch().trim(), this.editableName().trim() || undefined).subscribe({
      next: (res) => {
        this.verifying.set(false);
        this.verificationResult.set(res);
        this.saveScanToSessionHistory(res);
      },
      error: (err) => {
        this.verifying.set(false);
        this.errorMessage.set(err.error?.message || 'Verification query failed. Check connectivity.');
      }
    });
  }

  // --- 2. BARCODE & QR SCANNING FLOW ---
  async startCamera() {
    this.barcodeError.set(null);
    this.barcodeResult.set(null);

    try {
      this.cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }
      });
      this.cameraActive.set(true);

      setTimeout(() => {
        if (this.videoRef && this.videoRef.nativeElement) {
          this.videoRef.nativeElement.srcObject = this.cameraStream;
          this.videoRef.nativeElement.play();
          this.initBarcodeDetector();
        }
      }, 300);
    } catch (err: any) {
      this.cameraActive.set(false);
      this.barcodeError.set('Camera access denied or unavailable. You can upload an image containing a barcode/QR code below.');
    }
  }

  stopCamera() {
    if (this.scanInterval) {
      clearInterval(this.scanInterval);
      this.scanInterval = null;
    }
    if (this.cameraStream) {
      this.cameraStream.getTracks().forEach(track => track.stop());
      this.cameraStream = null;
    }
    this.cameraActive.set(false);
  }

  private initBarcodeDetector() {
    // Check if Browser native BarcodeDetector API exists
    if ('BarcodeDetector' in window) {
      const barcodeDetector = new (window as any).BarcodeDetector({
        formats: ['qr_code', 'data_matrix', 'code_128', 'code_39', 'ean_13', 'ean_8', 'upc_a']
      });

      this.scanInterval = setInterval(async () => {
        if (!this.videoRef?.nativeElement || this.videoRef.nativeElement.readyState < 2) return;
        try {
          const barcodes = await barcodeDetector.detect(this.videoRef.nativeElement);
          if (barcodes.length > 0) {
            const rawVal = barcodes[0].rawValue;
            this.handleDetectedBarcode(rawVal);
          }
        } catch (e) {
          // ignore frame decode errors
        }
      }, 400);
    } else {
      this.barcodeError.set('Real-time barcode detection is not supported in this browser version. Please upload an image of the barcode or enter the code manually.');
    }
  }

  onBarcodeImageUploaded(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      this.barcodeError.set(null);

      // Call backend OpenCV barcode detector endpoint
      this.pharma.decodeBarcode(file).subscribe({
        next: (resp) => {
          if (resp && resp.found && resp.batch) {
            this.handleDetectedBarcode(resp.raw || resp.batch);
          } else if ('BarcodeDetector' in window) {
            // Client-side fallback
            const img = new Image();
            img.onload = async () => {
              try {
                const detector = new (window as any).BarcodeDetector({
                  formats: ['qr_code', 'data_matrix', 'code_128', 'code_39', 'ean_13', 'ean_8', 'upc_a']
                });
                const barcodes = await detector.detect(img);
                if (barcodes.length > 0) {
                  this.handleDetectedBarcode(barcodes[0].rawValue);
                } else {
                  this.barcodeError.set('No recognizable barcode or DataMatrix found in image. Please enter batch number manually.');
                }
              } catch (e) {
                this.barcodeError.set('Could not decode barcode. Please enter batch number manually.');
              }
            };
            const reader = new FileReader();
            reader.onload = () => { img.src = reader.result as string; };
            reader.readAsDataURL(file);
          } else {
            this.barcodeError.set('No barcode or QR pattern identified. Please enter batch code manually.');
          }
        },
        error: () => {
          this.barcodeError.set('Barcode service unavailable. Please enter batch code manually.');
        }
      });
    }
  }

  handleDetectedBarcode(code: string) {
    this.stopCamera();
    this.barcodeResult.set(code);

    // Parse GS1 DataMatrix or standard codes
    let extractedBatch = code.trim();

    // GS1 Application Identifier (10) for Batch/Lot: (10)PARA2026 or AI 10
    const ai10Match = code.match(/(?:\(10\)|10)([A-Za-z0-9\-]+)/);
    if (ai10Match) {
      extractedBatch = ai10Match[1];
    } else if (code.includes('http')) {
      // URL encoded QR: check for ?batch= or /batch/
      const match = code.match(/[?&]batch=([A-Za-z0-9\-]+)/i);
      if (match) extractedBatch = match[1];
    }

    this.manualBatch.set(extractedBatch);
    this.setMode('manual');
    this.verifyManual();
  }

  // --- 3. MANUAL QUERY FLOW ---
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
        this.saveScanToSessionHistory(res);
      },
      error: (err) => {
        this.verifying.set(false);
        this.errorMessage.set(err.error?.message || 'Batch verification failed.');
      }
    });
  }

  // --- 4. 1-CLICK DEMO SAMPLES ---
  runSample(batch: string, medicine: string) {
    this.manualBatch.set(batch);
    this.manualMedicine.set(medicine);
    this.setMode('manual');
    this.verifyManual();
  }

  formatStatusTag(status?: string): string {
    if (!status) return 'UNVERIFIED';
    switch (status) {
      case 'APPROVED_FORMULATION_ONLY':
        return 'APPROVED FORMULATION (CDSCO)';
      case 'RECALLED_NSQ':
        return 'NSQ / RECALL ALERT';
      case 'SPURIOUS_ALERT':
        return 'COUNTERFEIT RISK';
      case 'BATCH_NOT_FOUND':
        return 'BATCH NOT FOUND IN REFERENCE DATABASE';
      case 'GENUINE_VALID':
        return 'REFERENCE MATCH / ACTIVE';
      case 'EXPIRED':
        return 'SIMULATED EXPIRY SCENARIO';
      case 'MISMATCH_SUSPECT':
        return 'PACKAGING MISMATCH SUSPECT';
      case 'UNKNOWN_UNREGISTERED':
        return 'BATCH NOT FOUND IN REGISTRY';
      default:
        return status.replace(/_/g, ' ');
    }
  }

  // Session storage persistence for guest visitors
  private saveScanToSessionHistory(res: VerificationResponse) {
    try {
      const existingStr = localStorage.getItem('pharma_session_scans');
      const list: any[] = existingStr ? JSON.parse(existingStr) : [];
      const newRecord: ScanRecord = {
        id: res.scanId || Date.now(),
        medicineName: res.medicineName || this.editableName() || this.manualMedicine() || 'Medicine',
        batchNumber: res.batchNumber || this.editableBatch() || this.manualBatch(),
        status: res.status,
        authentic: res.authentic,
        headline: res.headline,
        details: res.details,
        warning: res.warning,
        manufacturer: res.manufacturer || this.editableManufacturer(),
        expiryDate: res.expiryDate || this.editableExpiry(),
        mfgDate: res.manufacturingDate || this.editableMfg(),
        recallReason: res.recallReason,
        ocrConfidence: res.ocrData?.confidence || this.ocrConfidence(),
        ocrEngine: res.ocrData?.engine_used || this.ocrEngine(),
        rawOcrText: res.ocrData?.raw_text || this.ocrRawText(),
        scannedAt: res.scannedAt || new Date().toISOString()
      };
      // Keep most recent first, limit to 20
      const updated = [newRecord, ...list.filter(x => x.batchNumber !== newRecord.batchNumber)].slice(0, 20);
      localStorage.setItem('pharma_session_scans', JSON.stringify(updated));
    } catch (e) {
      // Storage unavailable or disabled
    }
  }

  clearAll() {
    this.verificationResult.set(null);
    this.selectedFile.set(null);
    this.previewUrl.set(null);
    this.ocrExtracted.set(false);
    this.editableName.set('');
    this.editableManufacturer.set('');
    this.editableBatch.set('');
    this.editableMfg.set('');
    this.editableExpiry.set('');
    this.mfgConfidence.set(null);
    this.expConfidence.set(null);
    this.mfgStatus.set('');
    this.expStatus.set('');
    this.dateValidationMsg.set(null);
    this.reviewRequired.set(false);
    this.errorMessage.set(null);
    this.stopCamera();
    this.barcodeResult.set(null);
    this.barcodeError.set(null);
  }

  // Report Suspicious Packaging
  openReportModal() {
    this.reportBatch.set(this.verificationResult()?.batchNumber || this.editableBatch() || this.manualBatch());
    this.reportMedicine.set(this.verificationResult()?.medicineName || this.editableName() || this.manualMedicine());
    this.reportLocation.set('');
    this.reportDescription.set(
      this.verificationResult()?.status === 'MISMATCH_SUSPECT'
        ? 'Suspected packaging mismatch / counterfeit labeling.'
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
        this.reportSuccessMessage.set('Report submitted. Regulatory pharmacovigilance team notified.');
        setTimeout(() => this.closeReportModal(), 2200);
      },
      error: () => {
        this.submittingReport.set(false);
        this.errorMessage.set('Unable to submit report. Please try again.');
      }
    });
  }
}
