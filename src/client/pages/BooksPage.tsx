import { FormEvent, useEffect, useState } from 'react';
import { BookPlus, BookmarkCheck, Eye, Plus, Search } from 'lucide-react';
import { apiRequest } from '../api';
import { Book, BookCopy, Category, User } from '../types';

export function BooksPage({ user }: { user: User }) {
  const isStaff = user.role === 'LIBRARIAN' || user.role === 'ADMIN';
  const [books, setBooks] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [detailModal, setDetailModal] = useState<{ book: Book; copies: BookCopy[] } | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newBarcode, setNewBarcode] = useState('');

  const [form, setForm] = useState({
    isbn: '',
    title: '',
    author: '',
    publisher: '',
    publish_year: 2024,
    category_id: 1,
    shelf_location: 'Kệ A1-08',
    description: '',
    initial_copies: 2,
  });

  async function loadBooks(q = query, cat = categoryId) {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (cat) params.set('categoryId', cat);
    const res = await apiRequest<{ books: Book[] }>(`/api/books?${params.toString()}`);
    setBooks(res.books);
  }

  useEffect(() => {
    apiRequest<{ categories: Category[] }>('/api/books/categories')
      .then((res) => setCategories(res.categories))
      .catch(() => {});
    void loadBooks('', '');
  }, []);

  async function openDetail(bookId: number) {
    setError('');
    try {
      const detail = await apiRequest<{ book: Book; copies: BookCopy[] }>(`/api/books/${bookId}`);
      setDetailModal(detail);
      setNewBarcode(`TLU-BK-${String(Math.floor(100 + Math.random() * 899))}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được chi tiết sách');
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
      setMessage('Đã tạo phiếu đặt trước sách thành công! Kiểm tra ở mục Đặt trước sách.');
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
        initial_copies: 2,
      });
      setMessage('Đã thêm đầu sách mới và tạo bản sao thành công.');
      await loadBooks();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi khi thêm đầu sách');
    }
  }

  async function handleAddCopy(e: FormEvent) {
    e.preventDefault();
    if (!detailModal) return;
    setError('');
    try {
      await apiRequest(`/api/books/${detailModal.book.id}/copies`, {
        method: 'POST',
        body: JSON.stringify({ barcode: newBarcode, condition: 'NEW' }),
      });
      await openDetail(detailModal.book.id);
      await loadBooks();
      setMessage(`Đã bổ sung bản sao ${newBarcode}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi thêm bản sao');
    }
  }

  return (
    <div>
      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <div className="toolbar-group" style={{ flex: 1 }}>
            <div style={{ position: 'relative', minWidth: 260, flex: 1, maxWidth: 380 }}>
              <input
                className="input"
                style={{ width: '100%', paddingLeft: 34 }}
                placeholder="Tìm theo tên sách, tác giả, ISBN..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void loadBooks(query, categoryId);
                }}
              />
              <Search
                size={16}
                style={{ position: 'absolute', left: 10, top: 10, color: '#5b6472' }}
              />
            </div>

            <select
              className="select"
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

            <button className="btn btn-outline" onClick={() => void loadBooks(query, categoryId)}>
              Tìm kiếm
            </button>
          </div>

          {isStaff && (
            <button className="btn btn-accent" onClick={() => setShowCreateModal(true)}>
              <BookPlus size={16} />
              Thêm đầu sách
            </button>
          )}
        </div>
      </div>

      <div className="books-grid">
        {books.map((book) => {
          const avail = Number(book.available_copies);
          const total = Number(book.total_copies);
          return (
            <article key={book.id} className="book-card">
              <div className="book-spine" style={{ backgroundColor: book.cover_color || '#132238' }} />
              <div className="book-body">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span className="badge badge-blue">{book.category_name}</span>
                  <span className={`badge ${avail > 0 ? 'badge-green' : 'badge-amber'}`}>
                    {avail > 0 ? `Còn ${avail}/${total} bản` : `Hết trên kệ (0/${total})`}
                  </span>
                </div>
                <h3 className="book-title">{book.title}</h3>
                <div className="book-meta">
                  <div>Tác giả: <strong>{book.author}</strong></div>
                  <div>ISBN: <code>{book.isbn}</code> · {book.publish_year} · {book.shelf_location}</div>
                </div>
                <p style={{ margin: '4px 0 0', fontSize: 12.5, color: '#4b5563' }}>
                  {book.description}
                </p>
              </div>
              <div className="book-footer">
                <button className="btn btn-outline btn-sm" onClick={() => void openDetail(book.id)}>
                  <Eye size={14} />
                  Xem bản sao
                </button>
                {user.role === 'READER' && avail === 0 && (
                  <button
                    className="btn btn-accent btn-sm"
                    onClick={() => void handleReserve(book.id)}
                  >
                    <BookmarkCheck size={14} />
                    Đặt trước
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {detailModal && (
        <div className="modal-backdrop" onClick={() => setDetailModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{detailModal.book.title}</h3>
              <button className="btn btn-outline btn-sm" onClick={() => setDetailModal(null)}>
                Đóng
              </button>
            </div>
            <div className="modal-body">
              <p style={{ marginTop: 0, color: '#5b6472', fontSize: 13 }}>
                Tác giả: <strong>{detailModal.book.author}</strong> · Vị trí:{' '}
                <strong>{detailModal.book.shelf_location}</strong>
              </p>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Mã vạch</th>
                      <th>Tình trạng</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detailModal.copies.map((cp) => (
                      <tr key={cp.id}>
                        <td><code>{cp.barcode}</code></td>
                        <td>{cp.condition}</td>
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
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {isStaff && (
                <form
                  onSubmit={handleAddCopy}
                  style={{ display: 'flex', gap: 8, marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border)' }}
                >
                  <input
                    className="input"
                    style={{ flex: 1 }}
                    value={newBarcode}
                    onChange={(e) => setNewBarcode(e.target.value)}
                    placeholder="Mã vạch bản sao mới"
                    required
                  />
                  <button className="btn btn-primary btn-sm" type="submit">
                    <Plus size={14} /> Thêm bản sao
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {showCreateModal && (
        <div className="modal-backdrop" onClick={() => setShowCreateModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Thêm đầu sách mới</h3>
              <button className="btn btn-outline btn-sm" onClick={() => setShowCreateModal(false)}>
                Hủy
              </button>
            </div>
            <form onSubmit={handleCreateBook}>
              <div className="modal-body form-grid">
                <div className="form-row-2">
                  <div className="field">
                    <label>ISBN</label>
                    <input
                      className="input"
                      required
                      value={form.isbn}
                      onChange={(e) => setForm({ ...form, isbn: e.target.value })}
                      placeholder="978-..."
                    />
                  </div>
                  <div className="field">
                    <label>Thể loại</label>
                    <select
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
                  <label>Tên đầu sách</label>
                  <input
                    className="input"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                  />
                </div>
                <div className="form-row-2">
                  <div className="field">
                    <label>Tác giả</label>
                    <input
                      className="input"
                      required
                      value={form.author}
                      onChange={(e) => setForm({ ...form, author: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Năm xuất bản</label>
                    <input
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
                    <label>Vị trí kệ</label>
                    <input
                      className="input"
                      value={form.shelf_location}
                      onChange={(e) => setForm({ ...form, shelf_location: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Số bản sao khởi tạo</label>
                    <input
                      className="input"
                      type="number"
                      min={1}
                      max={20}
                      value={form.initial_copies}
                      onChange={(e) => setForm({ ...form, initial_copies: Number(e.target.value) })}
                    />
                  </div>
                </div>
                <div className="field">
                  <label>Mô tả ngắn</label>
                  <textarea
                    className="textarea"
                    rows={2}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button className="btn btn-primary" type="submit">
                  Lưu đầu sách
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
