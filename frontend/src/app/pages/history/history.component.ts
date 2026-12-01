import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { PharmaService, ScanRecord } from '../../services/pharma.service';

@Component({
  selector: 'app-history',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './history.component.html',
  styleUrl: './history.component.css'
})
export class HistoryComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly pharma = inject(PharmaService);

  scans = signal<ScanRecord[]>([]);
  loading = signal(true);
  searchFilter = signal('');
  activeStatusFilter = signal<'ALL' | 'GENUINE_VALID' | 'EXPIRED' | 'RECALLED' | 'MISMATCH_SUSPECT' | 'UNKNOWN_UNREGISTERED'>('ALL');
  selectedDetail = signal<ScanRecord | null>(null);

  ngOnInit() {
    this.loadHistory();
  }

  loadHistory() {
    this.loading.set(true);
    this.pharma.getUserScanHistory().subscribe({
      next: (dbScans) => {
        this.loading.set(false);
        this.scans.set(dbScans || []);
      },
      error: () => {
        this.loading.set(false);
        this.scans.set([]);
      }
    });
  }

  get filteredScans(): ScanRecord[] {
    const query = this.searchFilter().trim().toLowerCase();
    const filter = this.activeStatusFilter();

    return this.scans().filter(scan => {
      const matchesQuery = !query || 
        (scan.medicineName && scan.medicineName.toLowerCase().includes(query)) ||
        (scan.batchNumber && scan.batchNumber.toLowerCase().includes(query)) ||
        (scan.manufacturer && scan.manufacturer.toLowerCase().includes(query));

      const matchesStatus = filter === 'ALL' || scan.status === filter;
      return matchesQuery && matchesStatus;
    });
  }

  setStatusFilter(filter: 'ALL' | 'GENUINE_VALID' | 'EXPIRED' | 'RECALLED' | 'MISMATCH_SUSPECT' | 'UNKNOWN_UNREGISTERED') {
    this.activeStatusFilter.set(filter);
  }

  viewDetail(record: ScanRecord) {
    this.selectedDetail.set(record);
  }

  closeDetail() {
    this.selectedDetail.set(null);
  }

  clearSessionHistory() {
    if (confirm('Clear local session verification records?')) {
      try {
        localStorage.removeItem('pharma_session_scans');
      } catch (e) {}
      this.loadHistory();
    }
  }
}
