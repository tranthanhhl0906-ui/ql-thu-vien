import { FormEvent, SyntheticEvent, useEffect, useState } from 'react';
import {
  BookPlus,
  BookmarkCheck,
  BookUp,
  Edit3,
  Eye,
  FolderPlus,
  LayoutGrid,
  List,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest, formatMoney } from '../api';
import { Modal } from '../components/Modal';
import { Book, BookCopy, Category, NotificationsResponse, PublicHighlightsResponse, ReaderBorrowingSummary, User } from '../types';

export function BooksPage({
  user,
  onRequireAuth,
}: {
  user: User | null;
  onRequireAuth?: (mode: 'login' | 'register') => void;
}) {
  const isStaff = user?.role === 'LIBRARIAN' || user?.role === 'ADMIN';
  const [books, setBooks] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [stockFilter, setStockFilter] = useState<'ALL' | 'AVAILABLE' | 'OUT'>('ALL');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<24 | 48 | 130>(24);
  const [highlights, setHighlights] = useState<PublicHighlightsResponse | null>(null);
  const [readerSummary, setReaderSummary] = useState<ReaderBorrowingSummary | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [detailModal, setDetailModal] = useState<{ book: Book; copies: BookCopy[] } | null>(null);
  const [editBook, setEditBook] = useState<Book | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [newBarcode, setNewBarcode] = useState('');
  const [catForm, setCatForm] = useState({ code: '', name: '', description: '' });

  const [form, setForm] = useState({
    isbn: '',
    title: '',
    author: '',
    publisher: '',
    publish_year: 2024,
    category_id: 1,
    shelf_location: 'Kệ A1-08',
    description: '',
    cover_url: '',
    cover_price: 150000,
    initial_copies: 2,
  });

  const [editForm, setEditForm] = useState({
    title: '',
    author: '',
    publisher: '',
    publish_year: 2024,
    category_id: 1,
    shelf_location: '',
    description: '',
    cover_url: '',
    cover_price: 150000,
  });

  async function loadBooks(q = query, cat = categoryId) {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (cat) params.set('categoryId', cat);
    const res = await apiRequest<{ books: Book[] }>(`/api/books?${params.toString()}`);
    setBooks(res.books);
  }

  function loadUserSummary() {
    if (user?.role === 'READER') {
      apiRequest<NotificationsResponse>('/api/notifications')
        .then((res) => setReaderSummary(res.readerSummary))
        .catch(() => {});
    }
  }

  useEffect(() => {
    apiRequest<{ categories: Category[] }>('/api/books/categories')
      .then((res) => setCategories(res.categories))
      .catch(() => {});
    if (!user) {
      apiRequest<PublicHighlightsResponse>('/api/books/public-highlights')
        .then(setHighlights)
        .catch(() => {});
    } else {
      loadUserSummary();
    }
    void loadBooks('', '');
  }, [user?.id]);

  async function openDetail(bookId: number) {
    setError('');
    try {
      const detail = await apiRequest<{ book: Book; copies: BookCopy[] }>(`/api/books/${bookId}`);
      setDetailModal(detail);
      setConfirmDeleteId(null);
      setNewBarcode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được chi tiết sách');
    }
  }

  function openEditModal(book: Book) {
    setEditBook(book);
    setEditForm({
      title: book.title,
      author: book.author,
      publisher: book.publisher,
      publish_year: book.publish_year,
      category_id: book.category_id,
      shelf_location: book.shelf_location,
      description: book.description,
      cover_url: book.cover_url ?? '',
      cover_price: book.cover_price ?? 150000,
    });
  }

  async function handleRequestLoan(bookId: number) {
    setError('');
    setMessage('');
    try {
      const res = await apiRequest<{ loan: { loan_code: string } }>('/api/loans/request', {
        method: 'POST',
        body: JSON.stringify({ bookId }),
      });
      setMessage(
        `Đã gửi yêu cầu mượn online ${res.loan.loan_code}. Chờ thủ thư duyệt ở mục Mượn / Trả & Gia hạn.`
      );
      setDetailModal(null);
      await loadBooks();
      loadUserSummary();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gửi yêu cầu mượn sách');
    }
  }

  async function handleReserve(bookId: number) {
    setError('');
    setMessage('');
    try {
      await apiRequest('/api/reservations', {
        method: 'POST',
        body: JSON.stringify({ bookId }),
      });
      setMessage('Đã tạo phiếu đặt trước sách thành công (hiệu lực 30 ngày). Kiểm tra ở mục Đặt trước sách.');
      setDetailModal(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đặt trước sách');
    }
  }

  async function handleCreateBook(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      await apiRequest('/api/books', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setShowCreateModal(false);
      setForm({
        isbn: '',
        title: '',
        author: '',
        publisher: '',
        publish_year: 2024,
        category_id: categories[0]?.id || 1,
        shelf_location: 'Kệ A1-08',
        description: '',
        cover_url: '',
        cover_price: 150000,
        initial_copies: 2,
      });
      setMessage('Đã thêm đầu sách mới và tạo bản sao thành công.');
      await loadBooks();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi khi thêm đầu sách');
    }
  }

  async function handleUpdateBook(e: FormEvent) {
    e.preventDefault();
    if (!editBook) return;
    setError('');
    setMessage('');
    try {
      await apiRequest(`/api/books/${editBook.id}`, {
        method: 'PATCH',
        body: JSON.stringify(editForm),
      });
      setEditBook(null);
      setMessage(`Đã cập nhật thông tin đầu sách "${editForm.title}".`);
      await loadBooks();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi cập nhật đầu sách');
    }
  }

  async function handleAddCopy(e: FormEvent) {
    e.preventDefault();
    if (!detailModal) return;
    setError('');
    try {
      const res = await apiRequest<{ copy: BookCopy }>(`/api/books/${detailModal.book.id}/copies`, {
        method: 'POST',
        body: JSON.stringify({ barcode: newBarcode.trim() || undefined, condition: 'NEW' }),
      });
      await openDetail(detailModal.book.id);
      await loadBooks();
      setMessage(`Đã bổ sung bản sao ${res.copy.barcode}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi thêm bản sao');
    }
  }

  async function handleUpdateCopy(
    copyId: number,
    payload: { condition?: BookCopy['condition']; status?: 'AVAILABLE' | 'LOST' | 'DISPOSED' }
  ) {
    if (!detailModal) return;
    setError('');
    try {
      await apiRequest(`/api/books/copies/${copyId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      await openDetail(detailModal.book.id);
      await loadBooks();
      setMessage('Đã cập nhật trạng thái bản sao.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi cập nhật bản sao');
    }
  }

  async function handleCreateCategory(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await apiRequest<{ category: Category }>('/api/books/categories', {
        method: 'POST',
        body: JSON.stringify(catForm),
      });
      const catsRes = await apiRequest<{ categories: Category[] }>('/api/books/categories');
      setCategories(catsRes.categories);
      setShowCategoryModal(false);
      setCatForm({ code: '', name: '', description: '' });
      setMessage(`Đã thêm thể loại mới: ${res.category.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi thêm thể loại');
    }
  }

  async function handleDeleteBook(bookId: number) {
    setError('');
    setMessage('');
    try {
      await apiRequest(`/api/books/${bookId}`, { method: 'DELETE' });
      setDetailModal(null);
      setConfirmDeleteId(null);
      setMessage('Đã xóa đầu sách khỏi thư viện.');
      await loadBooks();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa đầu sách');
    }
  }

  const filteredBooks = books.filter((b) => {
    const avail = Number(b.available_copies);
    if (stockFilter === 'AVAILABLE') return avail > 0;
    if (stockFilter === 'OUT') return avail === 0;
    return true;
  });

  useEffect(() => {
    setPage(1);
  }, [query, categoryId, stockFilter, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredBooks.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedBooks = filteredBooks.slice(startIndex, startIndex + pageSize);

  function getBookCoverSrc(book: Book): string {
    const url = book.cover_url?.trim();
    return url ? url : `/api/books/${book.id}/cover.svg`;
  }

  function handleCoverError(e: SyntheticEvent<HTMLImageElement>, bookId: number) {
    const img = e.currentTarget;
    if (img.dataset.fallbackApplied === '1') return;
    img.dataset.fallbackApplied = '1';
    img.src = `/api/books/${bookId}/cover.svg`;
  }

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

      {!user && highlights && (
        <div style={{ display: 'grid', gap: 14, marginBottom: 18 }}>
          <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
            <div className="kpi-card">
              <div className="kpi-label">Đầu sách hiện có</div>
              <div className="kpi-value tabular">{highlights.stats.totalTitles}</div>
              <div className="kpi-sub">{highlights.stats.totalCategories} lĩnh vực chuyên ngành</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Tổng bản sao</div>
              <div className="kpi-value tabular">{highlights.stats.totalCopies}</div>
              <div className="kpi-sub">Sẵn sàng phục vụ: {highlights.stats.availableCopies} bản</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Quy định Mượn / Gia hạn</div>
              <div className="kpi-value tabular" style={{ fontSize: '1.15rem' }}>
                {highlights.rules.default_loan_days} ngày / {highlights.rules.max_active_loans} cuốn
              </div>
              <div className="kpi-sub">
                Gia hạn tối đa {highlights.rules.max_renew_count} lần (+{highlights.rules.renew_extra_days} ngày)
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Giữ chỗ đặt trước</div>
              <div className="kpi-value tabular" style={{ fontSize: '1.15rem' }}>
                {highlights.rules.reservation_hold_days} ngày ({highlights.rules.reservation_hold_days * 24} giờ)
              </div>
              <div className="kpi-sub">Tự động nhường theo hàng đợi FIFO</div>
            </div>
          </div>

          {highlights.topBooks.length > 0 && (
            <div className="card" style={{ padding: '12px 16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <strong style={{ fontSize: '0.86rem' }}>Đầu sách được mượn nhiều nhất:</strong>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {highlights.topBooks.map((tb, idx) => (
                    <button
                      key={tb.book_id}
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => void openDetail(tb.book_id)}
                    >
                      <span className="badge badge-amber">#{idx + 1}</span>
                      <span>{tb.title}</span>
                      <span className="tabular" style={{ fontSize: '0.74rem', color: 'var(--color-muted-foreground)' }}>
                        ({tb.borrow_count} lượt)
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {user?.role === 'READER' && readerSummary && (
        <div
          className="card"
          style={{
            marginBottom: 18,
            padding: '14px 18px',
            borderLeft: `4px solid ${readerSummary.eligible ? 'var(--color-success)' : 'var(--color-destructive)'}`,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: '0.94rem' }}>Trạng thái Thẻ &amp; Quyền Mượn Sách</strong>
                <span className={`badge ${readerSummary.eligible ? 'badge-green' : 'badge-red'}`}>
                  {readerSummary.eligible ? 'Đủ điều kiện mượn sách' : 'Đang tạm khóa quyền mượn'}
                </span>
                {readerSummary.readyReservationsCount > 0 && (
                  <span className="badge badge-blue">
                    Có {readerSummary.readyReservationsCount} sách đặt trước READY chờ nhận tại quầy
                  </span>
                )}
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--color-muted-foreground)', marginTop: 4 }}>
                Đang mượn: <strong className="tabular">{readerSummary.activeLoansCount}/{readerSummary.maxActiveLoans}</strong> cuốn
                {readerSummary.requestedLoansCount > 0 && ` (+${readerSummary.requestedLoansCount} chờ duyệt)`}
                {' · '}Hạn thẻ: <strong className="tabular">{readerSummary.cardExpiresAt || '—'}</strong>
                {readerSummary.unpaidFinesTotal > 0 && (
                  <> · Phí phạt chưa đóng: <strong style={{ color: 'var(--color-destructive)' }}>{formatMoney(readerSummary.unpaidFinesTotal)}</strong></>
                )}
              </div>
              {!readerSummary.eligible && readerSummary.blockReasons.length > 0 && (
                <div style={{ fontSize: '0.8rem', color: 'var(--color-destructive)', marginTop: 4 }}>
                  Lý do: {readerSummary.blockReasons.join(' ')}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="toolbar" style={{ marginBottom: 10 }}>
          <div className="toolbar-group" style={{ flex: 1 }}>
            <div className="search-box">
              <Search size={16} className="search-icon" aria-hidden="true" />
              <input
                className="input"
                style={{ width: '100%', paddingLeft: 36, paddingRight: query ? 34 : 12 }}
                placeholder="Tìm theo tên sách, tác giả, ISBN..."
                aria-label="Tìm kiếm đầu sách"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void loadBooks(query, categoryId);
                }}
              />
              {query && (
                <button
                  type="button"
                  className="search-clear"
                  aria-label="Xóa từ khóa tìm kiếm"
                  onClick={() => {
                    setQuery('');
                    void loadBooks('', categoryId);
                  }}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>

            <select
              className="select"
              aria-label="Lọc theo thể loại"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                void loadBooks(query, e.target.value);
              }}
            >
              <option value="">Tất cả thể loại</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="btn btn-outline"
              onClick={() => void loadBooks(query, categoryId)}
            >
              Tìm kiếm
            </button>
          </div>

          <div className="toolbar-group">
            <div className="seg-tabs" role="tablist" aria-label="Chế độ hiển thị">
              <button
                type="button"
                className={`seg-tab ${viewMode === 'grid' ? 'active' : ''}`}
                onClick={() => setViewMode('grid')}
                aria-label="Hiển thị dạng thẻ"
              >
                <LayoutGrid size={14} style={{ verticalAlign: 'middle' }} aria-hidden="true" /> Thẻ
              </button>
              <button
                type="button"
                className={`seg-tab ${viewMode === 'table' ? 'active' : ''}`}
                onClick={() => setViewMode('table')}
                aria-label="Hiển thị dạng bảng"
              >
                <List size={14} style={{ verticalAlign: 'middle' }} aria-hidden="true" /> Bảng
              </button>
            </div>

            {isStaff && (
              <>
                <button type="button" className="btn btn-outline" onClick={() => setShowCategoryModal(true)}>
                  <FolderPlus size={16} aria-hidden="true" />
                  Thể loại mới
                </button>
                <button type="button" className="btn btn-accent" onClick={() => setShowCreateModal(true)}>
                  <BookPlus size={16} aria-hidden="true" />
                  Thêm đầu sách
                </button>
              </>
            )}
          </div>
        </div>

        <div className="toolbar" style={{ marginBottom: 0, paddingTop: 10, borderTop: '1px solid var(--color-border-subtle)' }}>
          <div className="seg-tabs" role="tablist" aria-label="Lọc tình trạng trên kệ">
            <button
              type="button"
              className={`seg-tab ${stockFilter === 'ALL' ? 'active' : ''}`}
              onClick={() => setStockFilter('ALL')}
            >
              Tất cả ({books.length})
            </button>
            <button
              type="button"
              className={`seg-tab ${stockFilter === 'AVAILABLE' ? 'active' : ''}`}
              onClick={() => setStockFilter('AVAILABLE')}
            >
              Còn trên kệ ({books.filter((b) => Number(b.available_copies) > 0).length})
            </button>
            <button
              type="button"
              className={`seg-tab ${stockFilter === 'OUT' ? 'active' : ''}`}
              onClick={() => setStockFilter('OUT')}
            >
              Hết trên kệ ({books.filter((b) => Number(b.available_copies) === 0).length})
            </button>
          </div>
          <span style={{ fontSize: '0.8rem', color: 'var(--color-muted-foreground)' }}>
            Hiển thị {paginatedBooks.length} / {filteredBooks.length} đầu sách (Trang {safePage}/{totalPages})
          </span>
        </div>
      </div>

      {viewMode === 'grid' ? (
        <div className="books-grid">
          {paginatedBooks.map((book) => {
            const avail = Number(book.available_copies);
            const total = Number(book.total_copies);
            const pct = total > 0 ? Math.round((avail / total) * 100) : 0;
            return (
              <article key={book.id} className="book-card">
                <div className="book-spine" style={{ backgroundColor: book.cover_color || '#1E3A5F' }} />
                <div className="book-body">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span className="badge badge-blue">{book.category_name}</span>
                    <span className={`badge ${avail > 0 ? 'badge-green' : 'badge-amber'} tabular`}>
                      {avail > 0 ? `Còn ${avail}/${total} bản` : `Hết trên kệ (0/${total})`}
                    </span>
                  </div>
                  <div className="book-card-main">
                    <div className="book-cover-wrap">
                      <img
                        src={getBookCoverSrc(book)}
                        alt={`Bìa sách ${book.title}`}
                        className="book-cover-img"
                        loading="lazy"
                        onError={(e) => handleCoverError(e, book.id)}
                      />
                    </div>
                    <div className="book-card-info">
                      <h2 className="book-title">{book.title}</h2>
                      <div className="book-meta">
                        <div>
                          Tác giả: <strong>{book.author}</strong>
                        </div>
                        <div>
                          <code className="mono">{book.isbn}</code> · {book.publish_year} · {book.shelf_location} ·{' '}
                          <strong>{formatMoney(book.cover_price ?? 150000)}</strong>
                        </div>
                      </div>
                      <p className="book-desc-clamp">{book.description}</p>
                    </div>
                  </div>
                  <div className="stock-bar-wrap">
                    <div className="stock-bar-track">
                      <div
                        className="stock-bar-fill"
                        style={{
                          width: `${pct}%`,
                          background: avail > 0 ? 'var(--color-primary)' : 'var(--color-accent)',
                        }}
                      />
                    </div>
                  </div>
                </div>
                <div className="book-footer">
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => void openDetail(book.id)}
                    >
                      <Eye size={14} aria-hidden="true" />
                      Bản sao
                    </button>
                    {isStaff && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => openEditModal(book)}
                        aria-label={`Chỉnh sửa ${book.title}`}
                      >
                        <Edit3 size={14} aria-hidden="true" />
                        Sửa
                      </button>
                    )}
                  </div>
                  {!user && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onRequireAuth?.('login')}
                    >
                      Đăng nhập để Mượn / Đặt
                    </button>
                  )}
                  {user?.role === 'READER' && avail > 0 && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => void handleRequestLoan(book.id)}
                    >
                      <BookUp size={14} aria-hidden="true" />
                      Yêu cầu mượn
                    </button>
                  )}
                  {user?.role === 'READER' && avail === 0 && (
                    <button
                      type="button"
                      className="btn btn-accent btn-sm"
                      onClick={() => void handleReserve(book.id)}
                    >
                      <BookmarkCheck size={14} aria-hidden="true" />
                      Đặt trước
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Đầu sách</th>
                  <th>Tác giả</th>
                  <th>Thể loại</th>
                  <th>ISBN / Kệ</th>
                  <th>Tồn kho</th>
                  <th style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {paginatedBooks.map((book) => {
                  const avail = Number(book.available_copies);
                  const total = Number(book.total_copies);
                  return (
                    <tr key={book.id}>
                      <td>
                        <div className="book-table-title-cell">
                          <img
                            src={getBookCoverSrc(book)}
                            alt={`Bìa sách ${book.title}`}
                            className="book-table-cover"
                            loading="lazy"
                            onError={(e) => handleCoverError(e, book.id)}
                          />
                          <div>
                            <div style={{ fontWeight: 600 }}>{book.title}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--color-muted-foreground)' }}>
                              {book.publisher} ({book.publish_year})
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>{book.author}</td>
                      <td>
                        <span className="badge badge-blue">{book.category_name}</span>
                      </td>
                      <td>
                        <code className="mono">{book.isbn}</code>
                        <div style={{ fontSize: '0.75rem', color: 'var(--color-muted-foreground)' }}>
                          {book.shelf_location}
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${avail > 0 ? 'badge-green' : 'badge-amber'} tabular`}>
                          {avail}/{total} sẵn sàng
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => void openDetail(book.id)}
                          >
                            <Eye size={13} aria-hidden="true" /> Bản sao
                          </button>
                          {isStaff && (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => openEditModal(book)}
                            >
                              <Edit3 size={13} aria-hidden="true" /> Sửa
                            </button>
                          )}
                          {!user && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => onRequireAuth?.('login')}
                            >
                              Đăng nhập
                            </button>
                          )}
                          {user?.role === 'READER' && avail > 0 && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => void handleRequestLoan(book.id)}
                            >
                              Yêu cầu mượn
                            </button>
                          )}
                          {user?.role === 'READER' && avail === 0 && (
                            <button
                              type="button"
                              className="btn btn-accent btn-sm"
                              onClick={() => void handleReserve(book.id)}
                            >
                              Đặt trước
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {filteredBooks.length > 0 && (
        <div className="pagination-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.82rem', color: 'var(--color-muted-foreground)' }}>
            <span>
              Đang xem <strong>{startIndex + 1}</strong>–<strong>{Math.min(startIndex + pageSize, filteredBooks.length)}</strong> trên{' '}
              <strong>{filteredBooks.length}</strong> đầu sách
            </span>
            <select
              className="select"
              style={{ width: 'auto', padding: '5px 10px', fontSize: '0.8rem' }}
              aria-label="Số sách mỗi trang"
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value) as 24 | 48 | 130)}
            >
              <option value={24}>24 / trang</option>
              <option value={48}>48 / trang</option>
              <option value={130}>Tất cả (130)</option>
            </select>
          </div>
          {totalPages > 1 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Trang trước
              </button>
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pNum) => (
                <button
                  key={pNum}
                  type="button"
                  className={`btn btn-sm ${pNum === safePage ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => setPage(pNum)}
                >
                  {pNum}
                </button>
              ))}
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Trang sau
              </button>
            </div>
          )}
        </div>
      )}

      {detailModal && (
        <Modal title={detailModal.book.title} onClose={() => setDetailModal(null)}>
          <div className="book-detail-hero">
            <img
              src={getBookCoverSrc(detailModal.book)}
              alt={`Bìa sách ${detailModal.book.title}`}
              className="book-detail-cover"
              onError={(e) => handleCoverError(e, detailModal.book.id)}
            />
            <div style={{ flex: 1, minWidth: 0, display: 'grid', gap: 6 }}>
            <div>
              <strong>Tác giả:</strong> {detailModal.book.author} · <strong>Thể loại:</strong>{' '}
              <span className="badge badge-blue">{detailModal.book.category_name}</span>
            </div>
            <div>
              <strong>ISBN:</strong> <code className="mono">{detailModal.book.isbn}</code> ·{' '}
              <strong>NXB:</strong> {detailModal.book.publisher || '—'} ({detailModal.book.publish_year})
            </div>
            <div>
              <strong>Vị trí kệ:</strong> {detailModal.book.shelf_location} ·{' '}
              <strong>Giá bìa:</strong> <span className="tabular">{formatMoney(detailModal.book.cover_price ?? 150000)}</span> ·{' '}
              <strong>Sẵn sàng:</strong>{' '}
              <span className="tabular">
                {detailModal.book.available_copies}/{detailModal.book.total_copies} bản
              </span>
            </div>
            {detailModal.book.description && (
              <div style={{ color: 'var(--color-muted-foreground)' }}>{detailModal.book.description}</div>
            )}
            <div style={{ display: 'flex', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
              {!user && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onRequireAuth?.('login')}
                >
                  Đăng nhập để Mượn / Đặt trước
                </button>
              )}
              {user?.role === 'READER' && Number(detailModal.book.available_copies) > 0 && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => void handleRequestLoan(detailModal.book.id)}
                >
                  <BookUp size={14} aria-hidden="true" />
                  Gửi yêu cầu mượn online
                </button>
              )}
              {user?.role === 'READER' && Number(detailModal.book.available_copies) === 0 && (
                <button
                  type="button"
                  className="btn btn-accent btn-sm"
                  onClick={() => void handleReserve(detailModal.book.id)}
                >
                  <BookmarkCheck size={14} aria-hidden="true" />
                  Đặt trước sách (hết bản trên kệ)
                </button>
              )}
            </div>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Mã vạch</th>
                  <th>Tình trạng vật lý</th>
                  <th>Trạng thái lưu thông</th>
                  {isStaff && <th style={{ textAlign: 'right' }}>Quản lý bản sao</th>}
                </tr>
              </thead>
              <tbody>
                {detailModal.copies.map((cp) => (
                  <tr key={cp.id}>
                    <td>
                      <code className="mono">{cp.barcode}</code>
                    </td>
                    <td>
                      {isStaff ? (
                        <select
                          className="select"
                          style={{ padding: '4px 8px', fontSize: '0.8rem' }}
                          aria-label={`Tình trạng bản sao ${cp.barcode}`}
                          value={cp.condition}
                          onChange={(e) =>
                            void handleUpdateCopy(cp.id, {
                              condition: e.target.value as BookCopy['condition'],
                            })
                          }
                        >
                          <option value="NEW">NEW</option>
                          <option value="GOOD">GOOD</option>
                          <option value="FAIR">FAIR</option>
                          <option value="DAMAGED">DAMAGED</option>
                        </select>
                      ) : (
                        cp.condition
                      )}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          cp.status === 'AVAILABLE'
                            ? 'badge-green'
                            : cp.status === 'BORROWED'
                              ? 'badge-amber'
                              : cp.status === 'RESERVED'
                                ? 'badge-blue'
                                : 'badge-red'
                        }`}
                      >
                        {cp.status}
                      </span>
                    </td>
                    {isStaff && (
                      <td style={{ textAlign: 'right' }}>
                        {cp.status === 'AVAILABLE' && (
                          <div style={{ display: 'inline-flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => void handleUpdateCopy(cp.id, { status: 'DISPOSED' })}
                            >
                              Thanh lý
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => void handleUpdateCopy(cp.id, { status: 'LOST' })}
                            >
                              Báo mất
                            </button>
                          </div>
                        )}
                        {(cp.status === 'LOST' || cp.status === 'DISPOSED') && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => void handleUpdateCopy(cp.id, { status: 'AVAILABLE' })}
                          >
                            Khôi phục kệ
                          </button>
                        )}
                        {(cp.status === 'BORROWED' || cp.status === 'RESERVED') && (
                          <span style={{ fontSize: '0.76rem', color: 'var(--color-muted-foreground)' }}>
                            Đang lưu thông
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {user?.role === 'ADMIN' && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                marginTop: 14,
                paddingTop: 12,
                borderTop: '1px solid var(--color-border-subtle)',
              }}
            >
              <span style={{ fontSize: '0.78rem', color: 'var(--color-muted-foreground)' }}>
                Quyền Quản trị viên: chỉ xóa được đầu sách chưa có lịch sử mượn/đặt trước.
              </span>
              {confirmDeleteId === detailModal.book.id ? (
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => void handleDeleteBook(detailModal.book.id)}
                  >
                    Xác nhận xóa
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setConfirmDeleteId(null)}
                  >
                    Hủy
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => setConfirmDeleteId(detailModal.book.id)}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  Xóa đầu sách
                </button>
              )}
            </div>
          )}

          {isStaff && (
            <form
              onSubmit={handleAddCopy}
              style={{
                display: 'flex',
                gap: 8,
                marginTop: 16,
                paddingTop: 14,
                borderTop: '1px solid var(--color-border-subtle)',
              }}
            >
              <input
                className="input"
                style={{ flex: 1 }}
                value={newBarcode}
                onChange={(e) => setNewBarcode(e.target.value)}
                placeholder="Để trống để hệ thống tự sinh TLU-BK-xxx"
                aria-label="Mã vạch bản sao mới"
              />
              <button className="btn btn-primary btn-sm" type="submit">
                <Plus size={14} aria-hidden="true" /> Thêm bản sao
              </button>
            </form>
          )}
        </Modal>
      )}

      {editBook && (
        <Modal
          title={`Chỉnh sửa: ${editBook.title}`}
          onClose={() => setEditBook(null)}
          footer={
            <button className="btn btn-primary" form="edit-book-form" type="submit">
              Lưu thay đổi
            </button>
          }
        >
          <form id="edit-book-form" onSubmit={handleUpdateBook} className="form-grid">
            <div className="field">
              <label htmlFor="edit-title">Tên đầu sách</label>
              <input
                id="edit-title"
                className="input"
                required
                value={editForm.title}
                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
              />
            </div>
            <div className="form-row-2">
              <div className="field">
                <label htmlFor="edit-author">Tác giả</label>
                <input
                  id="edit-author"
                  className="input"
                  required
                  value={editForm.author}
                  onChange={(e) => setEditForm({ ...editForm, author: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="edit-category">Thể loại</label>
                <select
                  id="edit-category"
                  className="select"
                  value={editForm.category_id}
                  onChange={(e) => setEditForm({ ...editForm, category_id: Number(e.target.value) })}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="form-row-2">
              <div className="field">
                <label htmlFor="edit-shelf">Vị trí kệ</label>
                <input
                  id="edit-shelf"
                  className="input"
                  value={editForm.shelf_location}
                  onChange={(e) => setEditForm({ ...editForm, shelf_location: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="edit-year">Năm xuất bản</label>
                <input
                  id="edit-year"
                  className="input"
                  type="number"
                  value={editForm.publish_year}
                  onChange={(e) => setEditForm({ ...editForm, publish_year: Number(e.target.value) })}
                />
              </div>
            </div>
            <div className="form-row-2">
              <div className="field">
                <label htmlFor="edit-price">Giá bìa (VNĐ)</label>
                <input
                  id="edit-price"
                  className="input"
                  type="number"
                  min={0}
                  step={1000}
                  value={editForm.cover_price}
                  onChange={(e) => setEditForm({ ...editForm, cover_price: Number(e.target.value) })}
                />
              </div>
              <div className="field">
                <label htmlFor="edit-cover-url">URL ảnh bìa (tùy chọn)</label>
                <input
                  id="edit-cover-url"
                  className="input"
                  value={editForm.cover_url}
                  onChange={(e) => setEditForm({ ...editForm, cover_url: e.target.value })}
                  placeholder="https://..."
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="edit-desc">Mô tả</label>
              <textarea
                id="edit-desc"
                className="textarea"
                rows={3}
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
              />
            </div>
          </form>
        </Modal>
      )}

      {showCreateModal && (
        <Modal
          title="Thêm đầu sách mới"
          onClose={() => setShowCreateModal(false)}
          footer={
            <button className="btn btn-primary" form="create-book-form" type="submit">
              Lưu đầu sách
            </button>
          }
        >
          <form id="create-book-form" onSubmit={handleCreateBook} className="form-grid">
            <div className="form-row-2">
              <div className="field">
                <label htmlFor="create-isbn">ISBN</label>
                <input
                  id="create-isbn"
                  className="input"
                  required
                  value={form.isbn}
                  onChange={(e) => setForm({ ...form, isbn: e.target.value })}
                  placeholder="978-..."
                />
              </div>
              <div className="field">
                <label htmlFor="create-cat">Thể loại</label>
                <select
                  id="create-cat"
                  className="select"
                  value={form.category_id}
                  onChange={(e) => setForm({ ...form, category_id: Number(e.target.value) })}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="field">
              <label htmlFor="create-title">Tên đầu sách</label>
              <input
                id="create-title"
                className="input"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div className="form-row-2">
              <div className="field">
                <label htmlFor="create-author">Tác giả</label>
                <input
                  id="create-author"
                  className="input"
                  required
                  value={form.author}
                  onChange={(e) => setForm({ ...form, author: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="create-year">Năm xuất bản</label>
                <input
                  id="create-year"
                  className="input"
                  type="number"
                  required
                  value={form.publish_year}
                  onChange={(e) => setForm({ ...form, publish_year: Number(e.target.value) })}
                />
              </div>
            </div>
            <div className="form-row-2">
              <div className="field">
                <label htmlFor="create-shelf">Vị trí kệ</label>
                <input
                  id="create-shelf"
                  className="input"
                  value={form.shelf_location}
                  onChange={(e) => setForm({ ...form, shelf_location: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="create-copies">Số bản sao khởi tạo</label>
                <input
                  id="create-copies"
                  className="input"
                  type="number"
                  min={1}
                  max={20}
                  value={form.initial_copies}
                  onChange={(e) => setForm({ ...form, initial_copies: Number(e.target.value) })}
                />
              </div>
            </div>
            <div className="form-row-2">
              <div className="field">
                <label htmlFor="create-price">Giá bìa (VNĐ)</label>
                <input
                  id="create-price"
                  className="input"
                  type="number"
                  min={0}
                  step={1000}
                  value={form.cover_price}
                  onChange={(e) => setForm({ ...form, cover_price: Number(e.target.value) })}
                />
              </div>
              <div className="field">
                <label htmlFor="create-cover-url">URL ảnh bìa (tùy chọn)</label>
                <input
                  id="create-cover-url"
                  className="input"
                  value={form.cover_url}
                  onChange={(e) => setForm({ ...form, cover_url: e.target.value })}
                  placeholder="https://..."
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="create-desc">Mô tả ngắn</label>
              <textarea
                id="create-desc"
                className="textarea"
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
          </form>
        </Modal>
      )}
      {showCategoryModal && isStaff && (
        <Modal
          title="Thêm thể loại sách mới"
          onClose={() => setShowCategoryModal(false)}
          footer={
            <button className="btn btn-primary" form="create-category-form" type="submit">
              Tạo thể loại
            </button>
          }
        >
          <form id="create-category-form" onSubmit={handleCreateCategory} className="form-grid">
            <div className="form-row-2">
              <div className="field">
                <label htmlFor="cat-code">Mã thể loại</label>
                <input
                  id="cat-code"
                  className="input"
                  required
                  minLength={2}
                  maxLength={12}
                  value={catForm.code}
                  onChange={(e) => setCatForm({ ...catForm, code: e.target.value.toUpperCase() })}
                  placeholder="VD: YTE"
                />
              </div>
              <div className="field">
                <label htmlFor="cat-name">Tên thể loại</label>
                <input
                  id="cat-name"
                  className="input"
                  required
                  value={catForm.name}
                  onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  placeholder="Y học & Sức khỏe"
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="cat-desc">Mô tả</label>
              <textarea
                id="cat-desc"
                className="textarea"
                rows={2}
                value={catForm.description}
                onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
              />
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
