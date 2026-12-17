import { useEffect, useState } from 'react';
import { apiRequest, formatMoney } from '../api';
import { ReportSummary } from '../types';

export function DashboardPage() {
  const [data, setData] = useState<ReportSummary | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<ReportSummary>('/api/reports/summary')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Không tải được thống kê'));
  }, []);

  if (error) return <div className="alert alert-error">{error}</div>;
  if (!data) return <div className="card">Đang tải bảng điều khiển...</div>;

  const { kpis, categoryStats, overdueLoans, topBooks, recentAudits } = data;
  const maxCopyCount = Math.max(1, ...categoryStats.map((c) => c.copyCount));

  return (
    <div>
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Đầu sách / Bản sao</div>
          <div className="kpi-value">
            {kpis.totalTitles} <span style={{ fontSize: 15, color: '#5b6472' }}>/ {kpis.totalCopies}</span>
          </div>
          <div className="kpi-sub">Sẵn sàng trên kệ: {kpis.availableCopies} bản</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Phiếu đang mượn</div>
          <div className="kpi-value">{kpis.activeLoansCount}</div>
          <div className="kpi-sub">Đang lưu thông ngoài thư viện</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Phiếu quá hạn</div>
          <div className="kpi-value" style={{ color: kpis.overdueLoansCount > 0 ? '#b91c1c' : '#15803d' }}>
            {kpis.overdueLoansCount}
          </div>
          <div className="kpi-sub">Cần nhắc trả sách tại quầy</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Đặt trước đang chờ</div>
          <div className="kpi-value">{kpis.pendingReservationsCount}</div>
          <div className="kpi-sub">Hàng đợi giữ chỗ sách</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Phí phạt (Đã thu / Chờ)</div>
          <div className="kpi-value" style={{ fontSize: 19 }}>{formatMoney(kpis.paidFinesTotal)}</div>
          <div className="kpi-sub">Chưa thu: {formatMoney(kpis.unpaidFinesTotal)}</div>
        </div>
      </div>

      <div className="two-col" style={{ marginBottom: 18 }}>
        <div className="card">
          <h3 style={{ marginTop: 0, fontFamily: 'var(--font-serif)', color: 'var(--navy-900)' }}>
            Phân bố kho sách theo thể loại
          </h3>
          {categoryStats.map((cat) => (
            <div key={cat.id} className="bar-row">
              <div style={{ fontSize: 13, fontWeight: 500 }}>{cat.name}</div>
              <div className="bar-track">
                <div
                  className="bar-fill"
                  style={{ width: `${Math.round((cat.copyCount / maxCopyCount) * 100)}%` }}
                />
              </div>
              <div style={{ textAlign: 'right', fontSize: 12, color: '#5b6472' }}>
                {cat.copyCount} bản
              </div>
            </div>
          ))}
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0, fontFamily: 'var(--font-serif)', color: 'var(--navy-900)' }}>
            Đầu sách được mượn nhiều nhất
          </h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tên sách</th>
                  <th style={{ textAlign: 'right' }}>Lượt mượn</th>
                </tr>
              </thead>
              <tbody>
                {topBooks.map((b) => (
                  <tr key={b.book_id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{b.title}</div>
                      <div style={{ fontSize: 12, color: '#5b6472' }}>{b.author}</div>
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{b.borrow_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="two-col">
        <div className="card">
          <h3 style={{ marginTop: 0, fontFamily: 'var(--font-serif)', color: 'var(--navy-900)' }}>
            Cảnh báo phiếu quá hạn
          </h3>
          {overdueLoans.length === 0 ? (
            <p style={{ color: '#15803d', margin: 0 }}>Không có phiếu mượn nào quá hạn.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Mã phiếu</th>
                    <th>Bạn đọc</th>
                    <th>Sách</th>
                    <th>Hạn trả</th>
                  </tr>
                </thead>
                <tbody>
                  {overdueLoans.map((l) => (
                    <tr key={l.id}>
                      <td><code>{l.loan_code}</code></td>
                      <td>{l.reader_name}</td>
                      <td>{l.book_title}</td>
                      <td><span className="badge badge-red">{l.due_date}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0, fontFamily: 'var(--font-serif)', color: 'var(--navy-900)' }}>
            Nhật ký hệ thống gần đây
          </h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Thao tác</th>
                  <th>Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {recentAudits.map((a) => (
                  <tr key={a.id}>
                    <td><span className="badge badge-blue">{a.action}</span></td>
                    <td>
                      <div style={{ fontSize: 13 }}>{a.detail}</div>
                      <div style={{ fontSize: 11, color: '#5b6472' }}>Bởi {a.actor_name}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
