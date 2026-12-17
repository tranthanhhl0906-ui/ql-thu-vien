import { FormEvent, useEffect, useState } from 'react';
import { Lock, Unlock, UserPlus } from 'lucide-react';
import { apiRequest } from '../api';
import { User, UserRole, UserStatus } from '../types';

export function UsersPage({ currentUser }: { currentUser: User }) {
  const [users, setUsers] = useState<User[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    member_code: '',
    full_name: '',
    email: '',
    password: 'SinhVien@123',
    role: 'READER' as UserRole,
    phone: '',
  });

  async function load() {
    const res = await apiRequest<{ users: User[] }>('/api/users');
    setUsers(res.users);
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      await apiRequest('/api/users', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setShowModal(false);
      setForm({
        member_code: '',
        full_name: '',
        email: '',
        password: 'SinhVien@123',
        role: 'READER',
        phone: '',
      });
      setMessage('Đã tạo tài khoản thành công.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi tạo tài khoản');
    }
  }

  async function toggleStatus(target: User) {
    const nextStatus: UserStatus = target.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE';
    setError('');
    setMessage('');
    try {
      await apiRequest(`/api/users/${target.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setMessage(`Đã cập nhật trạng thái tài khoản ${target.member_code} thành ${nextStatus}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi cập nhật trạng thái');
    }
  }

  return (
    <div>
      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="toolbar">
        <div style={{ color: '#5b6472', fontSize: 13 }}>
          Tổng số tài khoản: {users.length}
          {currentUser.role !== 'ADMIN' && (
            <span style={{ marginLeft: 12, color: '#b45309', fontWeight: 500 }}>
              · Chế độ chỉ xem — chỉ Quản trị viên được cấp/khóa tài khoản
            </span>
          )}
        </div>
        {currentUser.role === 'ADMIN' && (
          <button className="btn btn-accent" onClick={() => setShowModal(true)}>
            <UserPlus size={16} />
            Thêm tài khoản
          </button>
        )}
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Mã thẻ</th>
                <th>Họ và tên</th>
                <th>Email</th>
                <th>Vai trò</th>
                <th>Điện thoại</th>
                <th>Trạng thái</th>
                {currentUser.role === 'ADMIN' && <th style={{ textAlign: 'right' }}>Thao tác</th>}
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td><code>{u.member_code}</code></td>
                  <td><strong>{u.full_name}</strong></td>
                  <td>{u.email}</td>
                  <td><span className="badge badge-blue">{u.role}</span></td>
                  <td>{u.phone || '—'}</td>
                  <td>
                    <span className={`badge ${u.status === 'ACTIVE' ? 'badge-green' : 'badge-red'}`}>
                      {u.status}
                    </span>
                  </td>
                  {currentUser.role === 'ADMIN' && (
                    <td style={{ textAlign: 'right' }}>
                      {u.id !== currentUser.id && (
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => void toggleStatus(u)}
                        >
                          {u.status === 'ACTIVE' ? <Lock size={13} /> : <Unlock size={13} />}
                          {u.status === 'ACTIVE' ? 'Khóa' : 'Mở khóa'}
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && currentUser.role === 'ADMIN' && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Cấp tài khoản thư viện mới</h3>
              <button className="btn btn-outline btn-sm" onClick={() => setShowModal(false)}>
                Hủy
              </button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="modal-body form-grid">
                <div className="form-row-2">
                  <div className="field">
                    <label>Mã thẻ / Mã SV</label>
                    <input
                      className="input"
                      required
                      value={form.member_code}
                      onChange={(e) => setForm({ ...form, member_code: e.target.value })}
                      placeholder="A45105"
                    />
                  </div>
                  <div className="field">
                    <label>Vai trò</label>
                    <select
                      className="select"
                      value={form.role}
                      onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
                    >
                      <option value="READER">READER (Bạn đọc)</option>
                      <option value="LIBRARIAN">LIBRARIAN (Thủ thư)</option>
                      <option value="ADMIN">ADMIN (Quản trị viên)</option>
                    </select>
                  </div>
                </div>
                <div className="field">
                  <label>Họ và tên</label>
                  <input
                    className="input"
                    required
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  />
                </div>
                <div className="form-row-2">
                  <div className="field">
                    <label>Email</label>
                    <input
                      className="input"
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Số điện thoại</label>
                    <input
                      className="input"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    />
                  </div>
                </div>
                <div className="field">
                  <label>Mật khẩu khởi tạo</label>
                  <input
                    className="input"
                    type="password"
                    required
                    minLength={6}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button className="btn btn-primary" type="submit">
                  Tạo tài khoản
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
