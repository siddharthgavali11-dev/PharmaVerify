import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PharmaService } from '../../services/pharma.service';

@Component({
  selector: 'app-admin-analytics',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="admin-page">
      <div class="page-header">
        <div>
          <h1>Surveillance Analytics &amp; Safety Trends</h1>
          <p class="subtitle">Aggregated trends generated from PostgreSQL database records and verification telemetry.</p>
        </div>
        <div class="filter-tabs">
          <button [class.active]="timeRange() === '14d'" (click)="setTimeRange('14d')">Last 14 Days</button>
          <button [class.active]="timeRange() === 'all'" (click)="setTimeRange('all')">All Time</button>
        </div>
      </div>

      <!-- KEY ANALYTICS KPI STRIP -->
      <section class="analytics-kpi-grid">
        <div class="a-card">
          <span class="a-label">Total Verification Events</span>
          <strong class="a-val">{{ analyticsData()?.totalScans ?? 0 }}</strong>
          <span class="a-sub">Logged in database audit table</span>
        </div>
        <div class="a-card">
          <span class="a-label">Authentic Compliance Rate</span>
          <strong class="a-val text-green">{{ getAuthenticRate() }}%</strong>
          <span class="a-sub">{{ getGenuineCount() }} confirmed genuine</span>
        </div>
        <div class="a-card">
          <span class="a-label">Counterfeit / Risk Interception</span>
          <strong class="a-val text-red">{{ getRiskRate() }}%</strong>
          <span class="a-sub">{{ getRiskCount() }} suspicious / unregistered</span>
        </div>
        <div class="a-card">
          <span class="a-label">Registered System Users</span>
          <strong class="a-val text-blue">{{ analyticsData()?.totalUsers ?? 0 }}</strong>
          <span class="a-sub">Clinicians and administrators</span>
        </div>
      </section>

      <!-- TWO-COLUMN CHARTS SECTION -->
      <section class="charts-grid">
        <!-- CHART 1: DAILY VERIFICATION ACTIVITY (REAL DATA) -->
        <div class="chart-card">
          <div class="chart-header">
            <h3>Daily Verification Activity</h3>
            <span class="chart-badge">PostgreSQL Timestamp Aggregation</span>
          </div>
          <p class="chart-desc">Actual scan volume executed per calendar day over the last 14 days:</p>

          @if (loading()) {
            <div class="chart-loading">Computing timeline metrics...</div>
          } @else if (getActivityTimeline().length === 0) {
            <div class="chart-empty">No activity records logged in this timeframe.</div>
          } @else {
            <div class="timeline-bars-wrap">
              @for (point of getActivityTimeline(); track point.date) {
                <div class="bar-col">
                  <span class="bar-count">{{ point.count }}</span>
                  <div class="bar-track">
                    <div 
                      class="bar-fill" 
                      [style.height.%]="getBarHeightPercent(point.count)"
                      [title]="point.date + ': ' + point.count + ' scans'"
                    ></div>
                  </div>
                  <span class="bar-date">{{ point.date }}</span>
                </div>
              }
            </div>
          }
        </div>

        <!-- CHART 2: SAFETY VERDICT DISTRIBUTION -->
        <div class="chart-card">
          <div class="chart-header">
            <h3>Safety Verdict Breakdown</h3>
            <span class="chart-badge">Classification Engine</span>
          </div>
          <p class="chart-desc">Proportional distribution of pharmaceutical classifications:</p>

          @if (loading()) {
            <div class="chart-loading">Computing distribution metrics...</div>
          } @else {
            <div class="verdict-breakdown-list">
              <div class="verdict-row">
                <div class="v-meta">
                  <span class="v-dot dot-green"></span>
                  <span class="v-name">Genuine &amp; Valid</span>
                  <span class="v-val">{{ getStatusCount('GENUINE_VALID') }}</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill fill-green" [style.width.%]="getStatusPercent('GENUINE_VALID')"></div>
                </div>
                <span class="v-pct">{{ getStatusPercent('GENUINE_VALID') }}%</span>
              </div>

              <div class="verdict-row">
                <div class="v-meta">
                  <span class="v-dot dot-gray"></span>
                  <span class="v-name">Unregistered / Counterfeit Suspect</span>
                  <span class="v-val">{{ getStatusCount('UNKNOWN_UNREGISTERED') }}</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill fill-gray" [style.width.%]="getStatusPercent('UNKNOWN_UNREGISTERED')"></div>
                </div>
                <span class="v-pct">{{ getStatusPercent('UNKNOWN_UNREGISTERED') }}%</span>
              </div>

              <div class="verdict-row">
                <div class="v-meta">
                  <span class="v-dot dot-orange"></span>
                  <span class="v-name">Expired Packaging</span>
                  <span class="v-val">{{ getStatusCount('EXPIRED') }}</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill fill-orange" [style.width.%]="getStatusPercent('EXPIRED')"></div>
                </div>
                <span class="v-pct">{{ getStatusPercent('EXPIRED') }}%</span>
              </div>

              <div class="verdict-row">
                <div class="v-meta">
                  <span class="v-dot dot-red"></span>
                  <span class="v-name">Regulatory Recalls</span>
                  <span class="v-val">{{ getStatusCount('RECALLED') }}</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill fill-red" [style.width.%]="getStatusPercent('RECALLED')"></div>
                </div>
                <span class="v-pct">{{ getStatusPercent('RECALLED') }}%</span>
              </div>

              <div class="verdict-row">
                <div class="v-meta">
                  <span class="v-dot dot-yellow"></span>
                  <span class="v-name">Packaging Mismatches</span>
                  <span class="v-val">{{ getStatusCount('MISMATCH_SUSPECT') }}</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill fill-yellow" [style.width.%]="getStatusPercent('MISMATCH_SUSPECT')"></div>
                </div>
                <span class="v-pct">{{ getStatusPercent('MISMATCH_SUSPECT') }}%</span>
              </div>
            </div>
          }
        </div>
      </section>

      <!-- USER GROWTH & RECENT SUMMARY -->
      <section class="admin-panel-card">
        <div class="panel-header">
          <div>
            <h3>User Registration Trends</h3>
            <p class="panel-sub">Cumulative account creation by monthly periods from PostgreSQL user records.</p>
          </div>
        </div>
        <div class="growth-pills-row">
          @for (item of getUserGrowthEntries(); track item.month) {
            <div class="growth-card">
              <span class="growth-month">{{ item.month }}</span>
              <strong class="growth-count">{{ item.count }} accounts</strong>
              <span class="growth-sub">Active in registry</span>
            </div>
          }
        </div>
      </section>
    </div>
  `,
  styles: [`
    .admin-page { display: flex; flex-direction: column; gap: 20px; }
    .page-header { display: flex; justify-content: space-between; align-items: flex-start; }
    .page-header h1 { font-size: 1.45rem; font-weight: 800; color: #0f172a; margin-bottom: 4px; }
    .subtitle { font-size: 0.86rem; color: #64748b; margin-bottom: 0; }
    .filter-tabs { display: flex; gap: 6px; }
    .filter-tabs button {
      background: #ffffff; border: 1px solid #cbd5e1; border-radius: 6px;
      padding: 6px 12px; font-size: 0.78rem; font-weight: 700; color: #475569; cursor: pointer;
    }
    .filter-tabs button.active { background: #0284c7; color: #ffffff; border-color: #0284c7; }

    .analytics-kpi-grid {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px;
    }
    .a-card {
      background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px;
      display: flex; flex-direction: column; gap: 4px; box-shadow: 0 1px 3px rgba(0,0,0,0.04);
    }
    .a-label { font-size: 0.74rem; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.04em; }
    .a-val { font-size: 1.8rem; font-weight: 800; color: #0f172a; line-height: 1.1; margin: 4px 0; }
    .a-sub { font-size: 0.76rem; color: #94a3b8; }
    .text-green { color: #16a34a !important; }
    .text-red { color: #dc2626 !important; }
    .text-blue { color: #0284c7 !important; }

    .charts-grid {
      display: grid; grid-template-columns: 1fr 1fr; gap: 20px;
    }
    @media (max-width: 900px) {
      .charts-grid { grid-template-columns: 1fr; }
    }
    .chart-card {
      background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px;
      padding: 22px; box-shadow: 0 1px 3px rgba(0,0,0,0.04); display: flex; flex-direction: column;
    }
    .chart-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
    .chart-header h3 { font-size: 1.05rem; font-weight: 800; color: #0f172a; margin: 0; }
    .chart-badge { font-size: 0.68rem; font-weight: 700; color: #0369a1; background: #e0f2fe; padding: 2px 8px; border-radius: 4px; }
    .chart-desc { font-size: 0.8rem; color: #64748b; margin-bottom: 20px; }

    .timeline-bars-wrap {
      display: flex; align-items: flex-end; justify-content: space-between;
      gap: 8px; height: 180px; padding-top: 10px; border-bottom: 1px solid #e2e8f0;
    }
    .bar-col {
      flex: 1; display: flex; flex-direction: column; align-items: center; gap: 6px; height: 100%;
    }
    .bar-count { font-size: 0.7rem; font-weight: 700; color: #475569; }
    .bar-track {
      flex: 1; width: 100%; max-width: 28px; background: #f1f5f9; border-radius: 4px 4px 0 0;
      display: flex; align-items: flex-end;
    }
    .bar-fill {
      width: 100%; background: #0284c7; border-radius: 4px 4px 0 0; min-height: 4px;
      transition: height 0.3s ease;
    }
    .bar-date {
      font-size: 0.65rem; color: #94a3b8; font-weight: 600; white-space: nowrap; transform: rotate(-45deg);
      margin-top: 8px; margin-bottom: 8px;
    }

    .verdict-breakdown-list { display: flex; flex-direction: column; gap: 14px; }
    .verdict-row { display: flex; flex-direction: column; gap: 4px; }
    .v-meta { display: flex; align-items: center; justify-content: space-between; font-size: 0.82rem; }
    .v-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; margin-right: 6px; }
    .dot-green { background: #16a34a; }
    .dot-gray { background: #64748b; }
    .dot-orange { background: #ea580c; }
    .dot-red { background: #dc2626; }
    .dot-yellow { background: #ca8a04; }
    .v-name { font-weight: 600; color: #334155; flex: 1; }
    .v-val { font-weight: 700; color: #0f172a; margin-right: 8px; }
    .progress-track { height: 8px; background: #f1f5f9; border-radius: 4px; overflow: hidden; }
    .progress-fill { height: 100%; border-radius: 4px; transition: width 0.3s ease; }
    .fill-green { background: #16a34a; }
    .fill-gray { background: #64748b; }
    .fill-orange { background: #ea580c; }
    .fill-red { background: #dc2626; }
    .fill-yellow { background: #ca8a04; }
    .v-pct { font-size: 0.74rem; font-weight: 700; color: #64748b; align-self: flex-end; }

    .admin-panel-card {
      background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 22px;
    }
    .growth-pills-row { display: flex; gap: 14px; flex-wrap: wrap; margin-top: 14px; }
    .growth-card {
      background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;
      padding: 12px 18px; display: flex; flex-direction: column; gap: 2px;
    }
    .growth-month { font-size: 0.74rem; font-weight: 700; color: #64748b; }
    .growth-count { font-size: 1.15rem; font-weight: 800; color: #0f172a; }
    .growth-sub { font-size: 0.7rem; color: #94a3b8; }
    .chart-loading, .chart-empty { padding: 30px; text-align: center; color: #64748b; font-size: 0.86rem; }
  `]
})
export class AdminAnalyticsComponent implements OnInit {
  private readonly pharma = inject(PharmaService);

  analyticsData = signal<any>(null);
  loading = signal(true);
  timeRange = signal<'14d' | 'all'>('14d');

  ngOnInit() {
    this.loadAnalytics();
  }

  loadAnalytics() {
    this.loading.set(true);
    this.pharma.getAdminAnalytics().subscribe({
      next: (data) => {
        this.analyticsData.set(data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  setTimeRange(range: '14d' | 'all') {
    this.timeRange.set(range);
  }

  getActivityTimeline(): { date: string; count: number }[] {
    return this.analyticsData()?.activityTimeline || [];
  }

  getBarHeightPercent(count: number): number {
    const list = this.getActivityTimeline();
    const max = Math.max(...list.map(i => i.count), 1);
    return Math.max(Math.round((count / max) * 100), 5);
  }

  getStatusCount(status: string): number {
    return this.analyticsData()?.statusBreakdown?.[status] || 0;
  }

  getStatusPercent(status: string): number {
    const total = this.analyticsData()?.totalScans || 0;
    const count = this.getStatusCount(status);
    return total > 0 ? Math.round((count / total) * 100) : 0;
  }

  getGenuineCount(): number {
    return this.getStatusCount('GENUINE_VALID');
  }

  getRiskCount(): number {
    return this.getStatusCount('UNKNOWN_UNREGISTERED') + this.getStatusCount('MISMATCH_SUSPECT') + this.getStatusCount('RECALLED');
  }

  getAuthenticRate(): number {
    const total = this.analyticsData()?.totalScans || 0;
    return total > 0 ? Math.round((this.getGenuineCount() / total) * 100) : 0;
  }

  getRiskRate(): number {
    const total = this.analyticsData()?.totalScans || 0;
    return total > 0 ? Math.round((this.getRiskCount() / total) * 100) : 0;
  }

  getUserGrowthEntries(): { month: string; count: number }[] {
    const growth = this.analyticsData()?.usersGrowth || {};
    return Object.keys(growth).map(m => ({ month: m, count: growth[m] }));
  }
}
