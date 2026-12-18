import { FormEvent, useEffect, useState } from 'react';
import {
  CalendarPlus,
  Check,
  Edit3,
  KeyRound,
  Lock,
  Minus,
  Search,
  Shield,
  ShieldAlert,
  Unlock,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { apiRequest } from '../api';
import { Modal } from '../components/Modal';
import { PermissionsResponse, User, UserRole, UserStatus } from '../types';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Quản trị viên',
  LIBRARIAN: 'Thủ thư · Quản lý',
  READER: 'Bạn đọc',
};

export function UsersPage({ currentUser }: { currentUser: User }) {
  const [subTab, setSubTab] = useState<'accounts' | 'rbac'>('accounts');
  const [users, setUsers] = useState<User[]>([]);
  const [rbacData, setRbacData] = useState<PermissionsResponse | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | UserStatus>('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [editForm, setEditForm] = useState<{ full_name: string; phone: string; role: UserRole }>({
    full_name: '',
    phone: '',
    role: 'READER',
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    username: '',
    member_code: '',
    full_name: '',
    email: '',
    password: '',
    role: 'READER' as UserRole,
    phone: '',
  });

  async function load() {
    const [usersRes, permRes] = await Promise.all([
      apiRequest<{ users: User[] }>('/api/users'),
      apiRequest<PermissionsResponse>('/api/auth/permissions'),
    ]);
    setUsers(usersRes.users);
    setRbacData(permRes);
  }

  useEffect(() => {
    load().catch((err: unknown) =>
      setError(err instanceof Error ? err.message : 'Không tải được dữ liệu')
    );
  }, []);

  useEffect(() => {
    setPage(1);
  }, [searchTerm, roleFilter, statusFilter, pageSize]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      await apiRequest('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          username: form.username.trim() || undefined,
        }),
      });
      setShowModal(false);
      setForm({
        username: '',
        member_code: '',
        full_name: '',
        email: '',
        password: '',
        role: 'READER',
        phone: '',
      });
      setMessage('Đã tạo tài khoản thành công.');
      await load();
    } catch (err) {
      setForm((prev) => ({ ...prev, password: '' }));
      setError(err instanceof Error ? err.message : 'Lỗi tạo tài khoản');
    }
  }

  function openEditUser(target: User) {
    setError('');
    setMessage('');
    setEditingUser(target);
    setEditForm({
      full_name: target.full_name,
      phone: target.phone ?? '',
      role: target.role,
    });
  }

  async function handleUpdateUser(e: FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    setError('');
    setMessage('');
    try {
      await apiRequest(`/api/users/${editingUser.id}`, {
        method: 'PATCH',
        body: JSON.stringify(editForm),
      });
      setMessage(`Đã cập nhật hồ sơ & phân quyền cho ${editingUser.member_code}.`);
      setEditingUser(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi cập nhật tài khoản');
    }
  }

  async function handleResetPassword(e: FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    setError('');
    setMessage('');
    if (newPassword.length < 6) {
      setNewPassword('');
      setConfirmNewPassword('');
      setError('Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setNewPassword('');
      setConfirmNewPassword('');
      setError('Hai ô mật khẩu mới không khớp nhau.');
      return;
    }
    try {
      await apiRequest(`/api/users/${resetTarget.id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ password: newPassword }),
      });
      setMessage(`Đã đặt lại mật khẩu mới cho tài khoản ${resetTarget.member_code}.`);
      setResetTarget(null);
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err) {
      setNewPassword('');
      setConfirmNewPassword('');
      setError(err instanceof Error ? err.message : 'Lỗi đặt lại mật khẩu');
    }
  }

  async function handleRenewCard(target: User) {
    setError('');
    setMessage('');
    try {
      const res = await apiRequest<{ user: User }>(`/api/users/${target.id}/renew-card`, {
        method: 'POST',
        body: JSON.stringify({ days: 365 }),
      });
      setMessage(`Đã gia hạn thẻ bạn đọc ${target.member_code} đến ${res.user.card_expires_at}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi gia hạn thẻ bạn đọc');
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

  const readerCount = users.filter((u) => u.role === 'READER').length;
  const librarianCount = users.filter((u) => u.role === 'LIBRARIAN').length;
  const adminCount = users.filter((u) => u.role === 'ADMIN').length;
  const lockedCount = users.filter((u) => u.status === 'LOCKED').length;

  const filteredUsers = users.filter((u) => {
    if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
    if (statusFilter !== 'ALL' && u.status !== statusFilter) return false;
    if (!searchTerm.trim()) return true;
    const kw = searchTerm.trim().toLowerCase();
    return (
      u.full_name.toLowerCase().includes(kw) ||
      u.username.toLowerCase().includes(kw) ||
      u.member_code.toLowerCase().includes(kw) ||
      u.email.toLowerCase().includes(kw) ||
      (u.phone ?? '').toLowerCase().includes(kw)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const paginatedUsers = filteredUsers.slice(startIdx, startIdx + pageSize);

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

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Tổng tài khoản</span>
            <span className="kpi-icon">
              <Users size={16} aria-hidden="true" />
            </span>
          </div>
          <div className="kpi-value tabular">{users.length}</div>
          <div className="kpi-sub">Đang hiển thị: {filteredUsers.length}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Bạn đọc (READER)</span>
            <span className="kpi-icon ok">
              <UserCheck size={16} aria-hidden="true" />
            </span>
          </div>
          <div className="kpi-value tabular">{readerCount}</div>
          <div className="kpi-sub">Sinh viên &amp; độc giả</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Thủ thư (LIBRARIAN)</span>
            <span className="kpi-icon">
              <Users size={16} aria-hidden="true" />
            </span>
          </div>
          <div className="kpi-value tabular">{librarianCount}</div>
          <div className="kpi-sub">Vận hành quầy mượn trả</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Quản trị viên (ADMIN)</span>
            <span className="kpi-icon gold">
              <ShieldAlert size={16} aria-hidden="true" />
            </span>
          </div>
          <div className="kpi-value tabular">{adminCount}</div>
          <div className="kpi-sub">Quản trị phân quyền</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Đang bị khóa</span>
            <span className={`kpi-icon ${lockedCount > 0 ? 'warn' : 'ok'}`}>
              <Lock size={16} aria-hidden="true" />
            </span>
          </div>
          <div
            className="kpi-value tabular"
            style={{ color: lockedCount > 0 ? 'var(--color-destructive)' : 'var(--color-success)' }}
          >
            {lockedCount}
          </div>
          <div className="kpi-sub">Không thể đăng nhập</div>
        </div>
      </div>

      <div className="toolbar" style={{ marginBottom: 14 }}>
        <div className="seg-tabs" role="tablist" aria-label="Chế độ trang Quản lý người dùng">
          <button
            type="button"
            className={`seg-tab ${subTab === 'accounts' ? 'active' : ''}`}
            onClick={() => setSubTab('accounts')}
          >
            <Users size={14} style={{ verticalAlign: 'middle', marginRight: 5 }} aria-hidden="true" />
            Danh sách tài khoản ({users.length})
          </button>
          <button
            type="button"
            className={`seg-tab ${subTab === 'rbac' ? 'active' : ''}`}
            onClick={() => setSubTab('rbac')}
          >
            <Shield size={14} style={{ verticalAlign: 'middle', marginRight: 5 }} aria-hidden="true" />
            Ma trận Phân quyền (RBAC)
          </button>
        </div>

        {currentUser.role !== 'ADMIN' && (
          <span className="badge badge-amber">
            Quyền Thủ thư: gia hạn thẻ bạn đọc &amp; tra cứu danh sách — chỉ Quản trị viên được tạo, phân quyền &amp; khóa tài khoản
          </span>
        )}
      </div>

      {subTab === 'accounts' ? (
        <>
          <div className="card" style={{ marginBottom: 18 }}>
            <div className="toolbar" style={{ marginBottom: 0 }}>
              <div className="toolbar-group" style={{ flex: 1 }}>
                <div className="search-box">
                  <Search size={16} className="search-icon" aria-hidden="true" />
                  <input
                    className="input"
                    style={{ width: '100%', paddingLeft: 36, paddingRight: searchTerm ? 34 : 12 }}
                    placeholder="Tìm theo tên, @username, mã thẻ, email, số điện thoại..."
                    aria-label="Tìm kiếm tài khoản"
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

                <select
                  className="select"
                  aria-label="Lọc theo vai trò"
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value as 'ALL' | UserRole)}
                >
                  <option value="ALL">Tất cả vai trò ({users.length})</option>
                  <option value="READER">Bạn đọc ({readerCount})</option>
                  <option value="LIBRARIAN">Thủ thư · Quản lý ({librarianCount})</option>
                  <option value="ADMIN">Quản trị viên ({adminCount})</option>
                </select>

                <select
                  className="select"
                  aria-label="Lọc theo trạng thái"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'ALL' | UserStatus)}
                >
                  <option value="ALL">Mọi trạng thái</option>
                  <option value="ACTIVE">Đang hoạt động (ACTIVE)</option>
                  <option value="LOCKED">Đã khóa (LOCKED)</option>
                </select>
              </div>

              {currentUser.role === 'ADMIN' && (
                <button type="button" className="btn btn-accent" onClick={() => setShowModal(true)}>
                  <UserPlus size={16} aria-hidden="true" />
                  Thêm tài khoản
                </button>
              )}
            </div>
          </div>

          <div className="card">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Thành viên</th>
                    <th>Mã thẻ</th>
                    <th>Email</th>
                    <th>Vai trò</th>
                    <th>Điện thoại</th>
                    <th>Trạng thái</th>
                    <th>Hạn thẻ</th>
                    <th style={{ textAlign: 'right' }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedUsers.map((u) => {
                    const todayIso = new Date().toISOString().slice(0, 10);
                    const cardExpired = Boolean(u.card_expires_at && u.card_expires_at < todayIso);
                    return (
                    <tr key={u.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span className={`avatar-circle avatar-${u.role}`} aria-hidden="true">
                            {getInitials(u.full_name)}
                          </span>
                          <div>
                            <strong style={{ display: 'block' }}>{u.full_name}</strong>
                            <span style={{ fontSize: '0.76rem', color: 'var(--color-muted-foreground)' }}>
                              @{u.username}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <code className="mono">{u.member_code}</code>
                      </td>
                      <td>{u.email}</td>
                      <td>
                        <span
                          className={`badge ${
                            u.role === 'ADMIN'
                              ? 'badge-amber'
                              : u.role === 'LIBRARIAN'
                                ? 'badge-blue'
                                : 'badge-gray'
                          }`}
                        >
                          {ROLE_LABELS[u.role]}
                        </span>
                      </td>
                      <td className="tabular">{u.phone || '—'}</td>
                      <td>
                        <span className={`badge ${u.status === 'ACTIVE' ? 'badge-green' : 'badge-red'}`}>
                          {u.status}
                        </span>
                      </td>
                      <td className="tabular">
                        <span style={{ color: cardExpired ? 'var(--color-destructive)' : 'inherit' }}>
                          {u.card_expires_at || '—'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          {u.role === 'READER' && (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => void handleRenewCard(u)}
                            >
                              <CalendarPlus size={13} aria-hidden="true" />
                              Gia hạn thẻ
                            </button>
                          )}
                          {currentUser.role === 'ADMIN' && (
                            <>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => openEditUser(u)}
                            >
                              <Edit3 size={13} aria-hidden="true" />
                              Sửa &amp; Phân quyền
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => {
                                setError('');
                                setMessage('');
                                setResetTarget(u);
                                setNewPassword('');
                                setConfirmNewPassword('');
                              }}
                            >
                              <KeyRound size={13} aria-hidden="true" />
                              Đặt lại MK
                            </button>
                            {u.id !== currentUser.id && (
                              <button
                                type="button"
                                className={`btn btn-sm ${u.status === 'ACTIVE' ? 'btn-danger' : 'btn-outline'}`}
                                onClick={() => void toggleStatus(u)}
                              >
                                {u.status === 'ACTIVE' ? (
                                  <Lock size={13} aria-hidden="true" />
                                ) : (
                                  <Unlock size={13} aria-hidden="true" />
                                )}
                                {u.status === 'ACTIVE' ? 'Khóa' : 'Mở khóa'}
                              </button>
                            )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                  })}
                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', color: 'var(--color-muted-foreground)', padding: 28 }}>
                        Không tìm thấy tài khoản nào khớp bộ lọc.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {filteredUsers.length > 0 && (
              <div
                className="toolbar"
                style={{
                  marginTop: 14,
                  marginBottom: 0,
                  paddingTop: 12,
                  borderTop: '1px solid var(--color-border)',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ fontSize: '0.84rem', color: 'var(--color-muted-foreground)' }}>
                  Hiển thị <strong className="tabular">{startIdx + 1}</strong>–
                  <strong className="tabular">{startIdx + paginatedUsers.length}</strong> /{' '}
                  <strong className="tabular">{filteredUsers.length}</strong> tài khoản
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <select
                    className="select"
                    aria-label="Số dòng mỗi trang"
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                  >
                    <option value={25}>25 / trang</option>
                    <option value={50}>50 / trang</option>
                    <option value={100}>100 / trang</option>
                    <option value={500}>Tất cả (tối đa 500)</option>
                  </select>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Trước
                  </button>
                  <span className="tabular" style={{ fontSize: '0.84rem', minWidth: 90, textAlign: 'center' }}>
                    Trang {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Sau
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="card">
          <div style={{ marginBottom: 14 }}>
            <h2 style={{ margin: '0 0 4px', fontSize: '1.08rem' }}>
              Ma trận Phân quyền RBAC Hệ thống (3 Vai trò · {rbacData?.catalog.length ?? 0} Quyền chi tiết)
            </h2>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--color-muted-foreground)' }}>
              Xác thực hai lớp tại Express Middleware (<code>requirePermission</code>) và Domain Service; token JWT kiểm tra trực tiếp trạng thái hoạt động từ CSDL.
            </p>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nhóm nghiệp vụ</th>
                  <th>Quyền hạn &amp; Mã quyền</th>
                  <th style={{ textAlign: 'center' }}>Bạn đọc (READER)</th>
                  <th style={{ textAlign: 'center' }}>Thủ thư · Quản lý (LIBRARIAN)</th>
                  <th style={{ textAlign: 'center' }}>Quản trị viên (ADMIN)</th>
                </tr>
              </thead>
              <tbody>
                {(rbacData?.catalog ?? []).map((item) => {
                  const hasReader = rbacData?.matrix.READER.includes(item.code) ?? false;
                  const hasLib = rbacData?.matrix.LIBRARIAN.includes(item.code) ?? false;
                  const hasAdmin = rbacData?.matrix.ADMIN.includes(item.code) ?? false;
                  return (
                    <tr key={item.code}>
                      <td>
                        <span className="badge badge-gray">{item.group}</span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{item.label}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--color-muted-foreground)' }}>
                          <code className="mono">{item.code}</code> · {item.description}
                        </div>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        {hasReader ? (
                          <span className="badge badge-green">
                            <Check size={12} aria-hidden="true" /> Có
                          </span>
                        ) : (
                          <Minus size={14} color="var(--color-muted-foreground)" aria-hidden="true" />
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        {hasLib ? (
                          <span className="badge badge-blue">
                            <Check size={12} aria-hidden="true" /> Có
                          </span>
                        ) : (
                          <Minus size={14} color="var(--color-muted-foreground)" aria-hidden="true" />
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        {hasAdmin ? (
                          <span className="badge badge-amber">
                            <Check size={12} aria-hidden="true" /> Có
                          </span>
                        ) : (
                          <Minus size={14} color="var(--color-muted-foreground)" aria-hidden="true" />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showModal && currentUser.role === 'ADMIN' && (
        <Modal
          title="Cấp tài khoản thư viện mới"
          onClose={() => {
            setShowModal(false);
            setForm((prev) => ({ ...prev, password: '' }));
          }}
          footer={
            <button className="btn btn-primary" form="create-user-form" type="submit">
              Tạo tài khoản
            </button>
          }
        >
          <form id="create-user-form" method="post" onSubmit={handleCreate} className="form-grid">
            <div className="form-row-2">
              <div className="field">
                <label htmlFor="u-code">Mã thẻ / Mã SV</label>
                <input
                  id="u-code"
                  className="input"
                  required
                  value={form.member_code}
                  onChange={(e) => setForm({ ...form, member_code: e.target.value })}
                  placeholder="A45120"
                />
              </div>
              <div className="field">
                <label htmlFor="u-username">Tên đăng nhập (tùy chọn)</label>
                <input
                  id="u-username"
                  className="input"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  placeholder="Tự động theo email nếu trống"
                />
              </div>
            </div>
            <div className="form-row-2">
              <div className="field">
                <label htmlFor="u-name">Họ và tên</label>
                <input
                  id="u-name"
                  className="input"
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="u-role">Vai trò</label>
                <select
                  id="u-role"
                  className="select"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
                >
                  <option value="READER">READER (Bạn đọc)</option>
                  <option value="LIBRARIAN">LIBRARIAN (Thủ thư · Quản lý)</option>
                  <option value="ADMIN">ADMIN (Quản trị viên)</option>
                </select>
              </div>
            </div>
            <div className="form-row-2">
              <div className="field">
                <label htmlFor="u-email">Email</label>
                <input
                  id="u-email"
                  className="input"
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="u-phone">Số điện thoại</label>
                <input
                  id="u-phone"
                  className="input"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="u-pass">Mật khẩu khởi tạo</label>
              <input
                id="u-pass"
                className="input"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="••••••"
              />
            </div>
          </form>
        </Modal>
      )}
      {editingUser && currentUser.role === 'ADMIN' && (
        <Modal
          title={`Sửa hồ sơ & Phân quyền: ${editingUser.member_code}`}
          onClose={() => setEditingUser(null)}
          footer={
            <button className="btn btn-primary" form="edit-user-form" type="submit">
              Lưu thay đổi
            </button>
          }
        >
          <form id="edit-user-form" onSubmit={handleUpdateUser} className="form-grid">
            <div className="field">
              <label htmlFor="eu-name">Họ và tên</label>
              <input
                id="eu-name"
                className="input"
                required
                value={editForm.full_name}
                onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
              />
            </div>
            <div className="form-row-2">
              <div className="field">
                <label htmlFor="eu-phone">Số điện thoại</label>
                <input
                  id="eu-phone"
                  className="input"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="eu-role">Vai trò phân quyền</label>
                <select
                  id="eu-role"
                  className="select"
                  value={editForm.role}
                  disabled={editingUser.id === currentUser.id}
                  onChange={(e) => setEditForm({ ...editForm, role: e.target.value as UserRole })}
                >
                  <option value="READER">READER (Bạn đọc)</option>
                  <option value="LIBRARIAN">LIBRARIAN (Thủ thư · Quản lý)</option>
                  <option value="ADMIN">ADMIN (Quản trị viên)</option>
                </select>
              </div>
            </div>
            {editingUser.id === currentUser.id && (
              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--color-muted-foreground)' }}>
                Không thể tự hạ vai trò Quản trị viên của chính tài khoản đang đăng nhập.
              </p>
            )}
          </form>
        </Modal>
      )}

      {resetTarget && currentUser.role === 'ADMIN' && (
        <Modal
          title={`Đặt lại mật khẩu: ${resetTarget.member_code}`}
          onClose={() => {
            setResetTarget(null);
            setNewPassword('');
            setConfirmNewPassword('');
          }}
          footer={
            <button className="btn btn-primary" form="reset-password-form" type="submit">
              Xác nhận đặt lại
            </button>
          }
        >
          <form id="reset-password-form" method="post" onSubmit={handleResetPassword} className="form-grid">
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--color-muted-foreground)' }}>
              Cấp mật khẩu mới cho <strong>{resetTarget.full_name}</strong> ({resetTarget.email}).
            </p>
            <div className="field">
              <label htmlFor="rp-pass">Mật khẩu mới (tối thiểu 6 ký tự)</label>
              <input
                id="rp-pass"
                className="input"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••"
              />
            </div>
            <div className="field">
              <label htmlFor="rp-confirm">Nhập lại mật khẩu mới</label>
              <input
                id="rp-confirm"
                className="input"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder="••••••"
              />
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
