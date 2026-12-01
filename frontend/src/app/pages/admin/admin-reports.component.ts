import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PharmaService, SuspiciousReport } from '../../services/pharma.service';

@Component({
  selector: 'app-admin-reports',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="admin-page">
      <div class="page-header">
        <div>
          <h1>Suspicious Packaging &amp; Counterfeit Reports</h1>
          <p class="subtitle">Adverse complaints, counterfeit alerts, and pharmacy distribution anomalies submitted by users.</p>
        </div>
        <div class="header-metrics">
          <div class="metric-pill">
            <span class="m-val text-red">{{ getPendingCount() }}</span>
            <span class="m-lbl">Pending Review</span>
          </div>
          <div class="metric-pill">
            <span class="m-val">{{ reports().length }}</span>
            <span class="m-lbl">Total Filed</span>
          </div>
        </div>
      </div>

      <!-- FILTER & SEARCH BAR -->
      <div class="action-bar-card">
        <div class="search-box">
          <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input
            type="text"
            [(ngModel)]="searchQuery"
            placeholder="Search by reported batch number, medicine title, or pharmacy location..."
            class="search-input"
          />
        </div>
        <div class="filter-pills">
          <button [class.active]="statusFilter === 'ALL'" (click)="statusFilter = 'ALL'">All ({{ reports().length }})</button>
          <button [class.active]="statusFilter === 'PENDING_REVIEW'" (click)="statusFilter = 'PENDING_REVIEW'">Pending Review</button>
          <button [class.active]="statusFilter === 'INVESTIGATING'" (click)="statusFilter = 'INVESTIGATING'">Under Investigation</button>
          <button [class.active]="statusFilter === 'RESOLVED'" (click)="statusFilter = 'RESOLVED'">Resolved</button>
          <button [class.active]="statusFilter === 'DISMISSED'" (click)="statusFilter = 'DISMISSED'">Dismissed</button>
        </div>
      </div>

      @if (alertMessage()) {
        <div class="alert alert-success">
          <span>{{ alertMessage() }}</span>
        </div>
      }

      <!-- REPORTS TABLE -->
      <section class="admin-panel-card">
        @if (loading()) {
          <div class="loading-state">Loading complaints from database...</div>
        } @else if (filteredReports.length === 0) {
          <div class="empty-state">No suspicious reports found matching your filter criteria.</div>
        } @else {
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Report #</th>
                  <th>Medicine Name</th>
                  <th>Suspect Batch</th>
                  <th>Purchase / Pharmacy Location</th>
                  <th>Reported Date</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                @for (r of filteredReports; track r.id) {
                  <tr>
                    <td><code>#{{ r.id }}</code></td>
                    <td><strong>{{ r.medicineName }}</strong></td>
                    <td><span class="batch-badge font-bold">{{ r.batchNumber }}</span></td>
                    <td>{{ r.purchaseLocation || 'Unspecified Depot' }}</td>
                    <td>{{ formatDateTime(r.reportedAt) }}</td>
                    <td>
                      <span class="status-badge" [ngClass]="getReportStatusClass(r.status)">
                        {{ r.status }}
                      </span>
                    </td>
                    <td>
                      <button class="btn-table-action" (click)="openReportModal(r)">Triage</button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>

      <!-- REPORT REVIEW MODAL -->
      @if (selectedReport()) {
        <div class="modal-backdrop" (click)="closeReportModal()">
          <div class="modal-box" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>Triage Counterfeit Report #{{ selectedReport()?.id }}</h3>
              <button class="modal-close" (click)="closeReportModal()">&times;</button>
            </div>
            <div class="modal-body">
              <div class="report-meta-grid">
                <div><label>Medicine Name:</label> <strong>{{ selectedReport()?.medicineName }}</strong></div>
                <div><label>Suspect Batch:</label> <code>{{ selectedReport()?.batchNumber }}</code></div>
                <div><label>Purchase Location:</label> <span>{{ selectedReport()?.purchaseLocation || 'N/A' }}</span></div>
                <div><label>Reported Date:</label> <span>{{ formatDateTime(selectedReport()?.reportedAt) }}</span></div>
              </div>

              <div class="complaint-desc-box">
                <h4>Consumer / Clinician Description</h4>
                <p>{{ selectedReport()?.issueDescription }}</p>
              </div>

              <div class="triage-controls">
                <h4>Update Investigation Status</h4>
                <div class="form-group">
                  <label>Regulatory Status</label>
                  <select [(ngModel)]="newStatus" class="form-control">
                    <option value="PENDING_REVIEW">PENDING_REVIEW</option>
                    <option value="INVESTIGATING">INVESTIGATING</option>
                    <option value="RESOLVED">RESOLVED (Counterfeit Action Taken)</option>
                    <option value="DISMISSED">DISMISSED (False Alarm)</option>
                  </select>
                </div>
                <div class="form-group">
                  <label>Official Administration Notes</label>
                  <textarea rows="3" [(ngModel)]="adminNotes" class="form-control" placeholder="Record investigation findings, inspector contact, or laboratory test results..."></textarea>
                </div>
              </div>
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" (click)="closeReportModal()">Close</button>
              <button class="btn btn-primary" (click)="saveReportStatus()">Save Status &amp; Notes</button>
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
    .header-metrics { display: flex; gap: 12px; }
    .metric-pill {
      background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px;
      padding: 8px 16px; display: flex; flex-direction: column; align-items: center;
    }
    .m-val { font-size: 1.25rem; font-weight: 800; color: #0f172a; line-height: 1.1; }
    .m-lbl { font-size: 0.7rem; font-weight: 700; color: #64748b; text-transform: uppercase; }
    .text-red { color: #dc2626 !important; }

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
    .data-table td { padding: 12px 14px; border-bottom: 1px solid #f1f5f9; color: #334155; }
    .batch-badge { font-family: monospace; font-weight: 700; background: #f1f5f9; padding: 3px 8px; border-radius: 4px; color: #0f172a; }
    .status-badge {
      font-size: 0.72rem; font-weight: 800; padding: 3px 8px; border-radius: 4px; display: inline-block;
    }
    .badge-pending { background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; }
    .badge-investigating { background: #fef9c3; color: #854d0e; border: 1px solid #fde047; }
    .badge-resolved { background: #dcfce7; color: #15803d; border: 1px solid #bbf7d0; }
    .badge-dismissed { background: #f1f5f9; color: #64748b; }
    .btn-table-action {
      padding: 5px 10px; font-size: 0.76rem; font-weight: 700; background: #f0f9ff;
      color: #0284c7; border: 1px solid #bae6fd; border-radius: 4px; cursor: pointer;
    }
    .btn-table-action:hover { background: #e0f2fe; }

    .alert { padding: 10px 14px; border-radius: 6px; font-size: 0.84rem; }
    .alert-success { background: #dcfce7; color: #15803d; border: 1px solid #bbf7d0; }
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
    .modal-header {
      padding: 16px 20px; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center;
    }
    .modal-header h3 { font-size: 1.05rem; font-weight: 800; color: #0f172a; margin: 0; }
    .modal-close { background: none; border: none; font-size: 1.4rem; cursor: pointer; color: #94a3b8; }
    .modal-body { padding: 20px; max-height: 75vh; overflow-y: auto; display: flex; flex-direction: column; gap: 14px; }
    .report-meta-grid {
      display: grid; grid-template-columns: 1fr 1fr; gap: 10px; padding-bottom: 12px;
      border-bottom: 1px solid #e2e8f0; font-size: 0.84rem;
    }
    .report-meta-grid label { color: #64748b; font-weight: 600; display: block; font-size: 0.72rem; }
    .complaint-desc-box {
      background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; font-size: 0.84rem;
    }
    .complaint-desc-box h4 { font-size: 0.86rem; margin-bottom: 4px; color: #0f172a; font-weight: 700; }
    .triage-controls { display: flex; flex-direction: column; gap: 10px; }
    .triage-controls h4 { font-size: 0.86rem; font-weight: 700; color: #0f172a; margin: 0; }
    .form-group { display: flex; flex-direction: column; gap: 4px; }
    .form-group label { font-size: 0.76rem; font-weight: 700; color: #475569; }
    .form-control {
      padding: 8px 12px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 0.86rem; color: #0f172a;
    }
    .modal-footer { padding: 12px 20px; border-top: 1px solid #e2e8f0; display: flex; justify-content: flex-end; gap: 10px; }
    .btn { padding: 7px 14px; border-radius: 6px; font-size: 0.84rem; font-weight: 700; cursor: pointer; border: none; }
    .btn-primary { background: #0284c7; color: #ffffff; }
    .btn-secondary { background: #ffffff; color: #334155; border: 1px solid #cbd5e1; }
  `]
})
export class AdminReportsComponent implements OnInit {
  private readonly pharma = inject(PharmaService);

  reports = signal<SuspiciousReport[]>([]);
  loading = signal(true);
  searchQuery = '';
  statusFilter = 'ALL';
  alertMessage = signal<string | null>(null);

  selectedReport = signal<SuspiciousReport | null>(null);
  newStatus = 'INVESTIGATING';
  adminNotes = '';

  ngOnInit() {
    this.loadReports();
  }

  loadReports() {
    this.loading.set(true);
    this.pharma.getAdminReports().subscribe({
      next: (list) => {
        this.reports.set(list || []);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  get filteredReports(): SuspiciousReport[] {
    const q = this.searchQuery.trim().toLowerCase();
    const st = this.statusFilter;

    return this.reports().filter(r => {
      const matchQ = !q || (
        r.medicineName?.toLowerCase().includes(q) ||
        r.batchNumber?.toLowerCase().includes(q) ||
        r.purchaseLocation?.toLowerCase().includes(q)
      );
      const matchSt = st === 'ALL' || r.status === st;
      return matchQ && matchSt;
    });
  }

  getPendingCount(): number {
    return this.reports().filter(r => r.status === 'PENDING_REVIEW').length;
  }

  getReportStatusClass(st: string): string {
    switch (st) {
      case 'PENDING_REVIEW': return 'badge-pending';
      case 'INVESTIGATING': return 'badge-investigating';
      case 'RESOLVED': return 'badge-resolved';
      default: return 'badge-dismissed';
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

  openReportModal(r: SuspiciousReport) {
    this.selectedReport.set(r);
    this.newStatus = r.status || 'INVESTIGATING';
    this.adminNotes = r.adminNotes || '';
  }

  closeReportModal() {
    this.selectedReport.set(null);
  }

  saveReportStatus() {
    const r = this.selectedReport();
    if (!r) return;

    this.pharma.updateReportStatus(r.id, this.newStatus, this.adminNotes).subscribe({
      next: () => {
        this.alertMessage.set(`Report #${r.id} updated to '${this.newStatus}'.`);
        this.closeReportModal();
        this.loadReports();
      }
    });
  }
}
