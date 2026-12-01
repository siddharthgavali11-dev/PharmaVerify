import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';
import { AuthService } from '../../services/auth.service';

export interface CarouselSlide {
  title: string;
  subtitle: string;
  badge: string;
  badgeClass: string;
  detail1Label: string;
  detail1Val: string;
  detail2Label: string;
  detail2Val: string;
  statusText: string;
  statusClass: string;
  statusSub: string;
}

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './landing.component.html',
  styleUrl: './landing.component.css'
})
export class LandingComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  activeSlide = signal(0);
  authErrorMessage = signal<string | null>(null);
  private autoSlideTimer: any = null;

  slides: CarouselSlide[] = [
    {
      title: 'PARACETAMOL 500mg',
      subtitle: 'Tablets IP • 10 × 10 Blister Pack',
      badge: 'OPTICAL RECOGNITION',
      badgeClass: 'badge-blue',
      detail1Label: 'BATCH NUMBER',
      detail1Val: 'PARA2026',
      detail2Label: 'EXPIRY DATE',
      detail2Val: '12/2028 (VALID)',
      statusText: 'PRELIMINARY MATCH • ACTIVE BATCH',
      statusClass: 'status-genuine',
      statusSub: 'Matches active reference batch records and shelf-life parameters'
    },
    {
      title: 'AMOXICILLIN 250mg',
      subtitle: 'Capsules IP • Foil Blister Strip',
      badge: 'SHELF-LIFE TRIAGE',
      badgeClass: 'badge-yellow',
      detail1Label: 'BATCH NUMBER',
      detail1Val: 'AMX1099',
      detail2Label: 'EXPIRY DATE',
      detail2Val: '05/2024 (EXPIRED)',
      statusText: 'EXPIRED MEDICATION DETECTED',
      statusClass: 'status-expired',
      statusSub: 'Shelf-life expired. Dispensing or consumption not recommended.'
    },
    {
      title: 'VALSARTAN 80mg',
      subtitle: 'Film-Coated Tablets • Hospital Carton',
      badge: 'SAFETY ALERT',
      badgeClass: 'badge-red',
      detail1Label: 'BATCH NUMBER',
      detail1Val: 'VAL7782',
      detail2Label: 'RECALL ADVISORY',
      detail2Val: 'NDMA Impurity Flag',
      statusText: 'BATCH SAFETY ADVISORY',
      statusClass: 'status-recalled',
      statusSub: 'Reference database alert: batch subject to health safety advisory.'
    }
  ];

  ngOnInit() {
    this.startAutoSlide();
    this.route.queryParams.subscribe(params => {
      if (params['authError'] === 'admin_required') {
        this.authErrorMessage.set('Access Denied: Administrator role required to access the Admin Portal.');
      } else {
        this.authErrorMessage.set(null);
      }
    });
  }

  ngOnDestroy() {
    if (this.autoSlideTimer) clearInterval(this.autoSlideTimer);
  }

  dismissAuthError() {
    this.authErrorMessage.set(null);
    this.router.navigate([], { relativeTo: this.route, queryParams: {} });
  }

  startAutoSlide() {
    this.autoSlideTimer = setInterval(() => {
      this.nextSlide();
    }, 4500);
  }

  nextSlide() {
    this.activeSlide.update(curr => (curr + 1) % this.slides.length);
  }

  prevSlide() {
    this.activeSlide.update(curr => (curr - 1 + this.slides.length) % this.slides.length);
  }

  setSlide(index: number) {
    this.activeSlide.set(index);
    if (this.autoSlideTimer) {
      clearInterval(this.autoSlideTimer);
      this.startAutoSlide();
    }
  }

  scrollToHowItWorks(event?: Event) {
    if (event) {
      event.preventDefault();
    }
    const el = document.getElementById('how-it-works');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  onVerifyClick() {
    if (this.auth.isAuthenticated()) {
      this.router.navigate(['/verify']);
    } else {
      this.router.navigate(['/login'], { queryParams: { returnUrl: '/verify' } });
    }
  }

  onHistoryClick() {
    if (this.auth.isAuthenticated()) {
      this.router.navigate(['/history']);
    } else {
      this.router.navigate(['/login'], { queryParams: { returnUrl: '/history' } });
    }
  }
}
