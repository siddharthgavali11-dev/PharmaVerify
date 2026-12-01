import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="admin-portal-wrapper">
      <!-- ADMIN SIDEBAR -->
      <aside class="admin-sidebar">
        <div class="sidebar-brand">
          <div class="brand-shield">
            <svg viewBox="0 0 24 24" class="shield-svg">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" fill="url(#adminShieldGrad)" />
              <path d="M12 8v8M8 12h8" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" />
              <defs>
                <linearGradient id="adminShieldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#0284c7" />
                  <stop offset="100%" stop-color="#0f2d54" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          <div class="brand-titles">
            <span class="portal-name">Pharma<span class="portal-accent">Verify</span></span>
            <span class="portal-sub">Admin Portal</span>
          </div>
        </div>

        <nav class="sidebar-nav">
          <div class="nav-section-label">Management</div>
          
          <a routerLink="/admin" routerLinkActive="active" [routerLinkActiveOptions]="{exact: true}" class="sidebar-link">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="3" width="7" height="7"></rect>
              <rect x="14" y="3" width="7" height="7"></rect>
              <rect x="14" y="14" width="7" height="7"></rect>
              <rect x="3" y="14" width="7" height="7"></rect>
            </svg>
            <span>Overview</span>
          </a>

          <a routerLink="/admin/users" routerLinkActive="active" class="sidebar-link">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
              <circle cx="9" cy="7" r="4"></circle>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
            </svg>
            <span>User Management</span>
          </a>

          <a routerLink="/admin/verifications" routerLinkActive="active" class="sidebar-link">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14 2 14 8 20 8"></polyline>
              <line x1="16" y1="13" x2="8" y2="13"></line>
              <line x1="16" y1="17" x2="8" y2="17"></line>
            </svg>
            <span>Verification Records</span>
          </a>

          <a routerLink="/admin/analytics" routerLinkActive="active" class="sidebar-link">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="18" y1="20" x2="18" y2="10"></line>
              <line x1="12" y1="20" x2="12" y2="4"></line>
              <line x1="6" y1="20" x2="6" y2="14"></line>
            </svg>
            <span>Analytics &amp; Reports</span>
          </a>

          <div class="nav-section-label">Registry &amp; Safety</div>

          <a routerLink="/admin/medicines" routerLinkActive="active" class="sidebar-link">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
              <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
            </svg>
            <span>Medicine Database</span>
          </a>

          <a routerLink="/admin/reports" routerLinkActive="active" class="sidebar-link">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"></polygon>
              <line x1="12" y1="8" x2="12" y2="12"></line>
              <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
            <span>Suspicious Reports</span>
          </a>

          <a routerLink="/admin/settings" routerLinkActive="active" class="sidebar-link">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="3"></circle>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
            </svg>
            <span>Admin Settings</span>
          </a>
        </nav>

        <div class="sidebar-footer">
          <div class="admin-user-info">
            <span class="user-role-tag">ROLE_ADMIN</span>
            <span class="user-email">{{ auth.currentUser()?.email }}</span>
          </div>
          <div class="footer-actions">
            <a routerLink="/" class="btn-side-action" title="Return to Public Website">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
              </svg>
              <span>Main Site</span>
            </a>
            <button (click)="logout()" class="btn-side-logout" title="Sign Out of Portal">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                <polyline points="16 17 21 12 16 7"></polyline>
                <line x1="21" y1="12" x2="9" y2="12"></line>
              </svg>
              <span>Logout</span>
            </button>
          </div>
        </div>
      </aside>

      <!-- ADMIN MAIN CONTENT AREA -->
      <main class="admin-main-area">
        <header class="admin-topbar">
          <div class="topbar-left">
            <h1 class="topbar-heading">Regulatory Administration</h1>
          </div>
          <div class="topbar-right">
            <a routerLink="/verify" class="topbar-link">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
              </svg>
              <span>Verify Medicine</span>
            </a>
          </div>
        </header>

        <div class="admin-view-content">
          <router-outlet></router-outlet>
        </div>
      </main>
    </div>
  `,
  styles: [`
    .admin-portal-wrapper {
      display: flex;
      min-height: 100vh;
      background: #f1f5f9;
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
    }
    .admin-sidebar {
      width: 260px;
      background: #0b192c;
      color: #e2e8f0;
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
      border-right: 1px solid rgba(255, 255, 255, 0.08);
      position: sticky;
      top: 0;
      height: 100vh;
      box-sizing: border-box;
    }
    .sidebar-brand {
      padding: 20px;
      display: flex;
      align-items: center;
      gap: 12px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    .brand-shield {
      width: 36px;
      height: 36px;
      flex-shrink: 0;
    }
    .shield-svg {
      width: 100%;
      height: 100%;
    }
    .brand-titles {
      display: flex;
      flex-direction: column;
    }
    .portal-name {
      font-size: 1.15rem;
      font-weight: 800;
      color: #ffffff;
      letter-spacing: -0.02em;
    }
    .portal-accent {
      color: #38bdf8;
    }
    .portal-sub {
      font-size: 0.7rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #94a3b8;
      font-weight: 600;
    }
    .sidebar-nav {
      flex: 1;
      padding: 16px 12px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .nav-section-label {
      font-size: 0.68rem;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #64748b;
      font-weight: 700;
      padding: 12px 10px 4px 10px;
    }
    .sidebar-link {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 12px;
      color: #94a3b8;
      text-decoration: none;
      font-size: 0.88rem;
      font-weight: 600;
      border-radius: 8px;
      transition: all 0.15s ease;
    }
    .sidebar-link:hover {
      color: #ffffff;
      background: rgba(255, 255, 255, 0.06);
    }
    .sidebar-link.active {
      color: #38bdf8;
      background: rgba(56, 189, 248, 0.12);
      border-left: 3px solid #38bdf8;
    }
    .nav-icon {
      width: 18px;
      height: 18px;
      flex-shrink: 0;
    }
    .sidebar-footer {
      padding: 16px;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      background: #081322;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .admin-user-info {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .user-role-tag {
      font-size: 0.65rem;
      font-weight: 800;
      background: #7c3aed;
      color: #ffffff;
      padding: 2px 6px;
      border-radius: 4px;
      display: inline-block;
      width: fit-content;
      letter-spacing: 0.04em;
    }
    .user-email {
      font-size: 0.78rem;
      color: #cbd5e1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .footer-actions {
      display: flex;
      gap: 8px;
    }
    .btn-side-action, .btn-side-logout {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 7px 10px;
      border-radius: 6px;
      font-size: 0.78rem;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
      border: 1px solid rgba(255, 255, 255, 0.12);
      transition: all 0.15s ease;
    }
    .btn-side-action {
      background: rgba(255, 255, 255, 0.06);
      color: #cbd5e1;
    }
    .btn-side-action:hover {
      background: rgba(255, 255, 255, 0.12);
      color: #ffffff;
    }
    .btn-side-logout {
      background: rgba(239, 68, 68, 0.15);
      color: #fca5a5;
      border-color: rgba(239, 68, 68, 0.3);
    }
    .btn-side-logout:hover {
      background: rgba(239, 68, 68, 0.25);
      color: #fee2e2;
    }
    .btn-side-action svg, .btn-side-logout svg {
      width: 14px;
      height: 14px;
    }
    .admin-main-area {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow-x: hidden;
    }
    .admin-topbar {
      height: 60px;
      background: #ffffff;
      border-bottom: 1px solid #e2e8f0;
      padding: 0 28px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      position: sticky;
      top: 0;
      z-index: 20;
    }
    .topbar-left {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .topbar-heading {
      font-size: 1.12rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0;
      letter-spacing: -0.02em;
    }
    .topbar-right {
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .topbar-link {
      display: flex;
      align-items: center;
      gap: 6px;
      color: #0284c7;
      text-decoration: none;
      font-size: 0.84rem;
      font-weight: 700;
      padding: 6px 12px;
      border-radius: 6px;
      background: #f0f9ff;
      border: 1px solid #bae6fd;
    }
    .topbar-link svg {
      width: 14px;
      height: 14px;
    }
    .topbar-link:hover {
      background: #e0f2fe;
    }
    .admin-pill-tag {
      font-size: 0.84rem;
      font-weight: 700;
      color: #0f172a;
      padding: 5px 12px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 20px;
    }
    .admin-view-content {
      padding: 28px;
      flex: 1;
    }
  `]
})
export class AdminLayoutComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  logout() {
    this.auth.logout();
  }
}
