import { useEffect, useState } from 'react';
import { Check, ShieldOff } from 'lucide-react';
import { apiRequest, formatMoney } from '../api';
import { Fine, User } from '../types';

export function FinesPage({ user }: { user: User }) {
  const isStaff = user.role === 'LIBRARIAN' || user.role === 'ADMIN';
  const [fines, setFines] = useState<Fine[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function load() {
    const res = await apiRequest<{ fines: Fine[] }>('/api/fines');
    setFines(res.fines);
  }

  useEffect(() => {
    void load();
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

  return (
    <div>
      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Mã phiếu</th>
                <th>Bạn đọc</th>
                <th>Sách</th>
                <th>Số ngày trễ</th>
                <th>Số tiền</th>
                <th>Lý do</th>
                <th>Trạng thái</th>
                {isStaff && <th style={{ textAlign: 'right' }}>Xử lý</th>}
              </tr>
            </thead>
            <tbody>
              {fines.map((f) => (
                <tr key={f.id}>
                  <td><code>{f.loan_code}</code></td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{f.reader_name}</div>
                    <div style={{ fontSize: 12, color: '#5b6472' }}>{f.reader_code}</div>
                  </td>
                  <td>{f.book_title}</td>
                  <td>{f.days_late} ngày</td>
                  <td><strong>{formatMoney(f.amount)}</strong></td>
                  <td style={{ fontSize: 12.5 }}>{f.reason}</td>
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
                          ? 'Đã miễn'
                          : 'Chưa thanh toán'}
                    </span>
                  </td>
                  {isStaff && (
                    <td style={{ textAlign: 'right' }}>
                      {f.status === 'UNPAID' && (
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() => void handleAction(f.id, 'pay')}
                          >
                            <Check size={13} /> Thu phí
                          </button>
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => void handleAction(f.id, 'waive')}
                          >
                            <ShieldOff size={13} /> Miễn
                          </button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              ))}
              {fines.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: '#5b6472', padding: 24 }}>
                    Không có khoản phí phạt nào.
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
