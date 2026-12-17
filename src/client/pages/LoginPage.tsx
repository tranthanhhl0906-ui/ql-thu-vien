import { FormEvent, useState } from 'react';
import {
  AlertCircle,
  BookMarked,
  CalendarClock,
  Lock,
  LogIn,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { apiRequest } from '../api';
import { User } from '../types';

interface LoginPageProps {
  onLoggedIn: (user: User, token: string) => void;
}

const STAFF_ACCOUNTS = [
  {
    label: 'Thủ thư (TT001)',
    name: 'Trần Thị Lan Anh',
    email: 'thuthu@thanglong.edu.vn',
    pass: 'ThuThu@123',
  },
  {
    label: 'Quản trị viên (AD001)',
    name: 'Nguyễn Minh Quân',
    email: 'admin@thanglong.edu.vn',
    pass: 'Admin@123',
  },
];

const READER_ACCOUNTS = [
  {
    label: 'Bạn đọc 1 (sv01)',
    name: 'Lê Văn Hùng · Quá hạn / Gia hạn',
    email: 'sv01@thanglong.edu.vn',
    pass: 'SinhVien@123',
    locked: false,
  },
  {
    label: 'Bạn đọc 2 (sv02)',
    name: 'Phạm Thu Thảo · Đang đặt trước',
    email: 'sv02@thanglong.edu.vn',
    pass: 'SinhVien@123',
    locked: false,
  },
  {
    label: 'Bạn đọc 8 (sv08)',
    name: 'Bùi Gia Huy · Nợ phạt 45.000đ',
    email: 'sv08@thanglong.edu.vn',
    pass: 'SinhVien@123',
    locked: false,
  },
  {
    label: 'Bạn đọc 15 (sv15)',
    name: 'Tạ Đức Anh · Tài khoản LOCKED',
    email: 'sv15@thanglong.edu.vn',
    pass: 'SinhVien@123',
    locked: true,
  },
];

export function LoginPage({ onLoggedIn }: LoginPageProps) {
  const [email, setEmail] = useState('thuthu@thanglong.edu.vn');
  const [password, setPassword] = useState('ThuThu@123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function doLogin(targetEmail: string, targetPass: string) {
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: targetEmail, password: targetPass }),
      });
      onLoggedIn(res.user, res.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại');
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void doLogin(email, password);
  }

  return (
    <div className="login-shell">
      <section className="login-hero">
        <div className="login-hero-inner">
          <span className="login-badge">
            <BookMarked size={15} aria-hidden="true" />
            ĐẠI HỌC THĂNG LONG · CSE1531
          </span>
          <h1>Hệ thống Quản lý Thư viện Web (QLThuVien)</h1>
          <p className="login-lead">
            Nền tảng quản trị thư viện học thuật thiết kế theo chuẩn <strong>Swiss Modernism</strong>,
            kiến trúc 4 tầng Parnas, CSDL SQLite chuẩn hóa 3NF, giao dịch nguyên tử và kiểm thử tự động CI.
          </p>

          <div className="login-metrics">
            <div className="login-metric-card">
              <div className="login-metric-icon">
                <Users size={18} aria-hidden="true" />
              </div>
              <div>
                <strong>20 Tài khoản mẫu</strong>
                <span>2 Quản trị viên · 3 Thủ thư · 15 Bạn đọc</span>
              </div>
            </div>

            <div className="login-metric-card">
              <div className="login-metric-icon">
                <Sparkles size={18} aria-hidden="true" />
              </div>
              <div>
                <strong>12 Đầu sách · 36 Bản sao</strong>
                <span>Quản lý mã vạch TLU-BK-NNN &amp; phiếu PM-YYYY-NNNN</span>
              </div>
            </div>

            <div className="login-metric-card">
              <div className="login-metric-icon">
                <CalendarClock size={18} aria-hidden="true" />
              </div>
              <div>
                <strong>Hàng đợi &amp; Hết hạn</strong>
                <span>PENDING 30 ngày · READY giữ chỗ 3 ngày tự chuyển lượt</span>
              </div>
            </div>

            <div className="login-metric-card">
              <div className="login-metric-icon">
                <ShieldCheck size={18} aria-hidden="true" />
              </div>
              <div>
                <strong>Phí phạt minh bạch</strong>
                <span>Lũy tiến 5k/10k/15k · Tịnh tiến ngày lễ VN &amp; Chủ nhật</span>
              </div>
            </div>
          </div>
        </div>

        <div className="login-footer-note">
          <span>Phiên bản v1.1.0 · Node.js + SQLite 3NF + React 18</span>
          <span>60/60 Tests PASS · Design System: ui-ux-pro-max</span>
        </div>
      </section>

      <section className="login-form-panel">
        <div className="login-card">
          <h2>Đăng nhập hệ thống</h2>
          <p className="login-sub">
            Nhập tài khoản thư viện hoặc chọn nhanh hồ sơ bên dưới để trình diễn Demo
          </p>

          {error && (
            <div className="alert alert-error" role="alert">
              <span className="alert-left">
                <AlertCircle size={16} aria-hidden="true" />
                <span>{error}</span>
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="form-grid">
            <div className="field">
              <label htmlFor="login-email">Email</label>
              <input
                id="login-email"
                className="input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@thanglong.edu.vn"
              />
            </div>

            <div className="field">
              <label htmlFor="login-password">Mật khẩu</label>
              <input
                id="login-password"
                className="input"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button className="btn btn-primary" type="submit" disabled={loading}>
              <LogIn size={16} aria-hidden="true" />
              {loading ? 'Đang xác thực...' : 'Đăng nhập'}
            </button>
          </form>

          <div style={{ marginTop: 22, paddingTop: 16, borderTop: '1px solid var(--color-border-subtle)' }}>
            <div className="quick-section-label">Nhân sự thư viện (1-click)</div>
            <div className="quick-login-grid">
              {STAFF_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  className="quick-btn"
                  disabled={loading}
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword(acc.pass);
                    void doLogin(acc.email, acc.pass);
                  }}
                >
                  <div className="quick-btn-head">{acc.label}</div>
                  <span>{acc.name}</span>
                </button>
              ))}
            </div>

            <div className="quick-section-label">Bạn đọc tiêu biểu (1-click)</div>
            <div className="quick-login-grid">
              {READER_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  className={`quick-btn ${acc.locked ? 'locked-hint' : ''}`}
                  disabled={loading}
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword(acc.pass);
                    void doLogin(acc.email, acc.pass);
                  }}
                >
                  <div className="quick-btn-head">
                    <span>{acc.label}</span>
                    {acc.locked && <Lock size={12} color="var(--color-destructive)" aria-hidden="true" />}
                  </div>
                  <span>{acc.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
