import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthService } from './auth.service';

export interface OcrExtractionDto {
  raw_text?: string;
  batch_number?: string;
  expiry_date?: string;
  mfg_date?: string;
  mfg_confidence?: number;
  exp_confidence?: number;
  mfg_status?: 'CONFIDENT' | 'UNCLEAR' | 'NOT_DETECTED' | string;
  exp_status?: 'CONFIDENT' | 'UNCLEAR' | 'NOT_DETECTED' | string;
  date_validation_message?: string;
  medicine_name?: string;
  manufacturer?: string;
  engine_used?: string;
  confidence?: number;
  review_required?: boolean;
  lines?: string[];
}

export interface VerificationResponse {
  scanId?: number;
  status:
    | 'GENUINE_VALID'
    | 'EXPIRED'
    | 'RECALLED'
    | 'RECALLED_NSQ'
    | 'SPURIOUS_ALERT'
    | 'APPROVED_FORMULATION_ONLY'
    | 'BATCH_NOT_FOUND'
    | 'MISMATCH_SUSPECT'
    | 'UNKNOWN_UNREGISTERED';
  authentic: boolean;
  headline: string;
  details: string;
  warning?: string;
  disclaimer?: string;
  medicineName?: string;
  genericName?: string;
  manufacturer?: string;
  batchNumber?: string;
  manufacturingDate?: string;
  expiryDate?: string;
  recallReason?: string;
  scannedAt?: string;
  ocrData?: OcrExtractionDto;
}

export interface ScanRecord {
  id: number;
  medicineName: string;
  batchNumber: string;
  status: string;
  authentic: boolean;
  headline: string;
  details: string;
  warning?: string;
  manufacturer?: string;
  expiryDate?: string;
  mfgDate?: string;
  recallReason?: string;
  ocrConfidence?: number;
  ocrEngine?: string;
  rawOcrText?: string;
  scannedAt: string;
  imageFileName?: string;
  user?: {
    id?: number;
    fullName?: string;
    email?: string;
    role?: string;
  };
}

export interface DashboardStats {
  totalScans: number;
  authenticCount: number;
  expiredCount: number;
  recalledCount: number;
  mismatchCount: number;
  unregisteredCount: number;
  recentScans: ScanRecord[];
}

export interface Medicine {
  id: number;
  name: string;
  genericName?: string;
  manufacturer: string;
  dosageForm?: string;
  strength?: string;
  registrationNumber?: string;
  composition?: string;
  approvalDate?: string;
  approvalNumber?: string;
  category?: string;
  sourceReference?: string;
  dataSource?: string;
  lastUpdated?: string;
  batches?: MedicineBatch[];
}

export interface MedicineBatch {
  id: number;
  batchNumber: string;
  manufacturingDate: string;
  expiryDate: string;
  recalled: boolean;
  recallReason?: string;
  alertType?: 'STANDARD' | 'NSQ' | 'SPURIOUS' | string;
  sourceReference?: string;
  reportingLab?: string;
  recallDate?: string;
  dataSource?: string;
  lastUpdated?: string;
  medicine?: Medicine;
  medicineId?: number;
}

export interface SuspiciousReport {
  id: number;
  medicineName: string;
  batchNumber: string;
  purchaseLocation?: string;
  issueDescription: string;
  reportedAt: string;
  status: string;
  adminNotes?: string;
}

export interface ImportSummaryDto {
  datasetType: string;
  totalProcessed: number;
  insertedCount: number;
  updatedCount: number;
  skippedCount: number;
  errors: string[];
  message: string;
}

