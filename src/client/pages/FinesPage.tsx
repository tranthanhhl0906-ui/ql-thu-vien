import { useEffect, useState } from 'react';
import { Check, FileText, Printer, Search, ShieldOff, X } from 'lucide-react';
import { apiRequest, formatMoney } from '../api';
import { Modal } from '../components/Modal';
import { Fine, User } from '../types';

type FineFilter = 'ALL' | 'UNPAID' | 'PAID' | 'WAIVED';

export function FinesPage({ user }: { user: User }) {
  const isStaff = user.role === 'LIBRARIAN' || user.role === 'ADMIN';
  const [fines, setFines] = useState<Fine[]>([]);
  const [filter, setFilter] = useState<FineFilter>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [receiptFine, setReceiptFine] = useState<Fine | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function load() {
    const res = await apiRequest<{ fines: Fine[] }>('/api/fines');
    setFines(res.fines);
  }

  useEffect(() => {
    load().catch((err: unknown) =>
      setError(err instanceof Error ? err.message : 'Không tải được dữ liệu')
    );
  }, []);

  async function handleAction(fineId: number, action: 'pay' | 'waive') {
    setError('');
    setMessage('');
    try {
      await apiRequest(`/api/fines/${fineId}/${action}`, { method: 'POST' });
      setMessage(action === 'pay' ? 'Đã xác nhận thu phí phạt.' : 'Đã miễn giảm phí phạt.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Thao tác thất bại');
    }
  }

  const totalUnpaid = fines
    .filter((f) => f.status === 'UNPAID')
    .reduce((s, f) => s + f.amount, 0);
  const totalPaid = fines
    .filter((f) => f.status === 'PAID')
    .reduce((s, f) => s + f.amount, 0);
  const totalWaived = fines
    .filter((f) => f.status === 'WAIVED')
    .reduce((s, f) => s + f.amount, 0);

  const filtered = fines.filter((f) => {
    if (filter !== 'ALL' && f.status !== filter) return false;
    if (!searchTerm.trim()) return true;
    const kw = searchTerm.trim().toLowerCase();
    return (
      (f.loan_code ?? '').toLowerCase().includes(kw) ||
      (f.reader_name ?? '').toLowerCase().includes(kw) ||
      (f.reader_code ?? '').toLowerCase().includes(kw) ||
      (f.book_title ?? '').toLowerCase().includes(kw)
    );
  });

  return (
    <div>
      {message && (
        <div className="alert alert-success" role="status">
          <span>{message}</span>
        </div>
      )}
      {error && (
        <div className="alert alert-error" role="alert">
          <span>{error}</span>
        </div>
      )}

      <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <div className="kpi-card">
          <div className="kpi-label">Chưa thanh toán</div>
          <div
            className="kpi-value tabular"
            style={{ color: totalUnpaid > 0 ? 'var(--color-destructive)' : 'var(--color-success)' }}
          >
            {formatMoney(totalUnpaid)}
          </div>
          <div className="kpi-sub">
            {fines.filter((f) => f.status === 'UNPAID').length} khoản cần thu
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Đã thu tại quầy</div>
          <div className="kpi-value tabular" style={{ color: 'var(--color-success)' }}>
            {formatMoney(totalPaid)}
          </div>
          <div className="kpi-sub">
            {fines.filter((f) => f.status === 'PAID').length} khoản đã hoàn tất
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Đã miễn giảm</div>
          <div className="kpi-value tabular" style={{ color: 'var(--color-info)' }}>
            {formatMoney(totalWaived)}
          </div>
          <div className="kpi-sub">
            {fines.filter((f) => f.status === 'WAIVED').length} khoản miễn hợp lệ
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <div className="toolbar-group" style={{ flex: 1 }}>
            <div className="search-box">
              <Search size={16} className="search-icon" aria-hidden="true" />
              <input
                className="input"
                style={{ width: '100%', paddingLeft: 36, paddingRight: searchTerm ? 34 : 12 }}
                placeholder="Tìm theo mã phiếu, bạn đọc, tên sách..."
                aria-label="Tìm kiếm phí phạt"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button
                  type="button"
                  className="search-clear"
                  aria-label="Xóa tìm kiếm"
                  onClick={() => setSearchTerm('')}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="seg-tabs" role="tablist" aria-label="Lọc trạng thái phí phạt">
              <button
                type="button"
                className={`seg-tab ${filter === 'ALL' ? 'active' : ''}`}
                onClick={() => setFilter('ALL')}
              >
                Tất cả ({fines.length})
              </button>
              <button
                type="button"
                className={`seg-tab ${filter === 'UNPAID' ? 'active' : ''}`}
                onClick={() => setFilter('UNPAID')}
              >
                Chưa thu
              </button>
              <button
                type="button"
                className={`seg-tab ${filter === 'PAID' ? 'active' : ''}`}
                onClick={() => setFilter('PAID')}
              >
                Đã thu
              </button>
              <button
                type="button"
                className={`seg-tab ${filter === 'WAIVED' ? 'active' : ''}`}
                onClick={() => setFilter('WAIVED')}
              >
                Đã miễn
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Mã phiếu</th>
                <th>Bạn đọc</th>
                <th>Sách</th>
                <th>Trễ</th>
                <th>Số tiền</th>
                <th>Lý do</th>
                <th>Trạng thái</th>
                <th style={{ textAlign: 'right' }}>Xử lý / Biên bản</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((f) => (
                <tr key={f.id}>
                  <td>
                    <code className="mono">{f.loan_code}</code>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{f.reader_name}</div>
                    <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--color-muted-foreground)' }}>
                      {f.reader_code}
                    </div>
                  </td>
                  <td>{f.book_title}</td>
                  <td className="tabular">{f.days_late} ngày</td>
                  <td>
                    <strong className="tabular">{formatMoney(f.amount)}</strong>
                  </td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--color-muted-foreground)' }}>
                    {f.reason}
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        f.status === 'PAID'
                          ? 'badge-green'
                          : f.status === 'WAIVED'
                            ? 'badge-blue'
                            : 'badge-red'
                      }`}
                    >
                      {f.status === 'PAID'
                        ? `Đã thu (${f.paid_at})`
                        : f.status === 'WAIVED'
                          ? `Đã miễn (${f.paid_at})`
                          : 'Chưa thanh toán'}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setReceiptFine(f)}
                      >
                        <FileText size={13} aria-hidden="true" /> Biên bản
                      </button>
                      {isStaff && f.status === 'UNPAID' && (
                        <>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => void handleAction(f.id, 'pay')}
                          >
                            <Check size={13} aria-hidden="true" /> Thu phí
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => void handleAction(f.id, 'waive')}
                          >
                            <ShieldOff size={13} aria-hidden="true" /> Miễn
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--color-muted-foreground)', padding: 28 }}>
                    Không có khoản phí phạt nào phù hợp.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {receiptFine && (
        <Modal
          title={`Biên bản Xử lý Vi phạm — BB-${receiptFine.loan_code || receiptFine.id}`}
          onClose={() => setReceiptFine(null)}
          footer={
            <button type="button" className="btn btn-primary" onClick={() => window.print()}>
              <Printer size={15} aria-hidden="true" />
              In biên bản
            </button>
          }
        >
          <div
            style={{
              background: 'var(--color-background)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              padding: 18,
              display: 'grid',
              gap: 10,
              fontSize: '0.88rem',
            }}
          >
            <div style={{ textAlign: 'center', borderBottom: '1px dashed var(--color-border)', paddingBottom: 10 }}>
              <strong style={{ fontSize: '0.96rem', display: 'block' }}>
                THƯ VIỆN ĐẠI HỌC THĂNG LONG — QLTHUVIEN
              </strong>
              <span style={{ fontSize: '0.8rem', color: 'var(--color-muted-foreground)' }}>
                BIÊN BẢN PHÍ PHẠT QUÁ HẠN / BỒI THƯỜNG HƯ HỎNG, MẤT SÁCH
              </span>
            </div>
            <div>
              <strong>Mã biên bản:</strong> <code className="mono">BB-{receiptFine.loan_code || receiptFine.id}</code>
            </div>
            <div>
              <strong>Độc giả:</strong> {receiptFine.reader_name} (<code className="mono">{receiptFine.reader_code}</code>)
            </div>
            <div>
              <strong>Tài liệu liên quan:</strong> {receiptFine.book_title} (Phiếu <code className="mono">{receiptFine.loan_code}</code>)
            </div>
            <div>
              <strong>Số ngày quá hạn:</strong> <span className="tabular">{receiptFine.days_late} ngày</span>
            </div>
            <div>
              <strong>Diễn giải vi phạm &amp; Mức đền bù:</strong> {receiptFine.reason}
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingTop: 10,
                borderTop: '1px dashed var(--color-border)',
              }}
            >
              <span>
                <strong>Trạng thái:</strong>{' '}
                {receiptFine.status === 'PAID'
                  ? `Đã thanh toán (${receiptFine.paid_at})`
                  : receiptFine.status === 'WAIVED'
                    ? `Đã miễn giảm (${receiptFine.paid_at})`
                    : 'Chưa thanh toán'}
              </span>
              <strong className="tabular" style={{ fontSize: '1.15rem', color: 'var(--color-destructive)' }}>
                {formatMoney(receiptFine.amount)}
              </strong>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
