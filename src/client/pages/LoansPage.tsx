import { FormEvent, useEffect, useState } from 'react';
import { Check, CheckCircle2, Plus, QrCode, RefreshCw, ScanLine, Search, Undo2, X, XCircle } from 'lucide-react';
import { apiRequest, formatMoney } from '../api';
import { Modal } from '../components/Modal';
import { Book, BookCopy, Loan, ReturnPreview, SystemPolicySettings, User } from '../types';

/** Bản sao cho mượn được: trên kệ hoặc đang giữ chỗ, và không hư hỏng. */
function isLendableCopy(c: BookCopy): boolean {
  return (c.status === 'AVAILABLE' || c.status === 'RESERVED') && c.condition !== 'DAMAGED';
}

type LoanFilter = 'ALL' | 'REQUESTED' | 'ACTIVE' | 'OVERDUE' | 'RETURNED';

export function LoansPage({ user }: { user: User }) {
  const isStaff = user.role === 'LIBRARIAN' || user.role === 'ADMIN';
  const [loans, setLoans] = useState<Loan[]>([]);
  const [statusFilter, setStatusFilter] = useState<LoanFilter>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [showIssueModal, setShowIssueModal] = useState(false);
  const [readers, setReaders] = useState<User[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [selectedBookId, setSelectedBookId] = useState<number>(0);
  const [copies, setCopies] = useState<BookCopy[]>([]);
  const [issueForm, setIssueForm] = useState({ readerId: 0, copyId: 0, note: '' });

  const [returnPreview, setReturnPreview] = useState<ReturnPreview | null>(null);
  const [returnCondition, setReturnCondition] = useState<'GOOD' | 'FAIR' | 'DAMAGED' | 'LOST'>('GOOD');
  const [damagePct, setDamagePct] = useState<number>(30);

  const [quickReaderCode, setQuickReaderCode] = useState('');
  const [quickBarcode, setQuickBarcode] = useState('');
  const [scanReturnCode, setScanReturnCode] = useState('');
  const [readerSearch, setReaderSearch] = useState('');

  const [maxRenewCount, setMaxRenewCount] = useState<number>(2);

  async function loadLoans() {
    const res = await apiRequest<{ loans: Loan[] }>('/api/loans');
    setLoans(res.loans);
  }

  useEffect(() => {
    loadLoans().catch((err: unknown) =>
      setError(err instanceof Error ? err.message : 'Không tải được dữ liệu')
    );
    // Số lần gia hạn tối đa do Quản trị viên cấu hình (không cố định 2 lần)
    apiRequest<{ settings: SystemPolicySettings }>('/api/settings')
      .then((res) => setMaxRenewCount(res.settings.max_renew_count))
      .catch(() => {});
  }, []);

  async function openIssueModal() {
    setError('');
    setReaderSearch('');
    try {
      const [uRes, bRes] = await Promise.all([
        apiRequest<{ users: User[] }>('/api/users?role=READER'),
        apiRequest<{ books: Book[] }>('/api/books'),
      ]);
      const activeReaders = uRes.users.filter((u) => u.status === 'ACTIVE');
      setReaders(activeReaders);
      const availableBooks = bRes.books.filter((b) => Number(b.available_copies) > 0);
      setBooks(availableBooks);
      const defaultReaderId = activeReaders[0]?.id || 0;
      const defaultBookId = availableBooks[0]?.id || 0;
      setSelectedBookId(defaultBookId);
      if (defaultBookId) {
        const detail = await apiRequest<{ copies: BookCopy[] }>(`/api/books/${defaultBookId}`);
        const availCopies = detail.copies.filter(isLendableCopy);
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
    const availCopies = detail.copies.filter(isLendableCopy);
    setCopies(availCopies);
    setIssueForm((prev) => ({ ...prev, copyId: availCopies[0]?.id || 0 }));
  }

  async function handleIssueLoan(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await apiRequest<{ loan: Loan }>('/api/loans', {
        method: 'POST',
        body: JSON.stringify(issueForm),
      });
      setShowIssueModal(false);
      setMessage(`Đã lập phiếu mượn ${res.loan.loan_code} thành công (hạn trả ${res.loan.due_date}).`);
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
        `Gia hạn thành công phiếu ${res.loan.loan_code}! Hạn trả mới: ${res.loan.due_date} (lần ${res.loan.renew_count}/${maxRenewCount}).`
      );
      await loadLoans();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gia hạn');
    }
  }

  async function openReturnModal(loanId: number) {
    setError('');
    setReturnCondition('GOOD');
    setDamagePct(30);
    try {
      const preview = await apiRequest<ReturnPreview>(`/api/loans/${loanId}/return-preview`);
      setReturnPreview(preview);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được thông tin trả sách');
    }
  }

  async function handleQuickIssue(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await apiRequest<{ loan: Loan }>('/api/loans/quick-issue', {
        method: 'POST',
        body: JSON.stringify({
          readerIdentifier: quickReaderCode.trim(),
          barcode: quickBarcode.trim(),
          note: 'Cấp phiếu qua Quầy quét mã nhanh',
        }),
      });
      setQuickReaderCode('');
      setQuickBarcode('');
      setMessage(`Đã quét cấp phiếu ${res.loan.loan_code} (hạn trả ${res.loan.due_date}).`);
      await loadLoans();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể quét cấp phiếu nhanh');
    }
  }

  async function handleScanReturn(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    setReturnCondition('GOOD');
    setDamagePct(30);
    try {
      const preview = await apiRequest<ReturnPreview>(
        `/api/loans/scan-return-preview?code=${encodeURIComponent(scanReturnCode.trim())}`
      );
      setScanReturnCode('');
      setReturnPreview(preview);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tìm thấy phiếu đang mượn theo mã vừa nhập');
    }
  }

  async function handleApproveRequest(loanId: number) {
    setError('');
    setMessage('');
    try {
      const res = await apiRequest<{ loan: Loan }>(`/api/loans/${loanId}/approve`, {
        method: 'POST',
      });
      setMessage(`Đã duyệt cấp sách cho phiếu ${res.loan.loan_code} (hạn trả ${res.loan.due_date}).`);
      await loadLoans();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể duyệt yêu cầu');
    }
  }

  async function handleRejectRequest(loanId: number) {
    setError('');
    setMessage('');
    try {
      const res = await apiRequest<{ loan: Loan }>(`/api/loans/${loanId}/reject`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setMessage(`Đã hủy / từ chối phiếu yêu cầu ${res.loan.loan_code} và hoàn trả bản sao về kệ.`);
      await loadLoans();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể hủy / từ chối yêu cầu');
    }
  }

  async function confirmReturn() {
    if (!returnPreview) return;
    setError('');
    setMessage('');
    try {
      const payload =
        returnCondition === 'LOST'
          ? { lost: true }
          : returnCondition === 'DAMAGED'
            ? { condition: 'DAMAGED', damageCompensationPct: damagePct }
            : { condition: returnCondition };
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
  const requestedCount = loans.filter((l) => l.status === 'REQUESTED').length;
  const activeCount = loans.filter((l) => l.status === 'ACTIVE').length;
  const overdueCount = loans.filter((l) => l.status === 'ACTIVE' && l.due_date < todayIso).length;
  const returnedCount = loans.filter((l) => l.status === 'RETURNED').length;

  const filteredLoans = loans.filter((l) => {
    const isOverdue = l.status === 'ACTIVE' && l.due_date < todayIso;
    if (statusFilter === 'REQUESTED' && l.status !== 'REQUESTED') return false;
    if (statusFilter === 'ACTIVE' && l.status !== 'ACTIVE') return false;
    if (statusFilter === 'OVERDUE' && !isOverdue) return false;
    if (statusFilter === 'RETURNED' && l.status !== 'RETURNED') return false;
    if (!searchTerm.trim()) return true;
    const kw = searchTerm.trim().toLowerCase();
    return (
      l.loan_code.toLowerCase().includes(kw) ||
      (l.reader_name ?? '').toLowerCase().includes(kw) ||
      (l.reader_code ?? '').toLowerCase().includes(kw) ||
      (l.book_title ?? '').toLowerCase().includes(kw) ||
      (l.barcode ?? '').toLowerCase().includes(kw)
    );
  });

  const conditionChoices: Array<{
    value: 'GOOD' | 'FAIR' | 'DAMAGED' | 'LOST';
    title: string;
    desc: string;
  }> = [
    { value: 'GOOD', title: 'Tốt (GOOD)', desc: 'Sách nguyên vẹn, sạch đẹp' },
    { value: 'FAIR', title: 'Bình thường (FAIR)', desc: 'Có dấu hiệu sử dụng nhẹ' },
    { value: 'DAMAGED', title: 'Hư hỏng (DAMAGED)', desc: 'Chọn mức đền bù theo % giá bìa' },
    { value: 'LOST', title: 'Mất sách (LOST)', desc: 'Đánh dấu LOST & bồi thường theo giá bìa' },
  ];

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

      <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        <div className="kpi-card">
          <div className="kpi-label">Tổng số phiếu</div>
          <div className="kpi-value tabular">{loans.length}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Đang mượn</div>
          <div className="kpi-value tabular" style={{ color: 'var(--color-info)' }}>
            {activeCount}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Đang quá hạn</div>
          <div
            className="kpi-value tabular"
            style={{ color: overdueCount > 0 ? 'var(--color-destructive)' : 'var(--color-success)' }}
          >
            {overdueCount}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Đã hoàn tất trả</div>
          <div className="kpi-value tabular" style={{ color: 'var(--color-success)' }}>
            {returnedCount}
          </div>
        </div>
      </div>

      {isStaff && (
        <div className="two-col" style={{ marginBottom: 18 }}>
          <div className="card" style={{ padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.92rem', marginBottom: 10 }}>
              <QrCode size={16} aria-hidden="true" />
              <span>Quầy Quét Mã Cấp Phiếu Nhanh</span>
            </div>
            <form onSubmit={handleQuickIssue} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                className="input"
                style={{ flex: 1, minWidth: 140 }}
                required
                value={quickReaderCode}
                onChange={(e) => setQuickReaderCode(e.target.value)}
                placeholder="Mã thẻ / Username (VD: A45102)"
                aria-label="Mã thẻ bạn đọc quét nhanh"
              />
              <input
                className="input"
                style={{ flex: 1, minWidth: 140 }}
                required
                value={quickBarcode}
                onChange={(e) => setQuickBarcode(e.target.value)}
                placeholder="Mã vạch sách (VD: TLU-BK-002)"
                aria-label="Mã vạch bản sao quét nhanh"
              />
              <button type="submit" className="btn btn-primary btn-sm">
                Quét Cấp Phiếu
              </button>
            </form>
          </div>

          <div className="card" style={{ padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.92rem', marginBottom: 10 }}>
              <ScanLine size={16} aria-hidden="true" />
              <span>Quầy Quét Mã Nhận Trả Sách</span>
            </div>
            <form onSubmit={handleScanReturn} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                className="input"
                style={{ flex: 1, minWidth: 200 }}
                required
                value={scanReturnCode}
                onChange={(e) => setScanReturnCode(e.target.value)}
                placeholder="Nhập mã vạch sách (TLU-BK-...) hoặc mã phiếu (PM-...)"
                aria-label="Mã vạch hoặc mã phiếu nhận trả nhanh"
              />
              <button type="submit" className="btn btn-accent btn-sm">
                Quét Nhận Trả
              </button>
            </form>
          </div>
        </div>
      )}

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <div className="toolbar-group" style={{ flex: 1 }}>
            <div className="search-box">
              <Search size={16} className="search-icon" aria-hidden="true" />
              <input
                className="input"
                style={{ width: '100%', paddingLeft: 36, paddingRight: searchTerm ? 34 : 12 }}
                placeholder="Tìm mã phiếu, bạn đọc, tên sách, mã vạch..."
                aria-label="Tìm kiếm phiếu mượn"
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

            <div className="seg-tabs" role="tablist" aria-label="Lọc trạng thái phiếu mượn">
              <button
                type="button"
                className={`seg-tab ${statusFilter === 'ALL' ? 'active' : ''}`}
                onClick={() => setStatusFilter('ALL')}
              >
                Tất cả ({loans.length})
              </button>
              <button
                type="button"
                className={`seg-tab ${statusFilter === 'REQUESTED' ? 'active' : ''}`}
                onClick={() => setStatusFilter('REQUESTED')}
              >
                Chờ duyệt ({requestedCount})
              </button>
              <button
                type="button"
                className={`seg-tab ${statusFilter === 'ACTIVE' ? 'active' : ''}`}
                onClick={() => setStatusFilter('ACTIVE')}
              >
                Đang mượn ({activeCount})
              </button>
              <button
                type="button"
                className={`seg-tab ${statusFilter === 'OVERDUE' ? 'active' : ''}`}
                onClick={() => setStatusFilter('OVERDUE')}
              >
                Quá hạn ({overdueCount})
              </button>
              <button
                type="button"
                className={`seg-tab ${statusFilter === 'RETURNED' ? 'active' : ''}`}
                onClick={() => setStatusFilter('RETURNED')}
              >
                Đã trả ({returnedCount})
              </button>
            </div>
          </div>

          {isStaff && (
            <button type="button" className="btn btn-accent" onClick={() => void openIssueModal()}>
              <Plus size={16} aria-hidden="true" />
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
              {filteredLoans.map((l) => {
                const isOverdue = l.status === 'ACTIVE' && l.due_date < todayIso;
                return (
                  <tr key={l.id}>
                    <td>
                      <code className="mono">{l.loan_code}</code>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{l.reader_name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--color-muted-foreground)' }}>
                        <span className="mono">{l.reader_code}</span>
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{l.book_title}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--color-muted-foreground)' }}>
                        <code className="mono">{l.barcode}</code>
                      </div>
                    </td>
                    <td className="tabular">{l.borrowed_at}</td>
                    <td className="tabular">
                      <strong style={{ color: isOverdue ? 'var(--color-destructive)' : 'inherit' }}>
                        {l.due_date}
                      </strong>
                    </td>
                    <td className="tabular">{l.renew_count}/{maxRenewCount}</td>
                    <td>
                      {l.status === 'REQUESTED' ? (
                        <span className="badge badge-amber">Chờ duyệt</span>
                      ) : l.status === 'REJECTED' ? (
                        <span className="badge badge-gray">Đã hủy / Từ chối</span>
                      ) : l.status === 'RETURNED' ? (
                        <span className="badge badge-green">Đã trả ({l.returned_at})</span>
                      ) : isOverdue ? (
                        <span className="badge badge-red">Quá hạn</span>
                      ) : (
                        <span className="badge badge-blue">Đang mượn</span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {l.status === 'REQUESTED' && (
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          {isStaff && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => void handleApproveRequest(l.id)}
                            >
                              <Check size={13} aria-hidden="true" />
                              Duyệt cấp sách
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => void handleRejectRequest(l.id)}
                          >
                            <XCircle size={13} aria-hidden="true" />
                            {isStaff ? 'Từ chối' : 'Hủy yêu cầu'}
                          </button>
                        </div>
                      )}
                      {l.status === 'ACTIVE' && (
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => void handleRenew(l.id)}
                          >
                            <RefreshCw size={13} aria-hidden="true" />
                            Gia hạn
                          </button>
                          {isStaff && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => void openReturnModal(l.id)}
                            >
                              <Undo2 size={13} aria-hidden="true" />
                              Trả sách
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filteredLoans.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--color-muted-foreground)', padding: 28 }}>
                    Không tìm thấy phiếu mượn nào phù hợp bộ lọc.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showIssueModal && (
        <Modal
          title="Lập phiếu mượn sách mới"
          onClose={() => setShowIssueModal(false)}
          footer={
            <button
              className="btn btn-primary"
              form="issue-loan-form"
              type="submit"
              disabled={!issueForm.copyId}
            >
              Xác nhận cho mượn (14 ngày)
            </button>
          }
        >
          <form id="issue-loan-form" onSubmit={handleIssueLoan} className="form-grid">
            <div className="field">
              <label htmlFor="issue-reader-search">Tìm nhanh bạn đọc (tên, mã thẻ, username)</label>
              <input
                id="issue-reader-search"
                className="input"
                value={readerSearch}
                onChange={(e) => {
                  const kw = e.target.value;
                  setReaderSearch(kw);
                  const lower = kw.trim().toLowerCase();
                  const firstMatch = readers.find(
                    (r) =>
                      !lower ||
                      r.full_name.toLowerCase().includes(lower) ||
                      r.member_code.toLowerCase().includes(lower) ||
                      r.username.toLowerCase().includes(lower)
                  );
                  if (firstMatch) {
                    setIssueForm((prev) => ({ ...prev, readerId: firstMatch.id }));
                  }
                }}
                placeholder="Gõ VD: A45102 hoặc tên bạn đọc..."
              />
            </div>

            <div className="field">
              <label htmlFor="issue-reader">Chọn bạn đọc (đang ACTIVE)</label>
              <select
                id="issue-reader"
                className="select"
                value={issueForm.readerId}
                onChange={(e) => setIssueForm({ ...issueForm, readerId: Number(e.target.value) })}
              >
                {readers
                  .filter((r) => {
                    const kw = readerSearch.trim().toLowerCase();
                    if (!kw) return true;
                    return (
                      r.full_name.toLowerCase().includes(kw) ||
                      r.member_code.toLowerCase().includes(kw) ||
                      r.username.toLowerCase().includes(kw)
                    );
                  })
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.member_code} — {r.full_name} (@{r.username})
                    </option>
                  ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="issue-book">Chọn đầu sách còn trên kệ</label>
              <select
                id="issue-book"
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
              <label htmlFor="issue-copy">Chọn bản sao vật lý (Mã vạch)</label>
              <select
                id="issue-copy"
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
              <label htmlFor="issue-note">Ghi chú</label>
              <input
                id="issue-note"
                className="input"
                value={issueForm.note}
                onChange={(e) => setIssueForm({ ...issueForm, note: e.target.value })}
                placeholder="Ghi chú tình trạng lúc giao..."
              />
            </div>
          </form>
        </Modal>
      )}

      {returnPreview && (
        <Modal
          title="Xác nhận trả sách & Tính phí phạt"
          onClose={() => setReturnPreview(null)}
          footer={
            <button type="button" className="btn btn-accent" onClick={() => void confirmReturn()}>
              <CheckCircle2 size={16} aria-hidden="true" />
              Hoàn tất trả sách
            </button>
          }
        >
          <div className="form-grid">
            <div
              style={{
                background: 'var(--color-background)',
                padding: 16,
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border-subtle)',
                display: 'grid',
                gap: 6,
                fontSize: '0.86rem',
              }}
            >
              <div>
                <strong>Phiếu:</strong> <code className="mono">{returnPreview.loan.loan_code}</code> ·{' '}
                <strong>{returnPreview.loan.book_title}</strong>
              </div>
              <div>
                <strong>Bạn đọc:</strong> {returnPreview.loan.reader_name} ·{' '}
                <strong>Giá bìa:</strong>{' '}
                <span className="tabular">{formatMoney(returnPreview.coverPrice ?? 150000)}</span>
              </div>
              <div className="tabular">
                <strong>Hạn trả gốc:</strong> {returnPreview.loan.due_date} →{' '}
                <strong>Hạn hiệu lực (sau lễ/CN):</strong> {returnPreview.effectiveDueDate}
              </div>
              <div className="tabular">
                <strong>Ngày trả thực tế:</strong> {returnPreview.returnDate}
              </div>
              <div
                style={{
                  marginTop: 6,
                  paddingTop: 10,
                  borderTop: '1px dashed var(--color-border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <span style={{ color: 'var(--color-muted-foreground)' }}>Số ngày trễ: </span>
                  <strong
                    className="tabular"
                    style={{
                      color:
                        returnPreview.daysLate > 0
                          ? 'var(--color-destructive)'
                          : 'var(--color-success)',
                    }}
                  >
                    {returnPreview.daysLate} ngày
                  </strong>
                  <div style={{ fontSize: '0.76rem', color: 'var(--color-muted-foreground)' }}>
                    {returnPreview.breakdown}
                  </div>
                </div>
                <div
                  className="tabular"
                  style={{
                    fontSize: '1.2rem',
                    fontWeight: 700,
                    color:
                      returnPreview.lateFineAmount > 0
                        ? 'var(--color-destructive)'
                        : 'var(--color-success)',
                  }}
                >
                  {formatMoney(returnPreview.lateFineAmount)}
                </div>
              </div>
              {returnPreview.hasPendingReservation && (
                <div className="alert alert-info" style={{ margin: '6px 0 0', padding: '8px 10px' }}>
                  Sách đang có người đặt trước — sau khi trả sẽ tự động giữ chỗ (RESERVED) 3 ngày.
                </div>
              )}
            </div>

            <div className="field">
              <label>Tình trạng sách khi nhận lại</label>
              <div className="condition-grid" role="radiogroup" aria-label="Tình trạng sách khi nhận lại">
                {conditionChoices.map((ch) => {
                  const selected = returnCondition === ch.value;
                  const cls = selected
                    ? ch.value === 'LOST'
                      ? 'condition-option selected-danger'
                      : 'condition-option selected'
                    : 'condition-option';
                  return (
                    <button
                      key={ch.value}
                      type="button"
                      className={cls}
                      onClick={() => setReturnCondition(ch.value)}
                    >
                      <strong style={{ fontSize: '0.82rem', color: ch.value === 'LOST' ? 'var(--color-destructive)' : 'var(--color-foreground)' }}>
                        {ch.title}
                      </strong>
                      <span style={{ fontSize: '0.74rem', color: 'var(--color-muted-foreground)' }}>
                        {ch.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {returnCondition === 'DAMAGED' && (
              <div className="field">
                <label htmlFor="damage-pct">Mức đền bù hư hỏng (% giá bìa)</label>
                <select
                  id="damage-pct"
                  className="select"
                  value={damagePct}
                  onChange={(e) => setDamagePct(Number(e.target.value))}
                >
                  <option value={0}>0% — Hư hỏng nhẹ không thu phí</option>
                  <option value={30}>
                    30% giá bìa ({formatMoney(Math.round(((returnPreview.coverPrice ?? 150000) * 30) / 100))})
                  </option>
                  <option value={50}>
                    50% giá bìa ({formatMoney(Math.round(((returnPreview.coverPrice ?? 150000) * 50) / 100))})
                  </option>
                  <option value={70}>
                    70% giá bìa ({formatMoney(Math.round(((returnPreview.coverPrice ?? 150000) * 70) / 100))})
                  </option>
                  <option value={100}>
                    100% giá bìa ({formatMoney(returnPreview.coverPrice ?? 150000)})
                  </option>
                </select>
              </div>
            )}

            {returnCondition === 'LOST' && (
              <div className="alert alert-error" style={{ margin: 0, padding: '8px 12px' }}>
                Báo mất sách sẽ chuyển bản sao sang trạng thái LOST và cộng phí bồi thường{' '}
                <strong>{formatMoney(returnPreview.lostCompensationAmount ?? 150000)}</strong>.
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
