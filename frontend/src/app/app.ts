import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from './services/auth.service';
import { PharmaService } from './services/pharma.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit {
  readonly auth = inject(AuthService);
  private readonly pharma = inject(PharmaService);
  private readonly router = inject(Router);

  backendOnline = signal(false);
  ocrOnline = signal(false);
  mobileMenuOpen = signal(false);
  userMenuOpen = signal(false);
  isAdminRoute = signal(false);

  constructor() {
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe((event: any) => {
      const url = event.urlAfterRedirects || event.url || '';
      this.isAdminRoute.set(url.startsWith('/admin'));
      this.mobileMenuOpen.set(false);
      this.userMenuOpen.set(false);
    });
  }

  ngOnInit() {
    this.checkHealth();
    this.isAdminRoute.set(window.location.pathname.startsWith('/admin'));
  }

  checkHealth() {
    this.pharma.getHealth().subscribe({
      next: (h) => {
        this.backendOnline.set(h?.status === 'UP');
        this.ocrOnline.set(!!h?.ocrService?.available);
      },
      error: () => {
        this.backendOnline.set(false);
        this.ocrOnline.set(false);
      }
    });
  }

  toggleMobileMenu() {
    this.mobileMenuOpen.update(v => !v);
  }

  toggleUserMenu() {
    this.userMenuOpen.update(v => !v);
  }

  closeUserMenu() {
    this.userMenuOpen.set(false);
  }

  navigateToHowItWorks(event?: Event) {
    if (event) {
      event.preventDefault();
    }
    this.mobileMenuOpen.set(false);
    this.userMenuOpen.set(false);

    const currentPath = window.location.pathname;
    if (currentPath === '/' || currentPath === '') {
      const el = document.getElementById('how-it-works');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } else {
      this.router.navigate(['/'], { fragment: 'how-it-works' }).then(() => {
        setTimeout(() => {
          const el = document.getElementById('how-it-works');
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 120);
      });
    }
  }

  logout() {
    this.auth.logout();
    this.mobileMenuOpen.set(false);
    this.userMenuOpen.set(false);
    this.router.navigate(['/']);
  }
}
