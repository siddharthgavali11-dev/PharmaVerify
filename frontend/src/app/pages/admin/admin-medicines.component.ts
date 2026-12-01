import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PharmaService, Medicine, MedicineBatch, ImportSummaryDto } from '../../services/pharma.service';

@Component({
  selector: 'app-admin-medicines',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="admin-page">
      <div class="page-header">
        <div>
          <h1>Medicine Database &amp; Lot Control</h1>
          <p class="subtitle">Official CDSCO pharmaceutical reference registry, chemical formulations, and batch quality releases.</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-secondary" (click)="openImportModal()">
            <svg class="btn-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="17 8 12 3 7 8"></polyline>
              <line x1="12" y1="3" x2="12" y2="15"></line>
            </svg>
            Import CSV Dataset
          </button>
          <button class="btn btn-secondary" (click)="downloadTemplate()">
            <svg class="btn-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
            CSV Template
          </button>
          <button class="btn btn-primary" (click)="openAddMedicineModal()">
            + Register Medicine
          </button>
          <button class="btn btn-primary" (click)="openAddBatchModal()">
            + Issue Batch / Lot
          </button>
        </div>
      </div>

      <!-- TABS: MEDICINES VS BATCHES -->
      <div class="tab-pill-bar">
        <button [class.active]="activeTab === 'medicines'" (click)="activeTab = 'medicines'">
          Registered Medicines ({{ medicines().length }})
        </button>
        <button [class.active]="activeTab === 'batches'" (click)="activeTab = 'batches'">
          Authorized Batches &amp; Alerts ({{ batches().length }})
        </button>
      </div>

      <!-- SEARCH & SYNC BAR -->
      <div class="action-bar-card">
        <div class="search-box">
          <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input
            type="text"
            [(ngModel)]="searchQuery"
            placeholder="Search by brand name, formulation, manufacturer, approval number, or batch code..."
            class="search-input"
          />
        </div>
        <button class="btn btn-sync" [disabled]="syncing()" (click)="syncCdscoRecords()">
          @if (syncing()) {
            <span class="spinner-sm"></span> Syncing CDSCO...
          } @else {
            <svg class="btn-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="23 4 23 10 17 10"></polyline>
              <polyline points="1 20 1 14 7 14"></polyline>
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
            </svg>
            Sync Official CDSCO Data
          }
        </button>
      </div>

      @if (alertMessage()) {
        <div class="alert alert-success">
          <span>{{ alertMessage() }}</span>
        </div>
      }
      @if (errorMessage()) {
        <div class="alert alert-error">
          <span>{{ errorMessage() }}</span>
        </div>
      }

      <!-- MEDICINES VIEW -->
      @if (activeTab === 'medicines') {
        <section class="admin-panel-card">
          @if (loading()) {
            <div class="loading-state">Loading registered pharmaceuticals...</div>
          } @else if (filteredMedicines.length === 0) {
            <div class="empty-state">No medicines found matching your search.</div>
          } @else {
            <div class="table-responsive">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Registration / Approval #</th>
                    <th>Brand &amp; Dosage Form</th>
                    <th>Generic / Chemical Composition</th>
                    <th>Manufacturer / Applicant</th>
                    <th>Form &amp; Strength</th>
                    <th>Regulatory Source</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  @for (m of filteredMedicines; track m.id) {
                    <tr>
                      <td>
                        <code class="font-bold font-mono">{{ m.registrationNumber || m.approvalNumber || '#' + m.id }}</code>
                        @if (m.approvalDate) {
                          <div class="sub-date">Appv: {{ m.approvalDate }}</div>
                        }
                      </td>
                      <td>
                        <strong>{{ m.name }}</strong>
                        <div class="sub-category">{{ m.category || m.dosageForm }}</div>
                      </td>
                      <td>
                        <div class="generic-name">{{ m.genericName || '—' }}</div>
                        @if (m.composition) {
                          <div class="sub-comp">{{ m.composition }}</div>
                        }
                      </td>
                      <td>{{ m.manufacturer }}</td>
                      <td>{{ m.dosageForm }} <span class="strength-tag">{{ m.strength }}</span></td>
                      <td>
                        <span class="source-tag" [class.source-cdsco]="m.dataSource?.includes('CDSCO')">
                          {{ m.dataSource || 'CDSCO Official Registry' }}
                        </span>
                        @if (m.sourceReference) {
                          <div class="sub-ref" [title]="m.sourceReference">{{ m.sourceReference }}</div>
                        }
                      </td>
                      <td>
                        <button class="btn-table-action" (click)="openEditMedicineModal(m)">Edit</button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>
      }

      <!-- BATCHES VIEW -->
      @if (activeTab === 'batches') {
        <section class="admin-panel-card">
          @if (loading()) {
            <div class="loading-state">Loading batch inventory...</div>
          } @else if (filteredBatches.length === 0) {
            <div class="empty-state">No medicine batches found matching your search.</div>
          } @else {
            <div class="table-responsive">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Batch Code</th>
                    <th>Linked Medicine</th>
                    <th>Mfg Date</th>
                    <th>Expiry Date</th>
                    <th>Quality &amp; Alert Status</th>
                    <th>Defect / Quality Finding</th>
                    <th>Reporting Laboratory</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @for (b of filteredBatches; track b.id) {
                    <tr>
                      <td><span class="batch-badge font-bold">{{ b.batchNumber }}</span></td>
                      <td>
                        <strong>{{ getMedicineName(b) }}</strong>
                        <div class="sub-comp">{{ b.dataSource }}</div>
                      </td>
                      <td>{{ b.manufacturingDate }}</td>
                      <td>{{ b.expiryDate }}</td>
                      <td>
                        @if (b.alertType === 'SPURIOUS') {
                          <span class="status-badge badge-spurious">SPURIOUS ALERT</span>
                        } @else if (b.alertType === 'NSQ' || b.recalled) {
                          <span class="status-badge badge-nsq">NSQ ALERT</span>
                        } @else {
                          <span class="status-badge badge-genuine">ACTIVE / VALID</span>
                        }
                      </td>
                      <td class="recall-col">
                        @if (b.recallReason) {
                          <span class="defect-desc">{{ b.recallReason }}</span>
                        } @else {
                          <span class="text-muted">None (Standard Release)</span>
                        }
                      </td>
                      <td>
                        <span class="lab-desc">{{ b.reportingLab || 'Manufacturer QA' }}</span>
                      </td>
                      <td>
                        @if (b.recalled) {
                          <button class="btn-action-restore" (click)="toggleRecall(b, false)">Clear Alert</button>
                        } @else {
                          <button class="btn-action-recall" (click)="promptRecall(b)">Issue Alert</button>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>
      }

      <!-- CSV IMPORT MODAL -->
      @if (showImportModal()) {
        <div class="modal-backdrop" (click)="closeImportModal()">
          <div class="modal-box modal-lg" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>Bulk Import CDSCO Pharmaceutical Data (CSV)</h3>
              <button class="modal-close" (click)="closeImportModal()">&times;</button>
            </div>
            <div class="modal-body">
              <p class="modal-hint">
                Import official CDSCO reference records or batch-level NSQ/Spurious alerts from structured CSV files.
                Imports are fully idempotent: existing IDs and records are preserved.
              </p>

              <div class="form-group full">
                <label>Select Target Dataset Type *</label>
                <div class="dataset-pill-group">
                  <label class="pill-option" [class.selected]="importType === 'medicines'">
                    <input type="radio" name="importType" [(ngModel)]="importType" value="medicines" />
                    Approved Medicines Registry (Formulations, Compositions, CDSCO SUGAM)
                  </label>
                  <label class="pill-option" [class.selected]="importType === 'batches'">
                    <input type="radio" name="importType" [(ngModel)]="importType" value="batches" />
                    Batches &amp; Quality Alerts (Standard Lots, NSQ Alerts, Spurious Notices)
                  </label>
                </div>
              </div>

              <div class="upload-dropzone-modal" (click)="fileInput.click()">
                <input #fileInput type="file" accept=".csv" (change)="onCsvFileSelected($event)" style="display: none;" />
                @if (!selectedCsvFile) {
                  <div class="drop-text">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="drop-icon">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                      <polyline points="17 8 12 3 7 8"></polyline>
                      <line x1="12" y1="3" x2="12" y2="15"></line>
                    </svg>
                    <h4>Click to choose a CSV file</h4>
                    <p class="sub-drop">File must be UTF-8 formatted CSV</p>
                  </div>
                } @else {
                  <div class="drop-selected">
                    <strong>{{ selectedCsvFile.name }}</strong>
                    <span>({{ (selectedCsvFile.size / 1024).toFixed(1) }} KB)</span>
                    <span class="change-txt">Click to select a different file</span>
                  </div>
                }
              </div>

              <div class="template-help-row">
                <span>Need reference headers?</span>
                <button type="button" class="btn-link" (click)="downloadTemplate()">Download {{ importType === 'medicines' ? 'Medicines' : 'Batches' }} Sample Template (.csv)</button>
              </div>

              @if (importSummary()) {
                <div class="import-summary-card">
                  <h4>Import Summary Report: {{ importSummary()?.datasetType }}</h4>
                  <div class="summary-stat-row">
                    <div class="stat-box">
                      <span class="lbl">TOTAL ROWS</span>
                      <span class="val">{{ importSummary()?.totalProcessed }}</span>
                    </div>
                    <div class="stat-box stat-good">
                      <span class="lbl">NEW INSERTIONS</span>
                      <span class="val">{{ importSummary()?.insertedCount }}</span>
                    </div>
                    <div class="stat-box stat-info">
                      <span class="lbl">UPDATED</span>
                      <span class="val">{{ importSummary()?.updatedCount }}</span>
                    </div>
                    <div class="stat-box stat-warn">
                      <span class="lbl">SKIPPED / ERRORS</span>
                      <span class="val">{{ importSummary()?.skippedCount }}</span>
                    </div>
                  </div>
                  <p class="summary-msg">{{ importSummary()?.message }}</p>
                  @if (importSummary()?.errors?.length) {
                    <div class="error-log">
                      <strong>Row Details:</strong>
                      <ul>
                        @for (err of importSummary()?.errors; track err) {
                          <li>{{ err }}</li>
                        }
                      </ul>
                    </div>
                  }
                </div>
              }
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" (click)="closeImportModal()">Close</button>
              <button class="btn btn-primary" [disabled]="!selectedCsvFile || uploadingCsv()" (click)="uploadCsv()">
                @if (uploadingCsv()) {
                  <span class="spinner-sm"></span> Processing CSV...
                } @else {
                  Upload &amp; Import Data
                }
              </button>
            </div>
          </div>
        </div>
      }

      <!-- ADD / EDIT MEDICINE MODAL -->
      @if (showMedModal()) {
        <div class="modal-backdrop" (click)="closeMedModal()">
          <div class="modal-box modal-lg" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>{{ editingMedId() ? 'Edit Medicine Record' : 'Register New Pharmaceutical' }}</h3>
              <button class="modal-close" (click)="closeMedModal()">&times;</button>
            </div>
            <div class="modal-body">
              <div class="form-grid">
                <div class="form-group full">
                  <label>Brand / Commercial Name *</label>
                  <input type="text" [(ngModel)]="medFormName" class="form-control" placeholder="e.g. Remogliflozin Etabonate Tablets 100mg" required />
                </div>
                <div class="form-group half">
                  <label>Generic Name / Active API</label>
                  <input type="text" [(ngModel)]="medFormGeneric" class="form-control" placeholder="e.g. Remogliflozin Etabonate" />
                </div>
                <div class="form-group half">
                  <label>Manufacturer / Applicant *</label>
                  <input type="text" [(ngModel)]="medFormManufacturer" class="form-control" placeholder="e.g. Glenmark Pharmaceuticals Ltd" required />
                </div>
                <div class="form-group half">
                  <label>Dosage Form</label>
                  <select [(ngModel)]="medFormDosage" class="form-control">
                    <option value="Tablet">Tablet</option>
                    <option value="Capsule">Capsule</option>
                    <option value="Syrup">Syrup</option>
                    <option value="Injection">Injection</option>
                    <option value="Infusion">Infusion</option>
                    <option value="Ointment">Ointment</option>
                  </select>
                </div>
                <div class="form-group half">
                  <label>Strength</label>
                  <input type="text" [(ngModel)]="medFormStrength" class="form-control" placeholder="e.g. 100mg" />
                </div>
                <div class="form-group half">
                  <label>Registration Number</label>
                  <input type="text" [(ngModel)]="medFormRegNum" class="form-control" placeholder="e.g. CDSCO-APV-2019-0128" />
                </div>
                <div class="form-group half">
                  <label>CDSCO Approval Number</label>
                  <input type="text" [(ngModel)]="medFormApprovalNum" class="form-control" placeholder="e.g. F.No. 04-142/2018-DC" />
                </div>
                <div class="form-group half">
                  <label>Approval Date</label>
                  <input type="date" [(ngModel)]="medFormApprovalDate" class="form-control" />
                </div>
                <div class="form-group half">
                  <label>Therapeutic Category</label>
                  <input type="text" [(ngModel)]="medFormCategory" class="form-control" placeholder="e.g. Antidiabetic - SGLT2 Inhibitor" />
                </div>
                <div class="form-group full">
                  <label>Chemical Composition</label>
                  <input type="text" [(ngModel)]="medFormComposition" class="form-control" placeholder="e.g. Each film-coated tablet contains Remogliflozin Etabonate 100mg" />
                </div>
                <div class="form-group full">
                  <label>Regulatory Source Reference</label>
                  <input type="text" [(ngModel)]="medFormSourceRef" class="form-control" placeholder="e.g. CDSCO List of Approved New Drugs; SUGAM Permission No. 04-142/2018-DC" />
                </div>
              </div>
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" (click)="closeMedModal()">Cancel</button>
              <button class="btn btn-primary" (click)="saveMedicine()">Save Medicine</button>
            </div>
          </div>
        </div>
      }

      <!-- ADD BATCH MODAL -->
      @if (showBatchModal()) {
        <div class="modal-backdrop" (click)="showBatchModal.set(false)">
          <div class="modal-box modal-lg" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>Issue New Medicine Batch / Lot Record</h3>
              <button class="modal-close" (click)="showBatchModal.set(false)">&times;</button>
            </div>
            <div class="modal-body">
              <div class="form-grid">
                <div class="form-group full">
                  <label>Associated Medicine *</label>
                  <select [(ngModel)]="batchMedId" class="form-control">
                    @for (m of medicines(); track m.id) {
                      <option [value]="m.id">{{ m.name }} ({{ m.manufacturer }}) [{{ m.registrationNumber || 'ID ' + m.id }}]</option>
                    }
                  </select>
                </div>
                <div class="form-group half">
                  <label>Batch / Lot Code *</label>
                  <input type="text" [(ngModel)]="batchNum" class="form-control font-mono font-bold" placeholder="e.g. RMO2401" required />
                </div>
                <div class="form-group half">
                  <label>Alert Classification</label>
                  <select [(ngModel)]="batchAlertType" class="form-control">
                    <option value="STANDARD">STANDARD (Authentic Release)</option>
                    <option value="NSQ">NSQ (Not of Standard Quality)</option>
                    <option value="SPURIOUS">SPURIOUS (Counterfeit Alert)</option>
                  </select>
                </div>
                <div class="form-group half">
                  <label>Manufacturing Date *</label>
                  <input type="date" [(ngModel)]="batchMfgDate" class="form-control" required />
                </div>
                <div class="form-group half">
                  <label>Expiry Date *</label>
                  <input type="date" [(ngModel)]="batchExpDate" class="form-control" required />
                </div>
                <div class="form-group full">
                  <label>Defect / Recall Reason (if applicable)</label>
                  <input type="text" [(ngModel)]="batchRecallReason" class="form-control" placeholder="e.g. Fails Dissolution Test (IP standard failure)" />
                </div>
                <div class="form-group half">
                  <label>Reporting Laboratory / Authority</label>
                  <input type="text" [(ngModel)]="batchReportingLab" class="form-control" placeholder="e.g. Central Drugs Laboratory (CDL) Kolkata" />
                </div>
                <div class="form-group half">
                  <label>Regulatory Source Reference</label>
                  <input type="text" [(ngModel)]="batchSourceRef" class="form-control" placeholder="e.g. CDSCO Monthly Drug Alert Bulletin" />
                </div>
              </div>
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" (click)="showBatchModal.set(false)">Cancel</button>
              <button class="btn btn-primary" (click)="saveBatch()">Create Batch Record</button>
            </div>
          </div>
        </div>
      }

      <!-- RECALL REASON MODAL -->
      @if (showRecallModal()) {
        <div class="modal-backdrop" (click)="showRecallModal.set(false)">
          <div class="modal-box" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>Issue Official Regulatory Recall / Alert Notice</h3>
              <button class="modal-close" (click)="showRecallModal.set(false)">&times;</button>
            </div>
            <div class="modal-body">
              <p>You are about to flag Batch <code>{{ selectedBatchToRecall()?.batchNumber }}</code>.</p>
              <div class="form-group">
                <label>Alert Classification *</label>
                <select [(ngModel)]="recallAlertType" class="form-control">
                  <option value="NSQ">NSQ Alert (Quality / Dissolution / Assay Failure)</option>
                  <option value="SPURIOUS">SPURIOUS Alert (Counterfeit / Falsified Manufacturer)</option>
                </select>
              </div>
              <div class="form-group">
                <label>Mandatory Public Recall / Defect Description *</label>
                <textarea rows="3" [(ngModel)]="recallReasonText" class="form-control" placeholder="Detail the chemical impurity, dissolution failure, or counterfeit packaging finding..."></textarea>
              </div>
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" (click)="showRecallModal.set(false)">Cancel</button>
              <button class="btn btn-danger" (click)="confirmRecall()">Confirm Regulatory Alert</button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .admin-page { display: flex; flex-direction: column; gap: 20px; }
    .page-header { display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 14px; }
    .page-header h1 { font-size: 1.45rem; font-weight: 800; color: #0f172a; margin-bottom: 4px; }
    .subtitle { font-size: 0.86rem; color: #64748b; margin-bottom: 0; }
    .header-actions { display: flex; gap: 10px; flex-wrap: wrap; }
    .btn-icon-svg { width: 15px; height: 15px; }

    .tab-pill-bar { display: flex; gap: 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; }
    .tab-pill-bar button {
      background: none; border: none; padding: 8px 16px; font-size: 0.88rem; font-weight: 700;
      color: #64748b; cursor: pointer; border-radius: 6px;
    }
    .tab-pill-bar button.active { background: #0284c7; color: #ffffff; }

    .action-bar-card {
      background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 16px;
      display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap;
    }
    .search-box {
      display: flex; align-items: center; gap: 10px; background: #f8fafc;
      border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 12px; flex: 1; min-width: 280px;
    }
    .search-icon { width: 16px; height: 16px; color: #94a3b8; }
    .search-input { border: none; background: transparent; outline: none; font-size: 0.88rem; width: 100%; color: #0f172a; }

    .btn-sync {
      display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px;
      background: #f0fdf4; color: #16a34a; border: 1px solid #bbf7d0; border-radius: 6px;
      font-size: 0.82rem; font-weight: 700; cursor: pointer;
    }
    .btn-sync:hover { background: #dcfce7; }

    .admin-panel-card {
      background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
    }
    .table-responsive { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 0.86rem; }
    .data-table th {
      text-align: left; padding: 10px 14px; background: #f8fafc; color: #475569;
      font-weight: 700; border-bottom: 1px solid #e2e8f0; font-size: 0.76rem;
      text-transform: uppercase; letter-spacing: 0.04em;
    }
    .data-table td { padding: 12px 14px; border-bottom: 1px solid #f1f5f9; color: #334155; vertical-align: top; }
    .batch-badge { font-family: monospace; font-weight: 700; background: #f1f5f9; padding: 3px 8px; border-radius: 4px; color: #0f172a; }
    .sub-date, .sub-category, .sub-comp, .sub-ref { font-size: 0.74rem; color: #64748b; margin-top: 2px; }
    .sub-comp { max-width: 260px; line-height: 1.25; }
    .sub-ref { max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .generic-name { font-weight: 600; color: #1e293b; }
    .strength-tag { font-size: 0.76rem; font-weight: 700; background: #f1f5f9; padding: 1px 5px; border-radius: 4px; }
    .source-tag {
      font-size: 0.72rem; font-weight: 700; background: #f0f9ff; color: #0369a1;
      padding: 2px 6px; border-radius: 4px; border: 1px solid #bae6fd; display: inline-block;
    }
    .source-cdsco { background: #eff6ff; color: #1d4ed8; border-color: #bfdbfe; }
    .status-badge {
      font-size: 0.72rem; font-weight: 800; padding: 3px 8px; border-radius: 4px; display: inline-block;
    }
    .badge-genuine { background: #dcfce7; color: #15803d; }
    .badge-nsq { background: #fee2e2; color: #b91c1c; }
    .badge-spurious { background: #7f1d1d; color: #ffffff; }
    .defect-desc { font-size: 0.78rem; color: #b91c1c; font-weight: 600; display: block; max-width: 240px; }
    .lab-desc { font-size: 0.76rem; color: #475569; }
    .text-muted { color: #94a3b8; font-size: 0.78rem; }

    .btn-table-action {
      padding: 5px 10px; font-size: 0.76rem; font-weight: 700; background: #f0f9ff;
      color: #0284c7; border: 1px solid #bae6fd; border-radius: 4px; cursor: pointer;
    }
    .btn-action-recall {
      padding: 5px 10px; font-size: 0.76rem; font-weight: 700; background: #fef2f2;
      color: #dc2626; border: 1px solid #fecaca; border-radius: 4px; cursor: pointer;
    }
    .btn-action-restore {
      padding: 5px 10px; font-size: 0.76rem; font-weight: 700; background: #f0fdf4;
      color: #16a34a; border: 1px solid #bbf7d0; border-radius: 4px; cursor: pointer;
    }

    .alert { padding: 10px 14px; border-radius: 6px; font-size: 0.84rem; }
    .alert-success { background: #dcfce7; color: #15803d; border: 1px solid #bbf7d0; }
    .alert-error { background: #fee2e2; color: #dc2626; border: 1px solid #fecaca; }

    .btn {
      padding: 8px 14px; font-weight: 700; border-radius: 6px; font-size: 0.84rem;
      cursor: pointer; border: none; text-decoration: none; display: inline-flex; align-items: center; gap: 6px;
    }
    .btn-primary { background: #0284c7; color: #ffffff; }
    .btn-secondary { background: #ffffff; color: #334155; border: 1px solid #cbd5e1; }
    .btn-danger { background: #dc2626; color: #ffffff; }
    .btn-link { background: none; border: none; color: #0284c7; font-weight: 600; cursor: pointer; text-decoration: underline; padding: 0; }
    .loading-state, .empty-state { padding: 30px; text-align: center; color: #64748b; }

    /* Modal */
    .modal-backdrop {
      position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
      background: rgba(15, 23, 42, 0.6); display: flex; align-items: center; justify-content: center;
      z-index: 100; padding: 20px; box-sizing: border-box;
    }
    .modal-box {
      background: #ffffff; border-radius: 12px; width: 100%; max-width: 540px;
      box-shadow: 0 20px 25px -5px rgba(0,0,0,0.2); overflow: hidden;
    }
    .modal-lg { max-width: 680px; }
    .modal-header {
      padding: 16px 20px; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center;
    }
    .modal-header h3 { font-size: 1.05rem; font-weight: 800; color: #0f172a; margin: 0; }
    .modal-close { background: none; border: none; font-size: 1.4rem; cursor: pointer; color: #94a3b8; }
    .modal-body { padding: 20px; max-height: 75vh; overflow-y: auto; display: flex; flex-direction: column; gap: 14px; }
    .modal-hint { font-size: 0.82rem; color: #64748b; margin-top: 0; }
    .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .form-group { display: flex; flex-direction: column; gap: 4px; }
    .form-group.full { grid-column: 1 / -1; }
    .form-group label { font-size: 0.78rem; font-weight: 700; color: #475569; }
    .form-control {
      padding: 8px 12px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 0.86rem; color: #0f172a;
    }

    .dataset-pill-group { display: flex; flex-direction: column; gap: 6px; }
    .pill-option {
      display: flex; align-items: center; gap: 8px; padding: 10px 14px; border: 1px solid #e2e8f0;
      border-radius: 6px; font-size: 0.82rem; cursor: pointer; background: #f8fafc; font-weight: 600;
    }
    .pill-option.selected { border-color: #0284c7; background: #f0f9ff; color: #0369a1; }

    .upload-dropzone-modal {
      border: 2px dashed #cbd5e1; border-radius: 8px; padding: 24px; text-align: center;
      background: #f8fafc; cursor: pointer; transition: border-color 0.15s;
    }
    .upload-dropzone-modal:hover { border-color: #0284c7; }
    .drop-icon { width: 32px; height: 32px; color: #0284c7; margin-bottom: 6px; }
    .drop-text h4 { margin: 0 0 2px 0; font-size: 0.94rem; color: #0f172a; }
    .sub-drop { margin: 0; font-size: 0.76rem; color: #64748b; }
    .drop-selected strong { display: block; font-size: 0.95rem; color: #0f172a; }
    .change-txt { display: block; font-size: 0.75rem; color: #0284c7; margin-top: 4px; }

    .template-help-row {
      display: flex; justify-content: space-between; align-items: center; font-size: 0.8rem; color: #64748b;
    }

    .import-summary-card {
      background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px;
    }
    .import-summary-card h4 { margin: 0 0 10px 0; font-size: 0.88rem; color: #0f172a; }
    .summary-stat-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
    .stat-box { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px; text-align: center; }
    .stat-box .lbl { display: block; font-size: 0.68rem; font-weight: 700; color: #64748b; }
    .stat-box .val { font-size: 1.1rem; font-weight: 800; color: #0f172a; }
    .stat-good .val { color: #16a34a; }
    .stat-info .val { color: #0284c7; }
    .stat-warn .val { color: #dc2626; }
    .summary-msg { font-size: 0.8rem; color: #334155; margin: 8px 0 0 0; }
    .error-log { margin-top: 8px; font-size: 0.76rem; color: #dc2626; max-height: 100px; overflow-y: auto; }
    .error-log ul { margin: 4px 0 0 18px; padding: 0; }

    .modal-footer {
      padding: 14px 20px; border-top: 1px solid #e2e8f0; display: flex; justify-content: flex-end; gap: 10px;
    }
    .spinner-sm {
      width: 14px; height: 14px; border: 2px solid currentColor; border-top-color: transparent;
      border-radius: 50%; display: inline-block; animation: spin 0.8s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
  `]
})
export class AdminMedicinesComponent implements OnInit {
  private readonly pharma = inject(PharmaService);

  activeTab: 'medicines' | 'batches' = 'medicines';
  searchQuery = '';
  loading = signal(true);
  syncing = signal(false);
  alertMessage = signal<string | null>(null);
  errorMessage = signal<string | null>(null);

  medicines = signal<Medicine[]>([]);
  batches = signal<MedicineBatch[]>([]);

  // Medicine Form Modal
  showMedModal = signal(false);
  editingMedId = signal<number | null>(null);
  medFormName = '';
  medFormGeneric = '';
  medFormManufacturer = '';
  medFormDosage = 'Tablet';
  medFormStrength = '100mg';
  medFormRegNum = '';
  medFormApprovalNum = '';
  medFormApprovalDate = '';
  medFormCategory = '';
  medFormComposition = '';
  medFormSourceRef = '';

  // Batch Form Modal
  showBatchModal = signal(false);
  batchMedId: number | null = null;
  batchNum = '';
  batchMfgDate = '';
  batchExpDate = '';
  batchAlertType = 'STANDARD';
  batchRecallReason = '';
  batchReportingLab = '';
  batchSourceRef = '';

  // Recall / Alert Modal
  showRecallModal = signal(false);
  selectedBatchToRecall = signal<MedicineBatch | null>(null);
  recallAlertType = 'NSQ';
  recallReasonText = '';

  // CSV Import Modal
  showImportModal = signal(false);
  importType: 'medicines' | 'batches' = 'medicines';
  selectedCsvFile: File | null = null;
  uploadingCsv = signal(false);
  importSummary = signal<ImportSummaryDto | null>(null);

  ngOnInit() {
    this.refreshData();
  }

  refreshData() {
    this.loading.set(true);
    this.pharma.getAdminMedicines().subscribe({
      next: (mList) => {
        this.medicines.set(mList || []);
        if (mList && mList.length > 0 && !this.batchMedId) {
          this.batchMedId = mList[0].id;
        }
      }
    });

    this.pharma.getAdminBatches().subscribe({
      next: (bList) => {
        this.batches.set(bList || []);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  get filteredMedicines(): Medicine[] {
    const q = this.searchQuery.trim().toLowerCase();
    if (!q) return this.medicines();
    return this.medicines().filter(m =>
      m.name?.toLowerCase().includes(q) ||
      m.genericName?.toLowerCase().includes(q) ||
      m.manufacturer?.toLowerCase().includes(q) ||
      m.registrationNumber?.toLowerCase().includes(q) ||
      m.approvalNumber?.toLowerCase().includes(q) ||
      m.composition?.toLowerCase().includes(q)
    );
  }

  get filteredBatches(): MedicineBatch[] {
    const q = this.searchQuery.trim().toLowerCase();
    if (!q) return this.batches();
    return this.batches().filter(b =>
      b.batchNumber?.toLowerCase().includes(q) ||
      this.getMedicineName(b)?.toLowerCase().includes(q) ||
      b.recallReason?.toLowerCase().includes(q) ||
      b.reportingLab?.toLowerCase().includes(q)
    );
  }

  getMedicineName(b: any): string {
    if (b.medicine?.name) return b.medicine.name;
    const found = this.medicines().find(m => m.id === (b.medicine?.id || b.medicineId));
    return found ? found.name : 'Unknown Medicine';
  }

  // --- MEDICINE CRUD ---
  openAddMedicineModal() {
    this.editingMedId.set(null);
    this.medFormName = '';
    this.medFormGeneric = '';
    this.medFormManufacturer = '';
    this.medFormDosage = 'Tablet';
    this.medFormStrength = '100mg';
    this.medFormRegNum = '';
    this.medFormApprovalNum = '';
    this.medFormApprovalDate = '';
    this.medFormCategory = '';
    this.medFormComposition = '';
    this.medFormSourceRef = '';
    this.showMedModal.set(true);
  }

  openEditMedicineModal(m: Medicine) {
    this.editingMedId.set(m.id);
    this.medFormName = m.name;
    this.medFormGeneric = m.genericName || '';
    this.medFormManufacturer = m.manufacturer;
    this.medFormDosage = m.dosageForm || 'Tablet';
    this.medFormStrength = m.strength || '100mg';
    this.medFormRegNum = m.registrationNumber || '';
    this.medFormApprovalNum = m.approvalNumber || '';
    this.medFormApprovalDate = m.approvalDate || '';
    this.medFormCategory = m.category || '';
    this.medFormComposition = m.composition || '';
    this.medFormSourceRef = m.sourceReference || '';
    this.showMedModal.set(true);
  }

  closeMedModal() {
    this.showMedModal.set(false);
  }

  saveMedicine() {
    if (!this.medFormName || !this.medFormManufacturer) {
      this.errorMessage.set('Medicine name and manufacturer are required.');
      return;
    }
    const payload = {
      name: this.medFormName,
      genericName: this.medFormGeneric,
      manufacturer: this.medFormManufacturer,
      dosageForm: this.medFormDosage,
      strength: this.medFormStrength,
      registrationNumber: this.medFormRegNum,
      approvalNumber: this.medFormApprovalNum,
      approvalDate: this.medFormApprovalDate,
      category: this.medFormCategory,
      composition: this.medFormComposition,
      sourceReference: this.medFormSourceRef,
      dataSource: 'CDSCO SUGAM Official Registry'
    };

    if (this.editingMedId()) {
      this.pharma.updateMedicine(this.editingMedId()!, payload).subscribe({
        next: () => {
          this.alertMessage.set(`Medicine '${payload.name}' updated successfully in database.`);
          this.closeMedModal();
          this.refreshData();
        },
        error: (err: any) => this.errorMessage.set(err.error?.message || 'Failed to update medicine.')
      });
    } else {
      this.pharma.createMedicine(payload).subscribe({
        next: () => {
          this.alertMessage.set(`New medicine '${payload.name}' registered successfully.`);
          this.closeMedModal();
          this.refreshData();
        },
        error: (err: any) => this.errorMessage.set(err.error?.message || 'Failed to register medicine.')
      });
    }
  }

  // --- BATCH CRUD ---
  openAddBatchModal() {
    this.batchNum = '';
    this.batchMfgDate = '';
    this.batchExpDate = '';
    this.batchAlertType = 'STANDARD';
    this.batchRecallReason = '';
    this.batchReportingLab = '';
    this.batchSourceRef = '';
    this.showBatchModal.set(true);
  }

  saveBatch() {
    if (!this.batchMedId || !this.batchNum || !this.batchMfgDate || !this.batchExpDate) {
      this.errorMessage.set('All required batch fields must be supplied.');
      return;
    }
    const isAlert = this.batchAlertType === 'NSQ' || this.batchAlertType === 'SPURIOUS';
    const payload = {
      medicineId: this.batchMedId,
      batchNumber: this.batchNum,
      manufacturingDate: this.batchMfgDate,
      expiryDate: this.batchExpDate,
      isRecalled: isAlert,
      alertType: this.batchAlertType,
      recallReason: isAlert ? this.batchRecallReason : null,
      reportingLab: this.batchReportingLab,
      sourceReference: this.batchSourceRef
    };

    this.pharma.createBatch(payload).subscribe({
      next: () => {
        this.alertMessage.set(`Batch '${payload.batchNumber}' successfully registered in database.`);
        this.showBatchModal.set(false);
        this.refreshData();
      },
      error: (err) => this.errorMessage.set(err.error?.message || 'Failed to create batch.')
    });
  }

  promptRecall(b: MedicineBatch) {
    this.selectedBatchToRecall.set(b);
    this.recallAlertType = 'NSQ';
    this.recallReasonText = '';
    this.showRecallModal.set(true);
  }

  confirmRecall() {
    const b = this.selectedBatchToRecall();
    if (!b) return;
    if (!this.recallReasonText) {
      this.errorMessage.set('Alert / recall justification is required.');
      return;
    }
    this.toggleRecall(b, true, this.recallReasonText, this.recallAlertType);
    this.showRecallModal.set(false);
  }

  toggleRecall(b: MedicineBatch, isRecalled: boolean, reason?: string, alertType?: string) {
    this.pharma.toggleRecall(b.id, isRecalled, reason).subscribe({
      next: () => {
        this.alertMessage.set(`Quality status updated for batch '${b.batchNumber}'.`);
        this.refreshData();
      },
      error: (err) => this.errorMessage.set(err.error?.message || 'Failed to update alert status.')
    });
  }

  // --- CSV IMPORT & TEMPLATES ---
  openImportModal() {
    this.selectedCsvFile = null;
    this.importSummary.set(null);
    this.showImportModal.set(true);
  }

  closeImportModal() {
    this.showImportModal.set(false);
    this.selectedCsvFile = null;
    this.importSummary.set(null);
  }

  onCsvFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.selectedCsvFile = input.files[0];
      this.importSummary.set(null);
    }
  }

  uploadCsv() {
    if (!this.selectedCsvFile) return;
    this.uploadingCsv.set(true);
    this.pharma.importMedicinesCsv(this.selectedCsvFile, this.importType).subscribe({
      next: (summary) => {
        this.uploadingCsv.set(false);
        this.importSummary.set(summary);
        this.alertMessage.set(`Import completed: ${summary.message}`);
        this.refreshData();
      },
      error: (err) => {
        this.uploadingCsv.set(false);
        this.errorMessage.set(err.error?.message || 'Failed to import CSV dataset.');
      }
    });
  }

  downloadTemplate() {
    this.pharma.downloadCsvTemplate(this.importType).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = this.importType === 'batches' ? 'cdsco_batches_template.csv' : 'cdsco_medicines_template.csv';
        a.click();
        window.URL.revokeObjectURL(url);
      },
      error: () => this.errorMessage.set('Failed to download CSV template.')
    });
  }

  syncCdscoRecords() {
    this.syncing.set(true);
    this.pharma.seedCdscoData().subscribe({
      next: (res) => {
        this.syncing.set(false);
        this.alertMessage.set(`CDSCO reference dataset synchronized: ${res.totalMedicines} medicines and ${res.totalBatches} batches active in database.`);
        this.refreshData();
      },
      error: (err) => {
        this.syncing.set(false);
        this.errorMessage.set(err.error?.message || 'Failed to sync CDSCO records.');
      }
    });
  }
}
