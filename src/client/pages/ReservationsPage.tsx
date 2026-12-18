import { useEffect, useState } from 'react';
import { BookCheck, BookUp, Info, XCircle } from 'lucide-react';
import { apiRequest } from '../api';
import { Reservation, User } from '../types';

type ResvFilter = 'ALL' | 'PENDING' | 'READY' | 'FULFILLED' | 'ENDED';

export function ReservationsPage({ user }: { user: User }) {
  const isStaff = user.role === 'LIBRARIAN' || user.role === 'ADMIN';
  const [items, setItems] = useState<Reservation[]>([]);
  const [filter, setFilter] = useState<ResvFilter>('ALL');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function load() {
    const res = await apiRequest<{ reservations: Reservation[] }>('/api/reservations');
    setItems(res.reservations);
  }

  useEffect(() => {
    load().catch((err: unknown) =>
      setError(err instanceof Error ? err.message : 'Không tải được dữ liệu')
    );
  }, []);

  async function handleCancel(id: number) {
    setError('');
    setMessage('');
    try {
      await apiRequest(`/api/reservations/${id}/cancel`, { method: 'POST' });
      setMessage('Đã hủy phiếu đặt trước.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể hủy');
    }
  }

  async function handleIssueFromReady(r: Reservation) {
    if (!r.held_copy_id) return;
    setError('');
    setMessage('');
    try {
      const res = await apiRequest<{ loan: { loan_code: string } }>('/api/loans', {
        method: 'POST',
        body: JSON.stringify({
          readerId: r.reader_id,
          copyId: r.held_copy_id,
          note: `Giao sách từ phiếu đặt trước #${r.id}`,
        }),
      });
      setMessage(
        `Đã lập phiếu mượn ${res.loan.loan_code} và hoàn tất phiếu đặt trước #${r.id}.`
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lập phiếu từ bản giữ chỗ');
    }
  }

  async function handleReaderRequestFromReady(r: Reservation) {
    setError('');
    setMessage('');
    try {
      const res = await apiRequest<{ loan: { loan_code: string } }>('/api/loans/request', {
        method: 'POST',
        body: JSON.stringify({
          bookId: r.book_id,
          note: `Nhận sách từ phiếu giữ chỗ #${r.id}`,
        }),
      });
      setMessage(
        `Đã gửi yêu cầu nhận sách ${res.loan.loan_code} cho bản sao đang giữ. Vui lòng nhận tại quầy.`
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gửi yêu cầu nhận sách');
    }
  }

  const statusClass: Record<Reservation['status'], string> = {
    PENDING: 'badge-amber',
    READY: 'badge-green',
    FULFILLED: 'badge-blue',
    CANCELLED: 'badge-gray',
    EXPIRED: 'badge-red',
  };

  const filtered = items.filter((r) => {
    if (filter === 'ALL') return true;
    if (filter === 'ENDED') return r.status === 'CANCELLED' || r.status === 'EXPIRED';
    return r.status === filter;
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

      <div className="alert alert-info">
        <span className="alert-left">
          <Info size={16} aria-hidden="true" />
          <span>
            <strong>Quy tắc hàng đợi:</strong> <code>PENDING</code> có hiệu lực 30 ngày ·{' '}
            <code>READY</code> giữ chỗ 3 ngày, quá hạn tự chuyển <code>EXPIRED</code> và nhường bản
            sao cho người kế tiếp.
          </span>
        </span>
      </div>

      <div className="toolbar">
        <div className="seg-tabs" role="tablist" aria-label="Lọc trạng thái đặt trước">
          <button
            type="button"
            className={`seg-tab ${filter === 'ALL' ? 'active' : ''}`}
            onClick={() => setFilter('ALL')}
          >
            Tất cả ({items.length})
          </button>
          <button
            type="button"
            className={`seg-tab ${filter === 'PENDING' ? 'active' : ''}`}
            onClick={() => setFilter('PENDING')}
          >
            Đang chờ ({items.filter((i) => i.status === 'PENDING').length})
          </button>
          <button
            type="button"
            className={`seg-tab ${filter === 'READY' ? 'active' : ''}`}
            onClick={() => setFilter('READY')}
          >
            Sẵn sàng nhận ({items.filter((i) => i.status === 'READY').length})
          </button>
          <button
            type="button"
            className={`seg-tab ${filter === 'FULFILLED' ? 'active' : ''}`}
            onClick={() => setFilter('FULFILLED')}
          >
            Hoàn tất ({items.filter((i) => i.status === 'FULFILLED').length})
          </button>
          <button
            type="button"
            className={`seg-tab ${filter === 'ENDED' ? 'active' : ''}`}
            onClick={() => setFilter('ENDED')}
          >
            Hủy / Hết hạn (
            {items.filter((i) => i.status === 'CANCELLED' || i.status === 'EXPIRED').length})
          </button>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                {user.role !== 'READER' && <th>Bạn đọc</th>}
                <th>Đầu sách</th>
                <th>Ngày đặt</th>
                <th>Hạn hiệu lực / Giữ chỗ</th>
                <th>Bản giữ</th>
                <th>Trạng thái</th>
                <th style={{ textAlign: 'right' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td className="tabular">#{r.id}</td>
                  {user.role !== 'READER' && (
                    <td>
                      <strong>{r.reader_name}</strong>{' '}
                      <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--color-muted-foreground)' }}>
                        ({r.reader_code})
                      </span>
                    </td>
                  )}
                  <td>
                    <div style={{ fontWeight: 600 }}>{r.book_title}</div>
                    <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--color-muted-foreground)' }}>
                      {r.isbn}
                    </div>
                  </td>
                  <td className="tabular">{r.reserved_at}</td>
                  <td className="tabular">{r.expires_at}</td>
                  <td>
                    {r.held_barcode ? (
                      <code className="mono">{r.held_barcode}</code>
                    ) : r.held_copy_id ? (
                      <code className="mono">Copy #{r.held_copy_id}</code>
                    ) : r.queue_position ? (
                      <span className="badge badge-amber tabular">Hàng đợi #{r.queue_position}</span>
                    ) : (
                      <span style={{ color: 'var(--color-muted-foreground)' }}>—</span>
                    )}
                  </td>
                  <td>
                    <span className={`badge ${statusClass[r.status]}`}>{r.status}</span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    {(r.status === 'PENDING' || r.status === 'READY') && (
                      <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {r.status === 'READY' && isStaff && r.held_copy_id && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => void handleIssueFromReady(r)}
                          >
                            <BookCheck size={13} aria-hidden="true" />
                            Giao sách &amp; Lập phiếu
                          </button>
                        )}
                        {r.status === 'READY' && user.role === 'READER' && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => void handleReaderRequestFromReady(r)}
                          >
                            <BookUp size={13} aria-hidden="true" />
                            Yêu cầu nhận sách
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => void handleCancel(r.id)}
                        >
                          <XCircle size={13} aria-hidden="true" />
                          Hủy đặt
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--color-muted-foreground)', padding: 28 }}>
                    Chưa có phiếu đặt trước nào trong mục này.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
