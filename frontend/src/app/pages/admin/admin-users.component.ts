import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PharmaService } from '../../services/pharma.service';

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="admin-page">
      <div class="page-header">
        <div>
          <h1>User Account Management</h1>
          <p class="subtitle">Directory of clinicians, pharmacists, and healthcare staff registered on the platform.</p>
        </div>
        <div class="header-metrics">
          <div class="metric-pill">
            <span class="m-val">{{ users().length }}</span>
            <span class="m-lbl">Total Registered</span>
          </div>
          <div class="metric-pill">
            <span class="m-val text-purple">{{ getAdminCount() }}</span>
            <span class="m-lbl">Administrators</span>
          </div>
          <div class="metric-pill">
            <span class="m-val text-blue">{{ getClinicianCount() }}</span>
            <span class="m-lbl">Clinicians / Users</span>
          </div>
        </div>
      </div>

      <!-- SEARCH & FILTER BAR -->
      <div class="action-bar-card">
        <div class="search-box">
          <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input
            type="text"
            [(ngModel)]="searchQuery"
            placeholder="Search users by full name or email address..."
            class="search-input"
          />
        </div>
        <div class="role-filter">
          <select [(ngModel)]="roleFilter" class="select-control">
            <option value="ALL">All Roles</option>
            <option value="ROLE_USER">Clinicians (ROLE_USER)</option>
            <option value="ROLE_ADMIN">Administrators (ROLE_ADMIN)</option>
          </select>
        </div>
      </div>

      <!-- USERS TABLE -->
      <section class="admin-panel-card">
        @if (loading()) {
          <div class="loading-state">Loading user directory from database...</div>
        } @else if (filteredUsers.length === 0) {
          <div class="empty-state">No user accounts found matching your search.</div>
        } @else {
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>User ID</th>
                  <th>Full Name</th>
                  <th>Email Address</th>
                  <th>System Role</th>
                  <th>Registration Date</th>
                  <th>Account Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                @for (u of filteredUsers; track u.id) {
                  <tr>
                    <td><code>#{{ u.id }}</code></td>
                    <td>
                      <div class="user-cell">
                        <div class="user-avatar-tiny">{{ u.fullName?.charAt(0) || 'U' }}</div>
                        <strong>{{ u.fullName }}</strong>
                      </div>
                    </td>
                    <td><code>{{ u.email }}</code></td>
                    <td>
                      <span class="role-badge" [class.admin-badge]="u.role === 'ROLE_ADMIN'">
                        {{ u.role === 'ROLE_ADMIN' ? 'Administrator' : 'Clinician' }}
                      </span>
                    </td>
                    <td>{{ formatDateTime(u.createdAt) }}</td>
                    <td>
                      <span class="status-active-pill">
                        <span class="dot-active"></span> Active
                      </span>
                    </td>
                    <td>
                      <button class="btn-table-action" (click)="openUserDetail(u)">Inspect</button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>

      <!-- USER DETAIL MODAL -->
      @if (selectedUser()) {
        <div class="modal-backdrop" (click)="closeUserDetail()">
          <div class="modal-box" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>Account Profile #{{ selectedUser()?.id }}</h3>
              <button class="modal-close" (click)="closeUserDetail()">&times;</button>
            </div>
            <div class="modal-body">
              <div class="user-detail-header">
                <div class="user-avatar-large">{{ selectedUser()?.fullName?.charAt(0) || 'U' }}</div>
                <div>
                  <h4>{{ selectedUser()?.fullName }}</h4>
                  <p class="user-email-lg">{{ selectedUser()?.email }}</p>
                  <span class="role-badge" [class.admin-badge]="selectedUser()?.role === 'ROLE_ADMIN'">
                    {{ selectedUser()?.role }}
                  </span>
                </div>
              </div>
              <div class="user-info-list">
                <div class="info-row">
                  <span class="info-label">Account Identification:</span>
                  <span class="info-val">Database Record #{{ selectedUser()?.id }}</span>
                </div>
                <div class="info-row">
                  <span class="info-label">Registration Timestamp:</span>
                  <span class="info-val">{{ formatDateTime(selectedUser()?.createdAt) }}</span>
                </div>
                <div class="info-row">
                  <span class="info-label">Authentication Mode:</span>
                  <span class="info-val">Encrypted Credential Verification</span>
                </div>
                <div class="info-row">
                  <span class="info-label">Session Token Type:</span>
                  <span class="info-val">Secure Role-Based Authorization Token</span>
                </div>
                <div class="info-row">
                  <span class="info-label">Verification Privileges:</span>
                  <span class="info-val">{{ selectedUser()?.role === 'ROLE_ADMIN' ? 'Full Regulatory Management & Inspection' : 'Standard Verification & Personal Audit Log' }}</span>
                </div>
              </div>
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" (click)="closeUserDetail()">Close</button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .admin-page { display: flex; flex-direction: column; gap: 20px; }
    .page-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .page-header h1 { font-size: 1.45rem; font-weight: 800; color: #0f172a; margin-bottom: 4px; }
    .subtitle { font-size: 0.86rem; color: #64748b; margin-bottom: 0; }
    .header-metrics { display: flex; gap: 12px; }
    .metric-pill {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 8px 16px;
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    .m-val { font-size: 1.25rem; font-weight: 800; color: #0f172a; line-height: 1.1; }
    .m-lbl { font-size: 0.7rem; font-weight: 700; color: #64748b; text-transform: uppercase; }
    .text-purple { color: #7c3aed !important; }
    .text-blue { color: #0284c7 !important; }

    .action-bar-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 14px 18px;
      display: flex;
      gap: 16px;
      align-items: center;
    }
    .search-box {
      flex: 1;
      display: flex;
      align-items: center;
      gap: 10px;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 8px 12px;
    }
    .search-icon { width: 16px; height: 16px; color: #94a3b8; }
    .search-input {
      border: none;
      background: transparent;
      outline: none;
      font-size: 0.88rem;
      width: 100%;
      color: #0f172a;
    }
    .select-control {
      padding: 8px 14px;
      font-size: 0.86rem;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      background: #f8fafc;
      outline: none;
      color: #334155;
      font-weight: 600;
    }

    .admin-panel-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 20px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
    }
    .table-responsive { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 0.86rem; }
    .data-table th {
      text-align: left;
      padding: 10px 14px;
      background: #f8fafc;
      color: #475569;
      font-weight: 700;
      border-bottom: 1px solid #e2e8f0;
      font-size: 0.76rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .data-table td {
      padding: 12px 14px;
      border-bottom: 1px solid #f1f5f9;
      color: #334155;
    }
    .user-cell {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .user-avatar-tiny {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: #e0f2fe;
      color: #0284c7;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      font-size: 0.76rem;
    }
    .role-badge {
      font-size: 0.72rem;
      font-weight: 800;
      background: #e0f2fe;
      color: #0369a1;
      padding: 3px 8px;
      border-radius: 4px;
      display: inline-block;
      text-transform: uppercase;
    }
    .admin-badge {
      background: #f5f3ff;
      color: #7c3aed;
      border: 1px solid #ddd6fe;
    }
    .status-active-pill {
      font-size: 0.76rem;
      font-weight: 700;
      color: #16a34a;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .dot-active {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #16a34a;
    }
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
    .btn-table-action:hover { background: #e0f2fe; }
    .loading-state, .empty-state { padding: 30px; text-align: center; color: #64748b; }

    /* Modal */
    .modal-backdrop {
      position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
      background: rgba(15, 23, 42, 0.6); display: flex; align-items: center; justify-content: center;
      z-index: 100; padding: 20px; box-sizing: border-box;
    }
    .modal-box {
      background: #ffffff; border-radius: 12px; width: 100%; max-width: 500px;
      box-shadow: 0 20px 25px -5px rgba(0,0,0,0.2); overflow: hidden;
    }
    .modal-header {
      padding: 16px 20px; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center;
    }
    .modal-header h3 { font-size: 1.05rem; font-weight: 800; color: #0f172a; margin: 0; }
    .modal-close { background: none; border: none; font-size: 1.4rem; cursor: pointer; color: #94a3b8; }
    .modal-body { padding: 20px; }
    .user-detail-header {
      display: flex; gap: 16px; align-items: center; padding-bottom: 18px; border-bottom: 1px solid #e2e8f0; margin-bottom: 16px;
    }
    .user-avatar-large {
      width: 52px; height: 52px; border-radius: 50%; background: #e0f2fe; color: #0284c7;
      display: flex; align-items: center; justify-content: center; font-size: 1.4rem; font-weight: 800;
    }
    .user-detail-header h4 { font-size: 1.1rem; font-weight: 800; color: #0f172a; margin-bottom: 2px; }
    .user-email-lg { font-size: 0.84rem; color: #64748b; margin-bottom: 6px; font-family: monospace; }
    .user-info-list { display: flex; flex-direction: column; gap: 10px; font-size: 0.84rem; }
    .info-row { display: flex; justify-content: space-between; gap: 12px; }
    .info-label { color: #64748b; font-weight: 600; }
    .info-val { color: #0f172a; font-weight: 700; text-align: right; }
    .modal-footer { padding: 12px 20px; border-top: 1px solid #e2e8f0; display: flex; justify-content: flex-end; }
    .btn-secondary { background: #ffffff; color: #334155; border: 1px solid #cbd5e1; padding: 7px 14px; border-radius: 6px; font-weight: 700; cursor: pointer; }
  `]
})
export class AdminUsersComponent implements OnInit {
  private readonly pharma = inject(PharmaService);

  users = signal<any[]>([]);
  loading = signal(true);
  searchQuery = '';
  roleFilter = 'ALL';
  selectedUser = signal<any | null>(null);

  ngOnInit() {
    this.loadUsers();
  }

  loadUsers() {
    this.loading.set(true);
    this.pharma.getAdminUsers().subscribe({
      next: (list) => {
        this.users.set(list || []);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  get filteredUsers(): any[] {
    const q = this.searchQuery.trim().toLowerCase();
    const r = this.roleFilter;

    return this.users().filter(u => {
      const matchQ = !q || (u.fullName?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q));
      const matchR = r === 'ALL' || u.role === r;
      return matchQ && matchR;
    });
  }

  getAdminCount(): number {
    return this.users().filter(u => u.role === 'ROLE_ADMIN').length;
  }

  getClinicianCount(): number {
    return this.users().filter(u => u.role === 'ROLE_USER').length;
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

  openUserDetail(u: any) {
    this.selectedUser.set(u);
  }

  closeUserDetail() {
    this.selectedUser.set(null);
  }
}
