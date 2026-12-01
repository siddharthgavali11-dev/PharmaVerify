import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { PharmaService, ScanRecord } from '../../services/pharma.service';

@Component({
  selector: 'app-admin-overview',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="admin-page">
      <div class="page-header">
        <div>
          <h1>Platform Administration Overview</h1>
          <p class="subtitle">Real-time medicine registry management, scan metrics, and screening surveillance.</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-secondary btn-sm" (click)="loadStats()">
            <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="23 4 23 10 17 10"></polyline>
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
            </svg>
            Refresh Metrics
          </button>
        </div>
      </div>

      <!-- KEY METRIC SUMMARY CARDS -->
      <section class="summary-cards-grid">
        <div class="kpi-card">
          <div class="kpi-icon-box blue-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
              <circle cx="9" cy="7" r="4"></circle>
            </svg>
          </div>
          <div class="kpi-data">
            <span class="kpi-number">{{ stats()?.totalUsers ?? 0 }}</span>
            <span class="kpi-label">Registered Users</span>
          </div>
          <a routerLink="/admin/users" class="kpi-link">View Users &rarr;</a>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon-box navy-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
              <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
            </svg>
          </div>
          <div class="kpi-data">
            <span class="kpi-number">{{ stats()?.totalMedicines ?? 0 }}</span>
            <span class="kpi-label">Medicines in Registry</span>
          </div>
          <a routerLink="/admin/medicines" class="kpi-link">Manage Registry &rarr;</a>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon-box cyan-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14 2 14 8 20 8"></polyline>
            </svg>
          </div>
          <div class="kpi-data">
            <span class="kpi-number">{{ stats()?.totalScans ?? 0 }}</span>
            <span class="kpi-label">Total Verification Scans</span>
          </div>
          <a routerLink="/admin/verifications" class="kpi-link">All Records &rarr;</a>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon-box green-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
              <polyline points="22 4 12 14.01 9 11.01"></polyline>
            </svg>
          </div>
          <div class="kpi-data">
            <span class="kpi-number text-green">{{ stats()?.genuineResults ?? 0 }}</span>
            <span class="kpi-label">Genuine Results</span>
          </div>
          <span class="kpi-sub">{{ getGenuinePercent() }}% of total</span>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon-box red-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"></polygon>
              <line x1="12" y1="8" x2="12" y2="12"></line>
              <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
          </div>
          <div class="kpi-data">
            <span class="kpi-number text-red">{{ stats()?.suspiciousResults ?? 0 }}</span>
            <span class="kpi-label">Suspicious Results</span>
          </div>
          <a routerLink="/admin/reports" class="kpi-link text-red">Investigate &rarr;</a>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon-box orange-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"></circle>
              <polyline points="12 6 12 12 16 14"></polyline>
            </svg>
          </div>
          <div class="kpi-data">
            <span class="kpi-number text-orange">{{ stats()?.expiredResults ?? 0 }}</span>
            <span class="kpi-label">Expired Medicines</span>
          </div>
          <span class="kpi-sub">Interception rate: active</span>
        </div>
      </section>

      <!-- RECENT ACTIVITY TABLE SECTION -->
      <section class="admin-panel-card">
        <div class="panel-header">
          <div>
            <h3>Recent Verification Activity</h3>
            <p class="panel-sub">Live audit trail of packaging queries performed across hospitals, pharmacies, and consumers.</p>
          </div>
          <a routerLink="/admin/verifications" class="btn btn-secondary btn-sm">View All Records &rarr;</a>
        </div>

        @if (loading()) {
          <div class="loading-state">Loading registry records...</div>
        } @else if (recentActivity().length === 0) {
          <div class="empty-state">No verification activity recorded yet.</div>
        } @else {
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Scan ID</th>
                  <th>Medicine Name</th>
                  <th>Batch / Lot</th>
                  <th>Verification Status</th>
                  <th>Date &amp; Time</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                @for (item of recentActivity(); track item.id) {
                  <tr>
                    <td><code>#{{ item.id }}</code></td>
                    <td><strong>{{ item.medicineName }}</strong></td>
                    <td><span class="batch-badge">{{ item.batchNumber }}</span></td>
                    <td>
                      <span class="status-badge" [ngClass]="getStatusBadgeClass(item.status)">
                        {{ getStatusLabel(item.status) }}
                      </span>
                    </td>
                    <td>{{ formatDateTime(item.scannedAt) }}</td>
                    <td>
                      <button class="btn-table-action" (click)="openDetail(item)">View Details</button>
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
          <div class="modal-box" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>Verification Record #{{ selectedScan()?.id }}</h3>
              <button class="modal-close" (click)="closeDetail()">&times;</button>
            </div>
            <div class="modal-body">
              <div class="record-meta-grid">
                <div><label>Medicine Name:</label> <span>{{ selectedScan()?.medicineName }}</span></div>
                <div><label>Batch Number:</label> <code>{{ selectedScan()?.batchNumber }}</code></div>
                <div><label>Manufacturer:</label> <span>{{ selectedScan()?.manufacturer || 'N/A' }}</span></div>
                <div><label>Status:</label> <span class="status-badge" [ngClass]="getStatusBadgeClass(selectedScan()?.status || '')">{{ getStatusLabel(selectedScan()?.status || '') }}</span></div>
                <div><label>Expiry Date:</label> <span>{{ selectedScan()?.expiryDate || 'N/A' }}</span></div>
                <div><label>Verified User:</label> <span>{{ selectedScan()?.user?.email || 'Authenticated User' }}</span></div>
              </div>
              <div class="details-box">
                <h4>Safety Verdict Details</h4>
                <p>{{ selectedScan()?.details }}</p>
                @if (selectedScan()?.warning) {
                  <p class="warning-text"><strong>Notice:</strong> {{ selectedScan()?.warning }}</p>
                }
              </div>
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
    .admin-page {
      display: flex;
      flex-direction: column;
      gap: 24px;
    }
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
    }
    .page-header h1 {
      font-size: 1.5rem;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.02em;
      margin-bottom: 4px;
    }
    .subtitle {
      font-size: 0.88rem;
      color: #64748b;
      margin-bottom: 0;
    }
    .summary-cards-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 16px;
    }
    .kpi-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 18px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
      transition: transform 0.15s ease, box-shadow 0.15s ease;
    }
    .kpi-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
    }
    .kpi-icon-box {
      width: 36px;
      height: 36px;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .kpi-icon-box svg {
      width: 20px;
      height: 20px;
    }
    .blue-box { background: #e0f2fe; color: #0284c7; }
    .navy-box { background: #e0e7ff; color: #4338ca; }
    .cyan-box { background: #ccfbf1; color: #0f766e; }
    .green-box { background: #dcfce7; color: #16a34a; }
    .red-box { background: #fee2e2; color: #dc2626; }
    .orange-box { background: #ffedd5; color: #ea580c; }
    .kpi-number {
      font-size: 1.7rem;
      font-weight: 800;
      color: #0f172a;
      line-height: 1.1;
      display: block;
    }
    .kpi-label {
      font-size: 0.76rem;
      font-weight: 700;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .kpi-link {
      font-size: 0.78rem;
      font-weight: 700;
      color: #0284c7;
      text-decoration: none;
      margin-top: auto;
    }
    .kpi-link:hover { text-decoration: underline; }
    .kpi-sub {
      font-size: 0.74rem;
      color: #94a3b8;
      font-weight: 600;
    }
    .text-green { color: #16a34a !important; }
    .text-red { color: #dc2626 !important; }
    .text-orange { color: #ea580c !important; }

    .admin-panel-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 24px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
    }
    .panel-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 20px;
    }
    .panel-header h3 {
      font-size: 1.1rem;
      font-weight: 800;
      color: #0f172a;
      margin-bottom: 4px;
    }
    .panel-sub {
      font-size: 0.82rem;
      color: #64748b;
      margin-bottom: 0;
    }
    .table-responsive {
      overflow-x: auto;
    }
    .data-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.86rem;
    }
    .data-table th {
      text-align: left;
      padding: 10px 14px;
      background: #f8fafc;
      color: #475569;
      font-weight: 700;
      border-bottom: 1px solid #e2e8f0;
      font-size: 0.78rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .data-table td {
      padding: 12px 14px;
      border-bottom: 1px solid #f1f5f9;
      color: #334155;
    }
    .batch-badge {
      font-family: monospace;
      font-weight: 700;
      background: #f1f5f9;
      padding: 3px 8px;
      border-radius: 4px;
      color: #0f172a;
    }
    .status-badge {
      font-size: 0.74rem;
      font-weight: 800;
      padding: 3px 8px;
      border-radius: 4px;
      display: inline-block;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }
    .badge-genuine { background: #dcfce7; color: #15803d; }
    .badge-expired { background: #ffedd5; color: #c2410c; }
    .badge-recalled { background: #fef2f2; color: #b91c1c; }
    .badge-suspect { background: #fef08a; color: #854d0e; }
    .badge-unknown { background: #f1f5f9; color: #64748b; }
    .btn-table-action {
      padding: 5px 10px;
      font-size: 0.76rem;
      font-weight: 700;
      background: #f0f9ff;
      color: #0284c7;
      border: 1px solid #bae6fd;
      border-radius: 4px;
      cursor: pointer;
    }
    .btn-table-action:hover {
      background: #e0f2fe;
    }
    .loading-state, .empty-state {
      padding: 30px;
      text-align: center;
      color: #64748b;
      font-size: 0.9rem;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 14px;
      font-weight: 700;
      border-radius: 6px;
      font-size: 0.84rem;
      cursor: pointer;
      border: none;
      text-decoration: none;
    }
    .btn-secondary {
      background: #ffffff;
      color: #334155;
      border: 1px solid #cbd5e1;
    }
    .btn-secondary:hover {
      background: #f8fafc;
    }
    .btn-sm {
      padding: 6px 12px;
      font-size: 0.78rem;
    }
    .icon-sm {
      width: 14px;
      height: 14px;
    }
    /* Modal */
    .modal-backdrop {
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background: rgba(15, 23, 42, 0.6);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 100;
      padding: 20px;
      box-sizing: border-box;
    }
    .modal-box {
      background: #ffffff;
      border-radius: 12px;
      width: 100%;
      max-width: 580px;
      box-shadow: 0 20px 25px -5px rgba(0,0,0,0.2);
      overflow: hidden;
    }
    .modal-header {
      padding: 16px 20px;
      border-bottom: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .modal-header h3 {
      font-size: 1.1rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0;
    }
    .modal-close {
      background: none;
      border: none;
      font-size: 1.4rem;
      cursor: pointer;
      color: #94a3b8;
    }
    .modal-body {
      padding: 20px;
      max-height: 70vh;
      overflow-y: auto;
    }
    .record-meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      padding-bottom: 16px;
      border-bottom: 1px solid #e2e8f0;
      font-size: 0.86rem;
    }
    .record-meta-grid label {
      color: #64748b;
      font-weight: 600;
      display: block;
      font-size: 0.74rem;
    }
    .details-box {
      margin-top: 16px;
      background: #f8fafc;
      padding: 12px;
      border-radius: 8px;
      border: 1px solid #e2e8f0;
      font-size: 0.84rem;
    }
    .details-box h4 {
      font-size: 0.88rem;
      margin-bottom: 6px;
      color: #0f172a;
    }
    .warning-text {
      color: #dc2626;
      margin-top: 8px;
    }
    .modal-footer {
      padding: 12px 20px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: flex-end;
    }
  `]
})
export class AdminOverviewComponent implements OnInit {
  private readonly pharma = inject(PharmaService);

  stats = signal<any>(null);
  recentActivity = signal<ScanRecord[]>([]);
  loading = signal(true);
  selectedScan = signal<ScanRecord | null>(null);

  ngOnInit() {
    this.loadStats();
  }

  loadStats() {
    this.loading.set(true);
    this.pharma.getAdminStats().subscribe({
      next: (data) => {
        this.stats.set(data);
        this.recentActivity.set(data.recentActivity || []);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  getGenuinePercent(): number {
    const total = this.stats()?.totalScans || 0;
    const genuine = this.stats()?.genuineResults || 0;
    return total > 0 ? Math.round((genuine / total) * 100) : 0;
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

  openDetail(scan: ScanRecord) {
    this.selectedScan.set(scan);
  }

  closeDetail() {
    this.selectedScan.set(null);
  }
}
