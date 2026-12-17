import { useEffect, useState } from 'react';
import { XCircle } from 'lucide-react';
import { apiRequest } from '../api';
import { Reservation, User } from '../types';

export function ReservationsPage({ user }: { user: User }) {
  const [items, setItems] = useState<Reservation[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function load() {
    const res = await apiRequest<{ reservations: Reservation[] }>('/api/reservations');
    setItems(res.reservations);
  }

  useEffect(() => {
    void load();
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

  const statusClass: Record<Reservation['status'], string> = {
    PENDING: 'badge-amber',
    READY: 'badge-green',
    FULFILLED: 'badge-blue',
    CANCELLED: 'badge-gray',
    EXPIRED: 'badge-red',
  };

  return (
    <div>
      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="card" style={{ marginBottom: 14, padding: '12px 16px', fontSize: 13, color: '#4b5563' }}>
        <strong>Quy tắc hàng đợi:</strong> PENDING: hiệu lực 30 ngày · READY: giữ chỗ 3 ngày, quá hạn
        tự chuyển <code>EXPIRED</code> và nhường bản sao cho người kế tiếp.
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
                <th>Trạng thái</th>
                <th style={{ textAlign: 'right' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.id}>
                  <td>#{r.id}</td>
                  {user.role !== 'READER' && (
                    <td>
                      <strong>{r.reader_name}</strong>{' '}
                      <span style={{ fontSize: 12, color: '#5b6472' }}>({r.reader_code})</span>
                    </td>
                  )}
                  <td>
                    <div style={{ fontWeight: 600 }}>{r.book_title}</div>
                    <div style={{ fontSize: 12, color: '#5b6472' }}>ISBN: {r.isbn}</div>
                  </td>
                  <td>{r.reserved_at}</td>
                  <td>{r.expires_at}</td>
                  <td>
                    <span className={`badge ${statusClass[r.status]}`}>{r.status}</span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    {(r.status === 'PENDING' || r.status === 'READY') && (
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => void handleCancel(r.id)}
                      >
                        <XCircle size={13} />
                        Hủy đặt
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: '#5b6472', padding: 24 }}>
                    Chưa có phiếu đặt trước nào.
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
