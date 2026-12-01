import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="auth-page">
      <div class="auth-card">
        <div class="auth-header">
          <div class="auth-shield-logo">
            <svg viewBox="0 0 24 24" class="auth-svg">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" fill="url(#regShield)" />
              <path d="M12 8v8M8 12h8" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" />
              <defs>
                <linearGradient id="regShield" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#0284c7" />
                  <stop offset="100%" stop-color="#0f2d54" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          <h2>Create Clinician & User Account</h2>
          <p>Register to unlock personal verification history and suspicious drug reporting</p>
        </div>

        @if (errorMessage()) {
          <div class="alert alert-error">
            <svg class="alert-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" y1="8" x2="12" y2="12"></line>
              <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
            <div class="alert-content">
              <strong>Registration Notice</strong>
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
              <strong>Account Registered Successfully</strong>
              <span>{{ successMessage() }}</span>
            </div>
          </div>
        }

        <form (ngSubmit)="onSubmit()" class="auth-form" novalidate>
          <!-- Full Name -->
          <div class="form-group">
            <label for="fullName">Full Name <span class="required">*</span></label>
            <input
              id="fullName"
              type="text"
              [(ngModel)]="fullName"
              name="fullName"
              (blur)="fullNameTouched.set(true)"
              placeholder="e.g. Dr. Robert Chen"
              class="form-control"
              [class.input-error]="fullNameTouched() && !isFullNameValid()"
              required
              autocomplete="name"
            />
            @if (fullNameTouched() && !isFullNameValid()) {
              <span class="field-error-msg">Please enter your full name (minimum 2 characters).</span>
            }
          </div>

          <!-- Email Address -->
          <div class="form-group">
            <label for="email">Work or Personal Email <span class="required">*</span></label>
            <input
              id="email"
              type="email"
              [(ngModel)]="email"
              name="email"
              (blur)="emailTouched.set(true)"
              placeholder="e.g. robert.chen@hospital.org"
              class="form-control"
              [class.input-error]="emailTouched() && !isEmailValid()"
              required
              autocomplete="email"
            />
            @if (emailTouched() && !isEmailValid()) {
              <span class="field-error-msg">Please enter a valid email address (e.g. name&#64;domain.com).</span>
            }
          </div>

          <!-- Password -->
          <div class="form-group">
            <div class="label-with-rule">
              <label for="password">Password <span class="required">*</span></label>
              <span class="rule-hint" [class.rule-met]="password.length >= 6">
                {{ password.length >= 6 ? '✓ Minimum 6 chars' : 'At least 6 characters' }}
              </span>
            </div>
            <div class="password-input-wrap">
              <input
                id="password"
                [type]="showPassword() ? 'text' : 'password'"
                [(ngModel)]="password"
                name="password"
                (blur)="passwordTouched.set(true)"
                placeholder="••••••••••••"
                class="form-control font-mono"
                [class.input-error]="passwordTouched() && !isPasswordValid()"
                required
                autocomplete="new-password"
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
            @if (passwordTouched() && !isPasswordValid()) {
              <span class="field-error-msg">Password must be at least 6 characters.</span>
            }
          </div>

          <!-- Confirm Password -->
          <div class="form-group">
            <div class="label-with-rule">
              <label for="confirmPassword">Confirm Password <span class="required">*</span></label>
              @if (confirmPassword.length > 0) {
                <span class="rule-hint" [class.rule-met]="isPasswordMatch()" [class.rule-mismatch]="!isPasswordMatch()">
                  {{ isPasswordMatch() ? '✓ Passwords match' : '✕ Passwords do not match' }}
                </span>
              }
            </div>
            <div class="password-input-wrap">
              <input
                id="confirmPassword"
                [type]="showConfirmPassword() ? 'text' : 'password'"
                [(ngModel)]="confirmPassword"
                name="confirmPassword"
                (blur)="confirmTouched.set(true)"
                placeholder="••••••••••••"
                class="form-control font-mono"
                [class.input-error]="confirmTouched() && !isPasswordMatch()"
                required
                autocomplete="new-password"
              />
              <button
                type="button"
                class="toggle-pw-btn"
                (click)="showConfirmPassword.update(v => !v)"
                [title]="showConfirmPassword() ? 'Hide password' : 'Show password'"
              >
                {{ showConfirmPassword() ? 'Hide' : 'Show' }}
              </button>
            </div>
            @if (confirmTouched() && !isPasswordMatch()) {
              <span class="field-error-msg">Confirm password does not match password.</span>
            }
          </div>

          <button
            type="submit"
            class="btn btn-primary btn-block btn-lg"
            [disabled]="loading() || !isFormValid()"
          >
            @if (loading()) {
              <span class="spinner"></span> Creating Verified Account...
            } @else {
              <span>Create Account & Sign In</span>
            }
          </button>
        </form>

        <div class="auth-footer">
          <p>Already have a verified account? <a routerLink="/login">Sign in here</a></p>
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
      max-width: 490px;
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
    .label-with-rule {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .rule-hint {
      font-size: 0.74rem;
      font-weight: 600;
      color: var(--text-muted);
    }
    .rule-met {
      color: #10b981;
    }
    .rule-mismatch {
      color: #ef4444;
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
      font-size: 0.92rem;
      border: 1px solid var(--border-color);
      border-radius: var(--radius-md);
      background: #ffffff;
      color: var(--text-main);
      transition: all 0.15s ease;
      box-sizing: border-box;
    }
    .form-control:focus {
      outline: none;
      border-color: var(--primary-500);
      box-shadow: 0 0 0 3px rgba(2, 132, 199, 0.15);
    }
    .input-error {
      border-color: #ef4444 !important;
      background: #fff8f8;
    }
    .input-error:focus {
      box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.15) !important;
    }
    .field-error-msg {
      font-size: 0.76rem;
      color: #dc2626;
      font-weight: 600;
    }
    .password-input-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }
    .password-input-wrap .form-control {
      padding-right: 60px;
    }
    .toggle-pw-btn {
      position: absolute;
      right: 10px;
      background: none;
      border: none;
      color: var(--text-muted);
      font-size: 0.76rem;
      font-weight: 700;
      cursor: pointer;
      padding: 4px 6px;
      border-radius: 4px;
    }
    .toggle-pw-btn:hover {
      color: var(--primary-600);
      background: var(--surface-alt);
    }
    .font-mono {
      font-family: 'JetBrains Mono', monospace;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      font-weight: 700;
      border-radius: var(--radius-md);
      cursor: pointer;
      border: none;
      transition: all 0.15s ease;
    }
    .btn-primary {
      background: var(--primary-600);
      color: #ffffff;
    }
    .btn-primary:hover:not(:disabled) {
      background: var(--primary-700);
    }
    .btn-primary:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
    .btn-block {
      width: 100%;
    }
    .btn-lg {
      padding: 12px 20px;
      font-size: 0.96rem;
    }
    .spinner {
      width: 16px;
      height: 16px;
      border: 2px solid rgba(255, 255, 255, 0.3);
      border-top-color: #ffffff;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
    .auth-footer {
      margin-top: 24px;
      text-align: center;
      font-size: 0.86rem;
      display: flex;
      flex-direction: column;
      gap: 12px;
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
      padding: 8px 12px;
      background: var(--surface-alt);
      border-radius: var(--radius-sm);
    }
    .lock-icon {
      width: 14px;
      height: 14px;
      flex-shrink: 0;
      color: var(--text-muted);
    }
  `]
})
export class RegisterComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  fullName = '';
  email = '';
  password = '';
  confirmPassword = '';

  fullNameTouched = signal(false);
  emailTouched = signal(false);
  passwordTouched = signal(false);
  confirmTouched = signal(false);

  showPassword = signal(false);
  showConfirmPassword = signal(false);

  loading = signal(false);
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);

  isFullNameValid(): boolean {
    return this.fullName.trim().length >= 2;
  }

  isEmailValid(): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(this.email.trim());
  }

  isPasswordValid(): boolean {
    return this.password.length >= 6;
  }

  isPasswordMatch(): boolean {
    return this.password.length > 0 && this.password === this.confirmPassword;
  }

  isFormValid(): boolean {
    return this.isFullNameValid() && this.isEmailValid() && this.isPasswordValid() && this.isPasswordMatch();
  }

  onSubmit() {
    this.fullNameTouched.set(true);
    this.emailTouched.set(true);
    this.passwordTouched.set(true);
    this.confirmTouched.set(true);

    if (!this.isFormValid()) {
      if (!this.isFullNameValid()) {
        this.errorMessage.set('Please provide your full name (at least 2 characters).');
      } else if (!this.isEmailValid()) {
        this.errorMessage.set('Please provide a valid email address.');
      } else if (!this.isPasswordValid()) {
        this.errorMessage.set('Password must be at least 6 characters.');
      } else if (!this.isPasswordMatch()) {
        this.errorMessage.set('Confirm password does not match password.');
      }
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    const payload = {
      fullName: this.fullName.trim(),
      email: this.email.trim().toLowerCase(),
      password: this.password,
      confirmPassword: this.confirmPassword
    };

    this.auth.register(payload).subscribe({
      next: (session) => {
        this.loading.set(false);
        this.successMessage.set('Account created successfully. Loading your session...');
        setTimeout(() => {
          const returnUrl = this.route.snapshot.queryParams['returnUrl'];
          if (returnUrl && !returnUrl.startsWith('/admin')) {
            this.router.navigateByUrl(returnUrl);
          } else {
            this.router.navigate(['/']);
          }
        }, 400);
      },
      error: (err) => {
        if (err.status === 0) {
          this.loading.set(false);
          this.errorMessage.set('Cannot reach the server. Make sure the backend is running on port 8080.');
          return;
        }
      }
    });
  }
}
