import { Routes } from '@angular/router';
import { LandingComponent } from './pages/landing/landing.component';
import { VerifyComponent } from './pages/verify/verify.component';
import { HistoryComponent } from './pages/history/history.component';
import { AboutComponent } from './pages/about/about.component';
import { ContactComponent } from './pages/contact/contact.component';
import { LoginComponent } from './pages/login/login.component';
import { RegisterComponent } from './pages/register/register.component';
import { AdminLayoutComponent } from './pages/admin/admin-layout.component';
import { AdminOverviewComponent } from './pages/admin/admin-overview.component';
import { AdminUsersComponent } from './pages/admin/admin-users.component';
import { AdminVerificationsComponent } from './pages/admin/admin-verifications.component';
import { AdminAnalyticsComponent } from './pages/admin/admin-analytics.component';
import { AdminMedicinesComponent } from './pages/admin/admin-medicines.component';
import { AdminReportsComponent } from './pages/admin/admin-reports.component';
import { AdminSettingsComponent } from './pages/admin/admin-settings.component';
import { authGuard, adminGuard } from './guards/auth.guard';

export const routes: Routes = [
  { path: '', component: LandingComponent, pathMatch: 'full' },
  { path: 'verify', component: VerifyComponent, canActivate: [authGuard] },
  { path: 'history', component: HistoryComponent, canActivate: [authGuard] },
  { path: 'about', component: AboutComponent },
  { path: 'contact', component: ContactComponent },
  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },
  { path: 'dashboard', redirectTo: '' },
  {
    path: 'admin',
    component: AdminLayoutComponent,
    canActivate: [adminGuard],
    children: [
      { path: '', component: AdminOverviewComponent },
      { path: 'users', component: AdminUsersComponent },
      { path: 'verifications', component: AdminVerificationsComponent },
      { path: 'analytics', component: AdminAnalyticsComponent },
      { path: 'medicines', component: AdminMedicinesComponent },
      { path: 'reports', component: AdminReportsComponent },
      { path: 'settings', component: AdminSettingsComponent }
    ]
  },
  { path: '**', redirectTo: '' }
];
