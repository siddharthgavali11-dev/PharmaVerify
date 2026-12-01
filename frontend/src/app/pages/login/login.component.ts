import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="auth-page">
      <div class="auth-card">
        <div class="auth-header">
          <div class="auth-shield-logo">
            <svg viewBox="0 0 24 24" class="auth-svg">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" fill="url(#loginShield)" />
              <path d="M12 8v8M8 12h8" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" />
              <defs>
                <linearGradient id="loginShield" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#0284c7" />
                  <stop offset="100%" stop-color="#0f2d54" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          <h2>Sign In to PharmaVerify</h2>
          <p>Access your personal audit trail, verification metrics, and reporting dashboard</p>
        </div>

        @if (errorMessage()) {
          <div class="alert alert-error">
            <svg class="alert-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" y1="8" x2="12" y2="12"></line>
              <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
            <div class="alert-content">
              <strong>Authentication Notice</strong>
              <span>{{ errorMessage() }}</span>
            </div>
          </div>
        }

        @if (successMessage()) {
          <div class="alert alert-success">
            <svg class="alert-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
              <polyline points="22 4 12 14.01 9 11.01"></polyline>
            </svg>
            <div class="alert-content">
              <strong>Authenticated Successfully</strong>
              <span>{{ successMessage() }}</span>
            </div>
          </div>
        }

        <form (ngSubmit)="onSubmit()" class="auth-form" novalidate>
          <!-- Email Input -->
          <div class="form-group">
            <label for="email">Work or Personal Email <span class="required">*</span></label>
            <input
              id="email"
              type="email"
              [(ngModel)]="email"
              name="email"
              (blur)="emailTouched.set(true)"
              placeholder="e.g. user@pharmaverify.com"
              class="form-control"
              [class.input-error]="emailTouched() && !isEmailValid()"
              required
              autocomplete="email"
            />
            @if (emailTouched() && !isEmailValid()) {
              <span class="field-error-msg">Please enter a valid email address.</span>
            }
          </div>

          <!-- Password Input -->
          <div class="form-group">
            <label for="password">Password <span class="required">*</span></label>
            <div class="password-input-wrap">
              <input
                id="password"
                [type]="showPassword() ? 'text' : 'password'"
                [(ngModel)]="password"
                name="password"
                (blur)="passwordTouched.set(true)"
                placeholder="••••••••••••"
                class="form-control font-mono"
                [class.input-error]="passwordTouched() && !password"
                required
                autocomplete="current-password"
              />
              <button
                type="button"
                class="toggle-pw-btn"
                (click)="showPassword.update(v => !v)"
                [title]="showPassword() ? 'Hide password' : 'Show password'"
              >
                {{ showPassword() ? 'Hide' : 'Show' }}
              </button>
            </div>
            @if (passwordTouched() && !password) {
              <span class="field-error-msg">Password is required.</span>
            }
          </div>

          <button
            type="submit"
            class="btn btn-primary btn-block btn-lg"
            [disabled]="loading() || !isFormValid()"
          >
            @if (loading()) {
              <span class="spinner"></span> Verifying Credentials...
            } @else {
              <span>Sign In to Platform</span>
            }
          </button>
        </form>

        <div class="auth-footer">
          <p>Don't have an account yet? <a [routerLink]="['/register']" [queryParams]="{ returnUrl: returnUrlParam }">Register free here</a></p>

          <div class="auth-security-note">
            <svg class="lock-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
            </svg>
            <span>Protected by secure healthcare authentication and data privacy standards.</span>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .auth-page {
      min-height: calc(100vh - 200px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 40px 24px;
      background: var(--surface-ground);
    }
    .auth-card {
      width: 100%;
      max-width: 470px;
      background: #ffffff;
      border: 1px solid var(--border-color);
      border-radius: var(--radius-xl);
      padding: 36px 32px;
      box-shadow: var(--shadow-lg);
    }
    .auth-header {
      text-align: center;
      margin-bottom: 24px;
    }
    .auth-shield-logo {
      width: 48px;
      height: 48px;
      margin: 0 auto 12px auto;
    }
    .auth-svg {
      width: 100%;
      height: 100%;
    }
    .auth-header h2 {
      font-size: 1.45rem;
      font-weight: 800;
      color: var(--primary-900);
      letter-spacing: -0.02em;
      margin-bottom: 6px;
    }
    .auth-header p {
      font-size: 0.86rem;
      color: var(--text-muted);
      line-height: 1.4;
      margin-bottom: 0;
    }
    .alert {
      display: flex;
      gap: 12px;
      padding: 12px 16px;
      border-radius: var(--radius-md);
      margin-bottom: 20px;
      font-size: 0.85rem;
    }
    .alert-error {
      background: #fef2f2;
      border: 1px solid #fecaca;
      color: #991b1b;
    }
    .alert-success {
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      color: #166534;
    }
    .alert-icon {
      width: 20px;
      height: 20px;
      flex-shrink: 0;
      margin-top: 2px;
    }
    .alert-content {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .auth-form {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .form-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .form-group label {
      font-size: 0.82rem;
      font-weight: 700;
      color: var(--text-main);
    }
    .required {
      color: #ef4444;
    }
    .form-control {
      width: 100%;
      padding: 10px 14px;
      border: 1px solid var(--border-color);
      border-radius: var(--radius-md);
      font-size: 0.9rem;
      transition: var(--transition-fast);
      background: #ffffff;
      color: var(--text-main);
    }
    .form-control:focus {
      outline: none;
      border-color: var(--primary-500);
      box-shadow: 0 0 0 3px rgba(2, 132, 199, 0.15);
    }
    .form-control.input-error {
      border-color: #ef4444;
      background: #fff5f5;
    }
    .field-error-msg {
      font-size: 0.76rem;
      color: #dc2626;
      font-weight: 500;
    }
    .password-input-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }
    .password-input-wrap .form-control {
      padding-right: 64px;
    }
    .toggle-pw-btn {
      position: absolute;
      right: 8px;
      background: #f1f5f9;
      border: 1px solid var(--border-color);
      color: var(--text-muted);
      font-size: 0.72rem;
      font-weight: 700;
      padding: 4px 8px;
      border-radius: var(--radius-sm);
      cursor: pointer;
      text-transform: uppercase;
    }
    .toggle-pw-btn:hover {
      background: #e2e8f0;
      color: var(--text-main);
    }
    .btn-block {
      width: 100%;
      justify-content: center;
    }
    .btn-lg {
      padding: 12px 20px;
      font-size: 0.95rem;
    }
    .spinner {
      width: 16px;
      height: 16px;
      border: 2px solid rgba(255, 255, 255, 0.3);
      border-top-color: #ffffff;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
      display: inline-block;
      margin-right: 8px;
    }
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
    .auth-footer {
      margin-top: 24px;
      padding-top: 20px;
      border-top: 1px solid var(--border-color);
      text-align: center;
    }
    .auth-footer p {
      font-size: 0.85rem;
      color: var(--text-muted);
      margin-bottom: 16px;
    }
    .auth-footer a {
      color: var(--primary-600);
      font-weight: 700;
      text-decoration: none;
    }
    .auth-footer a:hover {
      text-decoration: underline;
    }
    .auth-security-note {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      font-size: 0.74rem;
      color: var(--text-muted);
      margin-top: 8px;
    }
    .lock-icon {
      width: 14px;
      height: 14px;
      color: #10b981;
      flex-shrink: 0;
    }
    .font-mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
  `]
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  email = '';
  password = '';

  emailTouched = signal(false);
  passwordTouched = signal(false);
  showPassword = signal(false);

  loading = signal(false);
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);

  get returnUrlParam(): string | null {
    return this.route.snapshot.queryParams['returnUrl'] || null;
  }

  isEmailValid(): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(this.email.trim());
  }

  isFormValid(): boolean {
    return this.isEmailValid() && this.password.length > 0;
  }

  onSubmit() {
    this.emailTouched.set(true);
    this.passwordTouched.set(true);

    if (!this.isFormValid()) {
      if (!this.isEmailValid()) {
        this.errorMessage.set('Please provide a valid email address.');
      } else {
        this.errorMessage.set('Please provide your password.');
      }
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    this.auth.login({
      email: this.email.trim().toLowerCase(),
      password: this.password
    }).subscribe({
      next: (session) => {
        this.loading.set(false);
        this.successMessage.set(`Welcome back, ${session.fullName}. Loading your session...`);
        setTimeout(() => {
          if (session.role === 'ROLE_ADMIN') {
            this.router.navigate(['/admin']);
          } else {
            const returnUrl = this.route.snapshot.queryParams['returnUrl'];
            if (returnUrl && !returnUrl.startsWith('/admin')) {
              this.router.navigateByUrl(returnUrl);
            } else {
              this.router.navigate(['/']);
            }
          }
        }, 300);
      },
      error: (err) => {
        this.loading.set(false);
        const msg = err.error?.message || (typeof err.error === 'string' ? err.error : null) || 'Invalid email or password. Please verify your credentials.';
        this.errorMessage.set(msg);
      }
    });
  }
}
