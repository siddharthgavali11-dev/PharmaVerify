import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

export interface UserSession {
  token: string;
  email: string;
  fullName: string;
  role: 'ROLE_USER' | 'ROLE_ADMIN';
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly API_URL = 'http://localhost:8080/api/auth';

  private readonly sessionSignal = signal<UserSession | null>(this.loadStoredSession());

  readonly currentUser = this.sessionSignal.asReadonly();
  readonly isAuthenticated = computed(() => !!this.sessionSignal());
  readonly isAdmin = computed(() => this.sessionSignal()?.role === 'ROLE_ADMIN');

  private loadStoredSession(): UserSession | null {
    try {
      const stored = localStorage.getItem('pharma_user_session');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  }

  getToken(): string | null {
    return this.sessionSignal()?.token || null;
  }

  register(payload: any): Observable<UserSession> {
    return this.http.post<UserSession>(`${this.API_URL}/register`, payload).pipe(
      tap(res => this.setSession(res))
    );
  }

  login(payload: any): Observable<UserSession> {
    return this.http.post<UserSession>(`${this.API_URL}/login`, payload).pipe(
      tap(res => this.setSession(res))
    );
  }

  private setSession(session: UserSession): void {
    this.sessionSignal.set(session);
    try {
      localStorage.setItem('pharma_user_session', JSON.stringify(session));
    } catch {}
  }

  logout(): void {
    this.sessionSignal.set(null);
    try {
      localStorage.removeItem('pharma_user_session');
    } catch {}
    this.router.navigate(['/']);
  }
}
