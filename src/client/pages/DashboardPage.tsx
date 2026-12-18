import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Repeat,
} from 'lucide-react';
import { apiRequest, downloadWithAuth, formatMoney } from '../api';
import { ReportSummary } from '../types';

function diffDays(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T00:00:00Z`).getTime();
  const b = new Date(`${toIso}T00:00:00Z`).getTime();
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

export function DashboardPage() {
  const [data, setData] = useState<ReportSummary | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<ReportSummary>('/api/reports/summary')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Không tải được thống kê'));
  }, []);

  if (error) {
    return (
      <div className="alert alert-error" role="alert">
        {error}
      </div>
    );
  }
  if (!data) {
    return <div className="card">Đang tải bảng điều khiển thư viện...</div>;
  }

  const { kpis, categoryStats, overdueLoans, topBooks, recentAudits } = data;
  const maxCopyCount = Math.max(1, ...categoryStats.map((c) => c.copyCount));
  const todayIso = new Date().toISOString().slice(0, 10);

  // Donut chart geometry (circumference = 2 * pi * 54 ≈ 339.29)
  const totalCopies = Math.max(1, kpis.totalCopies);
  const availCount = kpis.availableCopies;
  const borrowedCount = kpis.activeLoansCount;
  const otherCount = Math.max(0, kpis.totalCopies - availCount - borrowedCount);

  const C = 2 * Math.PI * 54;
  const availLen = (availCount / totalCopies) * C;
  const borrowedLen = (borrowedCount / totalCopies) * C;
  const otherLen = (otherCount / totalCopies) * C;
  const availPct = Math.round((availCount / totalCopies) * 100);

  return (
    <div>
      <div className="toolbar" style={{ justifyContent: 'flex-end', marginBottom: 14 }}>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => {
            const d = new Date().toISOString().slice(0, 10);
            void downloadWithAuth('/api/reports/export-csv', `bao-cao-thu-vien-${d}.csv`);
          }}
        >
          <Download size={15} aria-hidden="true" />
          Xuất báo cáo thống kê (.CSV)
        </button>
      </div>
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Đầu sách / Bản sao</span>
            <span className="kpi-icon">
              <BookOpen size={16} aria-hidden="true" />
            </span>
          </div>
          <div className="kpi-value tabular">
            {kpis.totalTitles}{' '}
            <span style={{ fontSize: '0.95rem', color: 'var(--color-muted-foreground)', fontWeight: 500 }}>
              / {kpis.totalCopies} bản
            </span>
          </div>
          <div className="kpi-sub">Sẵn sàng trên kệ: {kpis.availableCopies} bản</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Phiếu đang mượn</span>
            <span className="kpi-icon">
              <Repeat size={16} aria-hidden="true" />
            </span>
          </div>
          <div className="kpi-value tabular">{kpis.activeLoansCount}</div>
          <div className="kpi-sub">Đang lưu thông ngoài thư viện</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Phiếu quá hạn</span>
            <span className={`kpi-icon ${kpis.overdueLoansCount > 0 ? 'warn' : 'ok'}`}>
              <AlertTriangle size={16} aria-hidden="true" />
            </span>
          </div>
          <div
            className="kpi-value tabular"
            style={{ color: kpis.overdueLoansCount > 0 ? 'var(--color-destructive)' : 'var(--color-success)' }}
          >
            {kpis.overdueLoansCount}
          </div>
          <div className="kpi-sub">Cần đôn đốc thu hồi tại quầy</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Đặt trước hoạt động</span>
            <span className="kpi-icon gold">
              <CalendarClock size={16} aria-hidden="true" />
            </span>
          </div>
          <div className="kpi-value tabular">{kpis.pendingReservationsCount}</div>
          <div className="kpi-sub">PENDING &amp; READY giữ chỗ</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Phí phạt (Đã thu)</span>
            <span className="kpi-icon gold">
              <CreditCard size={16} aria-hidden="true" />
            </span>
          </div>
          <div className="kpi-value tabular" style={{ fontSize: '1.35rem' }}>
            {formatMoney(kpis.paidFinesTotal)}
          </div>
          <div className="kpi-sub">
            Chưa thu:{' '}
            <strong style={{ color: kpis.unpaidFinesTotal > 0 ? 'var(--color-destructive)' : 'inherit' }}>
              {formatMoney(kpis.unpaidFinesTotal)}
            </strong>
          </div>
        </div>
      </div>

      <div className="two-col" style={{ marginBottom: 18 }}>
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Tỷ lệ Trạng thái Kho sách</h2>
            <span className="badge badge-blue tabular">{kpis.totalCopies} bản sao</span>
          </div>
          <div className="donut-wrap">
            <svg width="144" height="144" viewBox="0 0 144 144" aria-label="Biểu đồ tỷ lệ trạng thái bản sao">
              <circle cx="72" cy="72" r="54" fill="none" stroke="var(--color-muted)" strokeWidth="18" />
              <circle
                cx="72"
                cy="72"
                r="54"
                fill="none"
                stroke="#1E3A5F"
                strokeWidth="18"
                strokeDasharray={`${availLen} ${C}`}
                transform="rotate(-90 72 72)"
              />
              <circle
                cx="72"
                cy="72"
                r="54"
                fill="none"
                stroke="#D97706"
                strokeWidth="18"
                strokeDasharray={`${borrowedLen} ${C}`}
                strokeDashoffset={-availLen}
                transform="rotate(-90 72 72)"
              />
              {otherLen > 0 && (
                <circle
                  cx="72"
                  cy="72"
                  r="54"
                  fill="none"
                  stroke="#2563EB"
                  strokeWidth="18"
                  strokeDasharray={`${otherLen} ${C}`}
                  strokeDashoffset={-(availLen + borrowedLen)}
                  transform="rotate(-90 72 72)"
                />
              )}
              <text
                x="72"
                y="68"
                textAnchor="middle"
                fontSize="22"
                fontWeight="700"
                fill="#0F172A"
              >
                {availPct}%
              </text>
              <text x="72" y="86" textAnchor="middle" fontSize="11" fill="#475569">
                Sẵn sàng
              </text>
            </svg>

            <div className="donut-legend">
              <div className="legend-item">
                <span>
                  <span className="legend-dot" style={{ background: '#1E3A5F' }} />
                  Sẵn sàng trên kệ
                </span>
                <strong className="tabular">{availCount} bản</strong>
              </div>
              <div className="legend-item">
                <span>
                  <span className="legend-dot" style={{ background: '#D97706' }} />
                  Đang được mượn
                </span>
                <strong className="tabular">{borrowedCount} bản</strong>
              </div>
              <div className="legend-item">
                <span>
                  <span className="legend-dot" style={{ background: '#2563EB' }} />
                  Giữ chỗ / Khác
                </span>
                <strong className="tabular">{otherCount} bản</strong>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Phân bố Kho sách theo Thể loại</h2>
            <span style={{ fontSize: '0.78rem', color: 'var(--color-muted-foreground)' }}>
              {categoryStats.length} thể loại
            </span>
          </div>
          {categoryStats.map((cat) => (
            <div key={cat.id} className="bar-row">
              <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>{cat.name}</div>
              <div className="bar-track" aria-label={`${cat.name}: ${cat.copyCount} bản`}>
                <div
                  className="bar-fill-avail"
                  style={{ width: `${Math.round((cat.copyCount / maxCopyCount) * 100)}%` }}
                />
              </div>
              <div style={{ textAlign: 'right', fontSize: '0.78rem', color: 'var(--color-muted-foreground)' }} className="tabular">
                {cat.bookCount} đầu · {cat.copyCount} bản
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="two-col" style={{ marginBottom: 18 }}>
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Cảnh báo Phiếu quá hạn</h2>
            <span className={`badge ${overdueLoans.length > 0 ? 'badge-red' : 'badge-green'}`}>
              {overdueLoans.length} phiếu
            </span>
          </div>
          {overdueLoans.length === 0 ? (
            <p style={{ color: 'var(--color-success)', margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
              <CheckCircle2 size={16} aria-hidden="true" />
              Không có phiếu mượn nào quá hạn.
            </p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Mã phiếu</th>
                    <th>Bạn đọc</th>
                    <th>Đầu sách</th>
                    <th>Hạn trả</th>
                    <th>Trễ</th>
                  </tr>
                </thead>
                <tbody>
                  {overdueLoans.map((l) => (
                    <tr key={l.id}>
                      <td><code className="mono">{l.loan_code}</code></td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{l.reader_name}</div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--color-muted-foreground)' }}>
                          {l.reader_code}
                        </div>
                      </td>
                      <td>{l.book_title}</td>
                      <td className="tabular">{l.due_date}</td>
                      <td>
                        <span className="badge badge-red tabular">
                          {diffDays(l.due_date, todayIso)} ngày
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Đầu sách được Mượn nhiều nhất</h2>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Hạng</th>
                  <th>Tên sách</th>
                  <th style={{ textAlign: 'right' }}>Lượt mượn</th>
                </tr>
              </thead>
              <tbody>
                {topBooks.map((b, idx) => (
                  <tr key={b.book_id}>
                    <td>
                      <span className={`badge ${idx === 0 ? 'badge-amber' : 'badge-gray'} tabular`}>
                        #{idx + 1}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{b.title}</div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--color-muted-foreground)' }}>
                        {b.author}
                      </div>
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }} className="tabular">
                      {b.borrow_count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Nhật ký Hoạt động Hệ thống gần đây</h2>
          <span style={{ fontSize: '0.78rem', color: 'var(--color-muted-foreground)' }}>
            8 thao tác mới nhất
          </span>
        </div>
        <div className="timeline">
          {recentAudits.map((a) => (
            <div key={a.id} className="timeline-item">
              <span className="kpi-icon" style={{ width: 28, height: 28, flexShrink: 0 }}>
                <Clock size={14} aria-hidden="true" />
              </span>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                  <span className="badge badge-blue">{a.action}</span>
                  <span style={{ fontSize: '0.86rem', fontWeight: 500 }}>{a.detail}</span>
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--color-muted-foreground)', marginTop: 2 }}>
                  Thực hiện bởi <strong>{a.actor_name}</strong> · <span className="tabular">{a.created_at}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
