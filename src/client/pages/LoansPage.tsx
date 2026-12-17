import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Plus, RefreshCw, Undo2 } from 'lucide-react';
import { apiRequest, formatMoney } from '../api';
import { Book, BookCopy, Loan, ReturnPreview, User } from '../types';

export function LoansPage({ user }: { user: User }) {
  const isStaff = user.role === 'LIBRARIAN' || user.role === 'ADMIN';
  const [loans, setLoans] = useState<Loan[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Modal Lập phiếu mượn
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [readers, setReaders] = useState<User[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [selectedBookId, setSelectedBookId] = useState<number>(0);
  const [copies, setCopies] = useState<BookCopy[]>([]);
  const [issueForm, setIssueForm] = useState({ readerId: 0, copyId: 0, note: '' });

  // Modal Xem trước trả sách & tính phí phạt
  const [returnPreview, setReturnPreview] = useState<ReturnPreview | null>(null);
  const [returnCondition, setReturnCondition] = useState<'GOOD' | 'FAIR' | 'DAMAGED' | 'LOST'>('GOOD');

  async function loadLoans(status = statusFilter) {
    const q = status ? `?status=${status}` : '';
    const res = await apiRequest<{ loans: Loan[] }>(`/api/loans${q}`);
    setLoans(res.loans);
  }

  useEffect(() => {
    void loadLoans('');
  }, []);

  async function openIssueModal() {
    setError('');
    try {
      const [uRes, bRes] = await Promise.all([
        apiRequest<{ users: User[] }>('/api/users?role=READER'),
        apiRequest<{ books: Book[] }>('/api/books'),
      ]);
      setReaders(uRes.users);
      const availableBooks = bRes.books.filter((b) => Number(b.available_copies) > 0);
      setBooks(availableBooks);
      const defaultReaderId = uRes.users[0]?.id || 0;
      const defaultBookId = availableBooks[0]?.id || 0;
      setSelectedBookId(defaultBookId);
      if (defaultBookId) {
        const detail = await apiRequest<{ copies: BookCopy[] }>(`/api/books/${defaultBookId}`);
        const availCopies = detail.copies.filter((c) => c.status === 'AVAILABLE' || c.status === 'RESERVED');
        setCopies(availCopies);
        setIssueForm({ readerId: defaultReaderId, copyId: availCopies[0]?.id || 0, note: '' });
      } else {
        setCopies([]);
        setIssueForm({ readerId: defaultReaderId, copyId: 0, note: '' });
      }
      setShowIssueModal(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không mở được biểu mẫu mượn sách');
    }
  }

  async function handleSelectBook(bookId: number) {
    setSelectedBookId(bookId);
    const detail = await apiRequest<{ copies: BookCopy[] }>(`/api/books/${bookId}`);
    const availCopies = detail.copies.filter((c) => c.status === 'AVAILABLE' || c.status === 'RESERVED');
    setCopies(availCopies);
    setIssueForm((prev) => ({ ...prev, copyId: availCopies[0]?.id || 0 }));
  }

  async function handleIssueLoan(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      await apiRequest('/api/loans', {
        method: 'POST',
        body: JSON.stringify(issueForm),
      });
      setShowIssueModal(false);
      setMessage('Đã lập phiếu mượn mới thành công (thời hạn 14 ngày).');
      await loadLoans();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lập phiếu mượn');
    }
  }

  async function handleRenew(loanId: number) {
    setError('');
    setMessage('');
    try {
      const res = await apiRequest<{ loan: Loan }>(`/api/loans/${loanId}/renew`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setMessage(
        `Gia hạn thành công phiếu ${res.loan.loan_code}! Hạn trả mới: ${res.loan.due_date} (lần ${res.loan.renew_count}/2).`
      );
      await loadLoans();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gia hạn');
    }
  }

  async function openReturnModal(loanId: number) {
    setError('');
    setReturnCondition('GOOD');
    try {
      const preview = await apiRequest<ReturnPreview>(`/api/loans/${loanId}/return-preview`);
      setReturnPreview(preview);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được thông tin trả sách');
    }
  }

  async function confirmReturn() {
    if (!returnPreview) return;
    setError('');
    setMessage('');
    try {
      const payload =
        returnCondition === 'LOST' ? { lost: true } : { condition: returnCondition };
      const res = await apiRequest<{
        loan: Loan;
        fine: { amount: number } | null;
        fulfilledReservationId: number | null;
      }>(`/api/loans/${returnPreview.loan.id}/return`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const extra: string[] = [];
      if (res.fine) extra.push(`Phát sinh phí phạt ${formatMoney(res.fine.amount)}.`);
      if (res.fulfilledReservationId) extra.push('Đã tự động giữ chỗ cho bạn đọc đặt trước.');
      setMessage(`Đã xác nhận trả sách phiếu ${res.loan.loan_code}. ${extra.join(' ')}`);
      setReturnPreview(null);
      await loadLoans();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi khi trả sách');
    }
  }

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div>
      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <div className="toolbar-group">
            <select
              className="select"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                void loadLoans(e.target.value);
              }}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="ACTIVE">Đang mượn</option>
              <option value="RETURNED">Đã trả</option>
            </select>
            <span style={{ fontSize: 12.5, color: '#5b6472' }}>
              Quy tắc: Mượn tối đa 5 cuốn · Gia hạn +7 ngày (tối đa 2 lần, không quá hạn, không có người đặt trước)
            </span>
          </div>

          {isStaff && (
            <button className="btn btn-accent" onClick={() => void openIssueModal()}>
              <Plus size={16} />
              Lập phiếu mượn
            </button>
          )}
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Mã phiếu</th>
                <th>Bạn đọc</th>
                <th>Đầu sách / Mã vạch</th>
                <th>Ngày mượn</th>
                <th>Hạn trả</th>
                <th>Gia hạn</th>
                <th>Trạng thái</th>
                <th style={{ textAlign: 'right' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loans.map((l) => {
                const isOverdue = l.status === 'ACTIVE' && l.due_date < todayIso;
                return (
                  <tr key={l.id}>
                    <td><code>{l.loan_code}</code></td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{l.reader_name}</div>
                      <div style={{ fontSize: 12, color: '#5b6472' }}>{l.reader_code}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{l.book_title}</div>
                      <div style={{ fontSize: 12, color: '#5b6472' }}><code>{l.barcode}</code></div>
                    </td>
                    <td>{l.borrowed_at}</td>
                    <td>
                      <strong style={{ color: isOverdue ? '#b91c1c' : 'inherit' }}>{l.due_date}</strong>
                    </td>
                    <td>{l.renew_count}/2</td>
                    <td>
                      {l.status === 'RETURNED' ? (
                        <span className="badge badge-green">Đã trả ({l.returned_at})</span>
                      ) : isOverdue ? (
                        <span className="badge badge-red">Quá hạn</span>
                      ) : (
                        <span className="badge badge-blue">Đang mượn</span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {l.status === 'ACTIVE' && (
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => void handleRenew(l.id)}
                          >
                            <RefreshCw size={13} />
                            Gia hạn
                          </button>
                          {isStaff && (
                            <button
                              className="btn btn-primary btn-sm"
                              onClick={() => void openReturnModal(l.id)}
                            >
                              <Undo2 size={13} />
                              Trả sách
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {showIssueModal && (
        <div className="modal-backdrop" onClick={() => setShowIssueModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Lập phiếu mượn sách mới</h3>
              <button className="btn btn-outline btn-sm" onClick={() => setShowIssueModal(false)}>
                Hủy
              </button>
            </div>
            <form onSubmit={handleIssueLoan}>
              <div className="modal-body form-grid">
                <div className="field">
                  <label>Chọn bạn đọc</label>
                  <select
                    className="select"
                    value={issueForm.readerId}
                    onChange={(e) => setIssueForm({ ...issueForm, readerId: Number(e.target.value) })}
                  >
                    {readers.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.member_code} — {r.full_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label>Chọn đầu sách còn trên kệ</label>
                  <select
                    className="select"
                    value={selectedBookId}
                    onChange={(e) => void handleSelectBook(Number(e.target.value))}
                  >
                    {books.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.title} (Còn {b.available_copies} bản)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label>Chọn bản sao vật lý (Mã vạch)</label>
                  <select
                    className="select"
                    value={issueForm.copyId}
                    onChange={(e) => setIssueForm({ ...issueForm, copyId: Number(e.target.value) })}
                  >
                    {copies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.barcode} ({c.status})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label>Ghi chú</label>
                  <input
                    className="input"
                    value={issueForm.note}
                    onChange={(e) => setIssueForm({ ...issueForm, note: e.target.value })}
                    placeholder="Ghi chú tình trạng lúc giao..."
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button className="btn btn-primary" type="submit" disabled={!issueForm.copyId}>
                  Xác nhận cho mượn (14 ngày)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {returnPreview && (
        <div className="modal-backdrop" onClick={() => setReturnPreview(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Xác nhận trả sách & Tính phí phạt</h3>
              <button className="btn btn-outline btn-sm" onClick={() => setReturnPreview(null)}>
                Đóng
              </button>
            </div>
            <div className="modal-body form-grid">
              <div style={{ background: 'var(--bg-paper)', padding: 14, borderRadius: 10, border: '1px solid var(--border)' }}>
                <div><strong>Phiếu:</strong> {returnPreview.loan.loan_code} · <strong>{returnPreview.loan.book_title}</strong></div>
                <div><strong>Bạn đọc:</strong> {returnPreview.loan.reader_name}</div>
                <div><strong>Hạn trả gốc:</strong> {returnPreview.loan.due_date} → <strong>Hạn hiệu lực (sau lễ/CN):</strong> {returnPreview.effectiveDueDate}</div>
                <div><strong>Ngày trả thực tế:</strong> {returnPreview.returnDate}</div>
                <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px dashed #d4cec2' }}>
                  <strong>Số ngày quá hạn:</strong>{' '}
                  <span style={{ color: returnPreview.daysLate > 0 ? '#b91c1c' : '#15803d', fontWeight: 700 }}>
                    {returnPreview.daysLate} ngày
                  </span>
                  <br />
                  <strong>Phí phạt dự kiến:</strong>{' '}
                  <span style={{ fontSize: 16, fontWeight: 700, color: returnPreview.lateFineAmount > 0 ? '#b91c1c' : '#15803d' }}>
                    {formatMoney(returnPreview.lateFineAmount)}
                  </span>
                  <div style={{ fontSize: 12, color: '#5b6472' }}>Chi tiết: {returnPreview.breakdown}</div>
                </div>
                {returnPreview.hasPendingReservation && (
                  <div style={{ marginTop: 8, color: '#1d4ed8', fontSize: 12.5, fontWeight: 600 }}>
                    Lưu ý: Sách đang có bạn đọc đặt trước — sau khi trả sẽ tự động chuyển sang trạng thái GIỮ CHỖ (RESERVED).
                  </div>
                )}
              </div>

              <div className="field">
                <label>Tình trạng sách khi nhận lại</label>
                <select
                  className="select"
                  value={returnCondition}
                  onChange={(e) => setReturnCondition(e.target.value as typeof returnCondition)}
                >
                  <option value="GOOD">Tốt (GOOD)</option>
                  <option value="FAIR">Bình thường (FAIR)</option>
                  <option value="DAMAGED">Hư hỏng nhẹ (DAMAGED)</option>
                  <option value="LOST">Mất sách (+150.000đ bồi thường)</option>
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-accent" onClick={() => void confirmReturn()}>
                <CheckCircle2 size={16} />
                Hoàn tất trả sách
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
