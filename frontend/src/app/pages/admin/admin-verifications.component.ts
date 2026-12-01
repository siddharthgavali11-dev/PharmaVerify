import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PharmaService, ScanRecord } from '../../services/pharma.service';

@Component({
  selector: 'app-admin-verifications',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="admin-page">
      <div class="page-header">
        <div>
          <h1>Medicine Verification Audit Trail</h1>
          <p class="subtitle">Complete centralized log of packaging verifications, vision inspections, and registry verdicts.</p>
        </div>
        <div class="header-stat">
          <span class="stat-count">{{ scans().length }}</span>
          <span class="stat-lbl">Total Recorded Queries</span>
        </div>
      </div>

      <!-- FILTERS & SEARCH -->
      <div class="action-bar-card">
        <div class="search-box">
          <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input
            type="text"
            [(ngModel)]="searchQuery"
            placeholder="Search by medicine name, batch number, or user email..."
            class="search-input"
          />
        </div>
        <div class="filter-pills">
          <button [class.active]="statusFilter === 'ALL'" (click)="statusFilter = 'ALL'">All ({{ scans().length }})</button>
          <button [class.active]="statusFilter === 'GENUINE_VALID'" (click)="statusFilter = 'GENUINE_VALID'">Genuine</button>
          <button [class.active]="statusFilter === 'EXPIRED'" (click)="statusFilter = 'EXPIRED'">Expired</button>
          <button [class.active]="statusFilter === 'RECALLED'" (click)="statusFilter = 'RECALLED'">Recalled</button>
          <button [class.active]="statusFilter === 'MISMATCH_SUSPECT'" (click)="statusFilter = 'MISMATCH_SUSPECT'">Suspect</button>
          <button [class.active]="statusFilter === 'UNKNOWN_UNREGISTERED'" (click)="statusFilter = 'UNKNOWN_UNREGISTERED'">Unregistered</button>
        </div>
      </div>

      <!-- VERIFICATIONS TABLE -->
      <section class="admin-panel-card">
        @if (loading()) {
          <div class="loading-state">Loading verification records from database...</div>
        } @else if (filteredScans.length === 0) {
          <div class="empty-state">No verification records found matching your filters.</div>
        } @else {
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Scan #</th>
                  <th>Medicine Name</th>
                  <th>Batch / Lot</th>
                  <th>Manufacturer</th>
                  <th>Verified By</th>
                  <th>Safety Verdict</th>
                  <th>Scanned Date</th>
                  <th>Inspection</th>
                </tr>
              </thead>
              <tbody>
                @for (scan of filteredScans; track scan.id) {
                  <tr>
                    <td><code>#{{ scan.id }}</code></td>
                    <td><strong>{{ scan.medicineName || 'Unidentified' }}</strong></td>
                    <td><span class="batch-badge">{{ scan.batchNumber }}</span></td>
                    <td>{{ scan.manufacturer || '—' }}</td>
                    <td>
                      <span class="user-email-pill">
                        {{ scan.user?.email || 'System / Guest' }}
                      </span>
                    </td>
                    <td>
                      <span class="status-badge" [ngClass]="getStatusBadgeClass(scan.status)">
                        {{ getStatusLabel(scan.status) }}
                      </span>
                    </td>
                    <td>{{ formatDateTime(scan.scannedAt) }}</td>
                    <td>
                      <button class="btn-table-action" (click)="openDetail(scan)">Inspect</button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>

      <!-- DETAIL MODAL -->
      @if (selectedScan()) {
        <div class="modal-backdrop" (click)="closeDetail()">
          <div class="modal-box modal-lg" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>Verification Record #{{ selectedScan()?.id }} – Complete Details</h3>
              <button class="modal-close" (click)="closeDetail()">&times;</button>
            </div>
            <div class="modal-body">
              <div class="detail-summary-strip">
                <div>
                  <span class="d-label">Medicine Title</span>
                  <strong class="d-val">{{ selectedScan()?.medicineName }}</strong>
                </div>
                <div>
                  <span class="d-label">Batch Code</span>
                  <code class="d-val">{{ selectedScan()?.batchNumber }}</code>
                </div>
                <div>
                  <span class="d-label">Safety Status</span>
                  <span class="status-badge" [ngClass]="getStatusBadgeClass(selectedScan()?.status || '')">
                    {{ getStatusLabel(selectedScan()?.status || '') }}
                  </span>
                </div>
                <div>
                  <span class="d-label">Timestamp</span>
                  <span class="d-val">{{ formatDateTime(selectedScan()?.scannedAt) }}</span>
                </div>
              </div>

              <div class="detail-grid">
                <div class="detail-col">
                  <h4>Pharmaceutical Packaging Registry Data</h4>
                  <div class="meta-rows">
                    <div class="m-row"><span>Manufacturer:</span> <strong>{{ selectedScan()?.manufacturer || 'N/A' }}</strong></div>
                    <div class="m-row"><span>Manufacturing Date:</span> <strong>{{ selectedScan()?.mfgDate || 'N/A' }}</strong></div>
                    <div class="m-row"><span>Expiry Date:</span> <strong>{{ selectedScan()?.expiryDate || 'N/A' }}</strong></div>
                    <div class="m-row"><span>Verified Clinician:</span> <strong>{{ selectedScan()?.user?.email || 'Authenticated User' }}</strong></div>
                    <div class="m-row"><span>Image Filename:</span> <code>{{ selectedScan()?.imageFileName || 'Direct Input / Sample' }}</code></div>
                  </div>
                </div>

                <div class="detail-col">
                  <h4>Computer Vision &amp; OCR Telemetry</h4>
                  <div class="meta-rows">
                    <div class="m-row"><span>Vision Engine:</span> <code>{{ selectedScan()?.ocrEngine || 'RapidOCR ONNX Engine' }}</code></div>
                    <div class="m-row"><span>OCR Confidence:</span> <strong>{{ ((selectedScan()?.ocrConfidence || 0) * 100).toFixed(0) }}%</strong></div>
                    <div class="m-row"><span>Authentic Flag:</span> <span [class.text-green]="selectedScan()?.authentic" [class.text-red]="!selectedScan()?.authentic">{{ selectedScan()?.authentic ? 'TRUE' : 'FALSE' }}</span></div>
                  </div>
                </div>
              </div>

              <div class="safety-box">
                <h4>Clinical Safety Verdict</h4>
                <p><strong>{{ selectedScan()?.headline }}</strong></p>
                <p>{{ selectedScan()?.details }}</p>
                @if (selectedScan()?.warning) {
                  <div class="warning-alert">
                    <strong>Regulatory Warning:</strong> {{ selectedScan()?.warning }}
                  </div>
                }
                @if (selectedScan()?.recallReason) {
                  <div class="recall-alert">
                    <strong>Official Recall Reason:</strong> {{ selectedScan()?.recallReason }}
                  </div>
                }
              </div>

              @if (selectedScan()?.rawOcrText) {
                <div class="raw-text-box">
                  <h4>Extracted Optical Text from Packaging</h4>
                  <pre class="raw-ocr-pre">{{ selectedScan()?.rawOcrText }}</pre>
                </div>
              }
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" (click)="closeDetail()">Close</button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .admin-page { display: flex; flex-direction: column; gap: 20px; }
    .page-header { display: flex; justify-content: space-between; align-items: flex-start; }
    .page-header h1 { font-size: 1.45rem; font-weight: 800; color: #0f172a; margin-bottom: 4px; }
    .subtitle { font-size: 0.86rem; color: #64748b; margin-bottom: 0; }
    .header-stat {
      background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px;
      padding: 8px 16px; display: flex; flex-direction: column; align-items: center;
    }
    .stat-count { font-size: 1.25rem; font-weight: 800; color: #0284c7; line-height: 1.1; }
    .stat-lbl { font-size: 0.7rem; font-weight: 700; color: #64748b; text-transform: uppercase; }

    .action-bar-card {
      background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px;
      padding: 14px 18px; display: flex; flex-direction: column; gap: 12px;
    }
    .search-box {
      display: flex; align-items: center; gap: 10px; background: #f8fafc;
      border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 12px;
    }
    .search-icon { width: 16px; height: 16px; color: #94a3b8; }
    .search-input { border: none; background: transparent; outline: none; font-size: 0.88rem; width: 100%; color: #0f172a; }
    .filter-pills { display: flex; gap: 6px; flex-wrap: wrap; }
    .filter-pills button {
      background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 20px;
      padding: 4px 12px; font-size: 0.78rem; font-weight: 700; color: #475569; cursor: pointer;
    }
    .filter-pills button:hover { background: #e2e8f0; }
    .filter-pills button.active { background: #0284c7; color: #ffffff; border-color: #0284c7; }

    .admin-panel-card {
      background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px;
      padding: 20px; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
    }
    .table-responsive { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 0.86rem; }
    .data-table th {
      text-align: left; padding: 10px 14px; background: #f8fafc; color: #475569;
      font-weight: 700; border-bottom: 1px solid #e2e8f0; font-size: 0.76rem;
      text-transform: uppercase; letter-spacing: 0.04em;
    }
    .data-table td { padding: 12px 14px; border-bottom: 1px solid #f1f5f9; color: #334155; }
    .batch-badge { font-family: monospace; font-weight: 700; background: #f1f5f9; padding: 3px 8px; border-radius: 4px; color: #0f172a; }
    .user-email-pill { font-size: 0.78rem; color: #64748b; font-family: monospace; }
    .status-badge {
      font-size: 0.72rem; font-weight: 800; padding: 3px 8px; border-radius: 4px;
      display: inline-block; text-transform: uppercase; letter-spacing: 0.03em;
    }
    .badge-genuine { background: #dcfce7; color: #15803d; }
    .badge-expired { background: #ffedd5; color: #c2410c; }
    .badge-recalled { background: #fef2f2; color: #b91c1c; }
    .badge-suspect { background: #fef08a; color: #854d0e; }
    .badge-unknown { background: #f1f5f9; color: #64748b; }
    .btn-table-action {
      padding: 5px 10px; font-size: 0.76rem; font-weight: 700; background: #f0f9ff;
      color: #0284c7; border: 1px solid #bae6fd; border-radius: 4px; cursor: pointer;
    }
    .btn-table-action:hover { background: #e0f2fe; }
    .loading-state, .empty-state { padding: 30px; text-align: center; color: #64748b; }
    .text-green { color: #16a34a; font-weight: 700; }
    .text-red { color: #dc2626; font-weight: 700; }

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
    .modal-body { padding: 20px; max-height: 75vh; overflow-y: auto; display: flex; flex-direction: column; gap: 16px; }
    .detail-summary-strip {
      display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px;
      padding: 14px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;
    }
    .d-label { font-size: 0.7rem; color: #64748b; font-weight: 700; text-transform: uppercase; display: block; }
    .d-val { font-size: 0.86rem; color: #0f172a; }
    .detail-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .detail-col h4 { font-size: 0.86rem; font-weight: 800; color: #0f172a; margin-bottom: 8px; }
    .meta-rows { display: flex; flex-direction: column; gap: 6px; font-size: 0.82rem; }
    .m-row { display: flex; justify-content: space-between; }
    .m-row span { color: #64748b; }
    .safety-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; font-size: 0.84rem; }
    .safety-box h4 { font-size: 0.88rem; font-weight: 800; margin-bottom: 6px; }
    .warning-alert { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 8px 12px; border-radius: 6px; margin-top: 8px; }
    .recall-alert { background: #fff1f2; border: 1px solid #ffe4e6; color: #be123c; padding: 8px 12px; border-radius: 6px; margin-top: 8px; }
    .raw-text-box { background: #0f172a; color: #e2e8f0; border-radius: 8px; padding: 12px; font-size: 0.8rem; }
    .raw-text-box h4 { font-size: 0.78rem; text-transform: uppercase; color: #94a3b8; margin-bottom: 6px; }
    .raw-ocr-pre { margin: 0; font-family: monospace; white-space: pre-wrap; font-size: 0.78rem; color: #38bdf8; }
    .modal-footer { padding: 12px 20px; border-top: 1px solid #e2e8f0; display: flex; justify-content: flex-end; }
    .btn-secondary { background: #ffffff; color: #334155; border: 1px solid #cbd5e1; padding: 7px 14px; border-radius: 6px; font-weight: 700; cursor: pointer; }
  `]
})
export class AdminVerificationsComponent implements OnInit {
  private readonly pharma = inject(PharmaService);

  scans = signal<ScanRecord[]>([]);
  loading = signal(true);
  searchQuery = '';
  statusFilter = 'ALL';
  selectedScan = signal<ScanRecord | null>(null);

  ngOnInit() {
    this.loadVerifications();
  }

  loadVerifications() {
    this.loading.set(true);
    this.pharma.getAdminVerifications().subscribe({
      next: (list) => {
        this.scans.set(list || []);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  get filteredScans(): ScanRecord[] {
    const q = this.searchQuery.trim().toLowerCase();
    const st = this.statusFilter;

    return this.scans().filter(s => {
      const matchQ = !q || (
        (s.medicineName && s.medicineName.toLowerCase().includes(q)) ||
        (s.batchNumber && s.batchNumber.toLowerCase().includes(q)) ||
        (s.user?.email && s.user.email.toLowerCase().includes(q))
      );
      const matchSt = st === 'ALL' || s.status === st;
      return matchQ && matchSt;
    });
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case 'GENUINE_VALID': return 'Genuine';
      case 'EXPIRED': return 'Expired';
      case 'RECALLED': return 'Recalled';
      case 'MISMATCH_SUSPECT': return 'Suspect';
      case 'UNKNOWN_UNREGISTERED': return 'Unregistered';
      default: return status || 'Unknown';
    }
  }

  getStatusBadgeClass(status: string): string {
    switch (status) {
      case 'GENUINE_VALID': return 'badge-genuine';
      case 'EXPIRED': return 'badge-expired';
      case 'RECALLED': return 'badge-recalled';
      case 'MISMATCH_SUSPECT': return 'badge-suspect';
      case 'UNKNOWN_UNREGISTERED': return 'badge-unknown';
      default: return 'badge-unknown';
    }
  }

  formatDateTime(iso?: string): string {
    if (!iso) return 'N/A';
    try {
      const d = new Date(iso);
      return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return iso;
    }
  }

  openDetail(s: ScanRecord) {
    this.selectedScan.set(s);
  }

  closeDetail() {
    this.selectedScan.set(null);
  }
}