@Injectable({
  providedIn: 'root'
})
export class PharmaService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly API_BASE = 'http://localhost:8080/api';

  private getAuthHeaders(): HttpHeaders {
    const token = this.auth.getToken();
    return token
      ? new HttpHeaders({ 'Authorization': `Bearer ${token}` })
      : new HttpHeaders();
  }

  getHealth(): Observable<any> {
    return this.http.get(`${this.API_BASE}/health`);
  }

  getMedicines(): Observable<Medicine[]> {
    return this.http.get<Medicine[]>(`${this.API_BASE}/medicines`);
  }

  // Public & Authenticated Verification
  verifyBatch(batchNumber: string, medicineName?: string): Observable<VerificationResponse> {
    return this.http.post<VerificationResponse>(
      `${this.API_BASE}/verify/batch`,
      { batchNumber, medicineName },
      { headers: this.getAuthHeaders() }
    );
  }

  extractOcr(file: File): Observable<OcrExtractionDto> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http.post<OcrExtractionDto>(
      `${this.API_BASE}/verify/ocr-extract`,
      formData,
      { headers: this.getAuthHeaders() }
    );
  }

  decodeBarcode(file: File): Observable<{ found: boolean; raw?: string; batch?: string; gtin?: string; expiry?: string; type?: string }> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http.post<any>(
      `${this.API_BASE}/verify/barcode-decode`,
      formData,
      { headers: this.getAuthHeaders() }
    );
  }

  verifyImage(file: File): Observable<VerificationResponse> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http.post<VerificationResponse>(
      `${this.API_BASE}/verify/ocr-image`,
      formData,
      { headers: this.getAuthHeaders() }
    );
  }

  // User Dashboard
  getUserDashboardStats(): Observable<DashboardStats> {
    return this.http.get<DashboardStats>(`${this.API_BASE}/user/dashboard-stats`, {
      headers: this.getAuthHeaders()
    });
  }

  getUserScanHistory(): Observable<ScanRecord[]> {
    return this.http.get<ScanRecord[]>(`${this.API_BASE}/user/scan-history`, {
      headers: this.getAuthHeaders()
    });
  }

  getScanDetail(id: number): Observable<ScanRecord> {
    return this.http.get<ScanRecord>(`${this.API_BASE}/user/scans/${id}`, {
      headers: this.getAuthHeaders()
    });
  }

  submitReport(report: { batchNumber: string; medicineName: string; purchaseLocation: string; description: string }): Observable<any> {
    return this.http.post(`${this.API_BASE}/user/reports`, report, {
      headers: this.getAuthHeaders()
    });
  }

  getUserReports(): Observable<SuspiciousReport[]> {
    return this.http.get<SuspiciousReport[]>(`${this.API_BASE}/user/reports`, {
      headers: this.getAuthHeaders()
    });
  }

  // Admin APIs
  getAdminStats(): Observable<any> {
    return this.http.get(`${this.API_BASE}/admin/stats`, {
      headers: this.getAuthHeaders()
    });
  }

  getAdminUsers(): Observable<any[]> {
    return this.http.get<any[]>(`${this.API_BASE}/admin/users`, {
      headers: this.getAuthHeaders()
    });
  }

  getAdminVerifications(): Observable<ScanRecord[]> {
    return this.http.get<ScanRecord[]>(`${this.API_BASE}/admin/verifications`, {
      headers: this.getAuthHeaders()
    });
  }

  getAdminVerificationDetail(id: number): Observable<ScanRecord> {
    return this.http.get<ScanRecord>(`${this.API_BASE}/admin/verifications/${id}`, {
      headers: this.getAuthHeaders()
    });
  }

  getAdminAnalytics(): Observable<any> {
    return this.http.get<any>(`${this.API_BASE}/admin/analytics`, {
      headers: this.getAuthHeaders()
    });
  }

  getAdminBatches(): Observable<MedicineBatch[]> {
    return this.http.get<MedicineBatch[]>(`${this.API_BASE}/admin/batches`, {
      headers: this.getAuthHeaders()
    });
  }

  getAdminMedicines(): Observable<Medicine[]> {
    return this.http.get<Medicine[]>(`${this.API_BASE}/admin/medicines`, {
      headers: this.getAuthHeaders()
    });
  }

  createMedicine(medicine: any): Observable<Medicine> {
    return this.http.post<Medicine>(`${this.API_BASE}/admin/medicines`, medicine, {
      headers: this.getAuthHeaders()
    });
  }

  updateMedicine(id: number, medicine: any): Observable<Medicine> {
    return this.http.put<Medicine>(`${this.API_BASE}/admin/medicines/${id}`, medicine, {
      headers: this.getAuthHeaders()
    });
  }

  createBatch(batch: any): Observable<MedicineBatch> {
    return this.http.post<MedicineBatch>(`${this.API_BASE}/admin/batches`, batch, {
      headers: this.getAuthHeaders()
    });
  }

  toggleRecall(batchId: number, isRecalled: boolean, recallReason?: string): Observable<MedicineBatch> {
    return this.http.patch<MedicineBatch>(
      `${this.API_BASE}/admin/batches/${batchId}/recall`,
      { isRecalled, recallReason },
      { headers: this.getAuthHeaders() }
    );
  }

  // CDSCO CSV Import & Template Services
  importMedicinesCsv(file: File, type: 'medicines' | 'batches' = 'medicines'): Observable<ImportSummaryDto> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http.post<ImportSummaryDto>(
      `${this.API_BASE}/admin/medicines/import-csv?type=${type}`,
      formData,
      { headers: this.getAuthHeaders() }
    );
  }

  downloadCsvTemplate(type: 'medicines' | 'batches' = 'medicines'): Observable<Blob> {
    return this.http.get(`${this.API_BASE}/admin/medicines/csv-template?type=${type}`, {
      headers: this.getAuthHeaders(),
      responseType: 'blob'
    });
  }

  seedCdscoData(): Observable<any> {
    return this.http.post<any>(`${this.API_BASE}/admin/medicines/seed-cdsco`, {}, {
      headers: this.getAuthHeaders()
    });
  }

  getAdminReports(): Observable<SuspiciousReport[]> {
    return this.http.get<SuspiciousReport[]>(`${this.API_BASE}/admin/reports`, {
      headers: this.getAuthHeaders()
    });
  }

  updateReportStatus(reportId: number, status: string, adminNotes?: string): Observable<SuspiciousReport> {
    return this.http.patch<SuspiciousReport>(
      `${this.API_BASE}/admin/reports/${reportId}/status`,
      { status, adminNotes },
      { headers: this.getAuthHeaders() }
    );
  }
}
