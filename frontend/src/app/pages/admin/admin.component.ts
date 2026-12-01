import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { PharmaService, Medicine, MedicineBatch, SuspiciousReport } from '../../services/pharma.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.css'
})
export class AdminComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly pharma = inject(PharmaService);

  activeTab = signal<'medicines' | 'batches' | 'reports'>('medicines');
  stats = signal<any>(null);
  medicines = signal<Medicine[]>([]);
  reports = signal<SuspiciousReport[]>([]);
  loading = signal(true);
  message = signal<string | null>(null);
  errorMessage = signal<string | null>(null);

  // New Medicine Form
  newMedName = signal('');
  newMedGeneric = signal('');
  newMedManufacturer = signal('');
  newMedDosage = signal('Tablet');
  newMedStrength = signal('500mg');
  newMedRegNum = signal('');
  newMedSource = signal('CDSCO / National Drug Registry Reference');

  // New Batch Form
  selectedMedId = signal<number | null>(null);
  newBatchNumber = signal('');
  newBatchMfg = signal('2024-01-01');
  newBatchExp = signal('2027-12-31');
  newBatchSource = signal('Manufacturer Lot Filing');

  // Recall Modal
  recallBatchId = signal<number | null>(null);
  recallReasonInput = signal('');
  showRecallModal = signal(false);

  // Report Review Modal
  selectedReport = signal<SuspiciousReport | null>(null);
  reportStatusInput = signal('INVESTIGATING');
  reportNotesInput = signal('');

  ngOnInit() {
    this.refreshAll();
  }

  refreshAll() {
    this.loading.set(true);
    this.pharma.getAdminStats().subscribe({
      next: (s) => this.stats.set(s),
      error: () => {}
    });

    this.pharma.getAdminMedicines().subscribe({
      next: (m) => {
        this.medicines.set(m);
        if (m.length > 0 && !this.selectedMedId()) {
          this.selectedMedId.set(m[0].id);
        }
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });

    this.pharma.getAdminReports().subscribe({
      next: (r) => this.reports.set(r),
      error: () => {}
    });
  }

  setTab(tab: 'medicines' | 'batches' | 'reports') {
    this.activeTab.set(tab);
    this.message.set(null);
    this.errorMessage.set(null);
  }

  // CREATE MEDICINE
  createMedicine() {
    if (!this.newMedName() || !this.newMedManufacturer()) {
      this.errorMessage.set('Medicine name and manufacturer are required.');
      return;
    }

    const payload = {
      name: this.newMedName().trim(),
      genericName: this.newMedGeneric().trim() || undefined,
      manufacturer: this.newMedManufacturer().trim(),
      dosageForm: this.newMedDosage().trim() || undefined,
      strength: this.newMedStrength().trim() || undefined,
      registrationNumber: this.newMedRegNum().trim() || undefined,
      dataSource: this.newMedSource().trim()
    };

    this.pharma.createMedicine(payload).subscribe({
      next: () => {
        this.message.set('Medicine registered in catalogue successfully.');
        this.newMedName.set('');
        this.newMedGeneric.set('');
        this.newMedManufacturer.set('');
        this.newMedRegNum.set('');
        this.refreshAll();
      },
      error: (err) => this.errorMessage.set(err.error?.message || 'Failed to create medicine.')
    });
  }

  // CREATE BATCH
  createBatch() {
    if (!this.selectedMedId() || !this.newBatchNumber() || !this.newBatchMfg() || !this.newBatchExp()) {
      this.errorMessage.set('All batch fields are required.');
      return;
    }

    const payload = {
      medicineId: this.selectedMedId(),
      batchNumber: this.newBatchNumber().trim().toUpperCase(),
      manufacturingDate: this.newBatchMfg(),
      expiryDate: this.newBatchExp(),
      isRecalled: false,
      dataSource: this.newBatchSource().trim()
    };

    this.pharma.createBatch(payload).subscribe({
      next: () => {
        this.message.set('Batch registered in repository successfully.');
        this.newBatchNumber.set('');
        this.refreshAll();
      },
      error: (err) => this.errorMessage.set(err.error?.message || 'Failed to create batch.')
    });
  }

  // RECALL MANAGEMENT
  openRecallModal(batchId: number) {
    this.recallBatchId.set(batchId);
    this.recallReasonInput.set('Contamination or quality defect detected in regulatory audit');
    this.showRecallModal.set(true);
  }

  confirmRecall() {
    const id = this.recallBatchId();
    if (!id) return;

    this.pharma.toggleRecall(id, true, this.recallReasonInput()).subscribe({
      next: () => {
        this.showRecallModal.set(false);
        this.message.set('Batch placed under official recall notice.');
        this.refreshAll();
      },
      error: (err) => this.errorMessage.set(err.error?.message || 'Failed to issue recall.')
    });
  }

  liftRecall(batchId: number) {
    this.pharma.toggleRecall(batchId, false).subscribe({
      next: () => {
        this.message.set('Recall notice lifted successfully.');
        this.refreshAll();
      },
      error: (err) => this.errorMessage.set(err.error?.message || 'Failed to lift recall.')
    });
  }

  // REPORT REVIEW
  openReportReview(report: SuspiciousReport) {
    this.selectedReport.set(report);
    this.reportStatusInput.set(report.status);
    this.reportNotesInput.set(report.adminNotes || '');
  }

  saveReportReview() {
    const r = this.selectedReport();
    if (!r) return;

    this.pharma.updateReportStatus(r.id, this.reportStatusInput(), this.reportNotesInput()).subscribe({
      next: () => {
        this.selectedReport.set(null);
        this.message.set('Report status updated successfully.');
        this.refreshAll();
      },
      error: (err) => this.errorMessage.set(err.error?.message || 'Failed to update report.')
    });
  }

  getAllBatches(): { batch: MedicineBatch; medName: string }[] {
    const list: { batch: MedicineBatch; medName: string }[] = [];
    for (const med of this.medicines()) {
      if (med.batches) {
        for (const b of med.batches) {
          list.push({ batch: b, medName: med.name });
        }
      }
    }
    return list;
  }
}
