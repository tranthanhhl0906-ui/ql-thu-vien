import { FormEvent, useState } from 'react';
import {
  AlertCircle,
  BookMarked,
  CalendarClock,
  CheckCircle2,
  LogIn,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import { apiRequest } from '../api';
import { User } from '../types';

interface LoginPageProps {
  onLoggedIn: (user: User, token: string, remember: boolean) => void;
  initialMode?: 'login' | 'register';
  onBrowseAsGuest?: () => void;
}

export function LoginPage({ onLoggedIn, initialMode = 'login', onBrowseAsGuest }: LoginPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);

  // Login state — tuyệt đối không hardcode tài khoản hay mật khẩu mặc định
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);

  // Register state — ô mật khẩu luôn trống ban đầu và xóa ngay nếu lỗi
  const [fullName, setFullName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');

  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function switchMode(nextMode: 'login' | 'register') {
    setMode(nextMode);
    setError('');
    setNotice('');
    setPassword('');
    setRegPassword('');
    setRegConfirmPassword('');
  }

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');

    const cleanIdentifier = identifier.trim();
    if (!cleanIdentifier || !password) {
      setError('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.');
      setPassword('');
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: cleanIdentifier, password }),
      });
      setPassword('');
      onLoggedIn(res.user, res.token, rememberMe);
    } catch (err) {
      // Tuyệt đối không giữ lại mật khẩu sau khi gửi lỗi
      setPassword('');
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegisterSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');

    const cleanName = fullName.trim();
    const cleanUser = regUsername.trim().toLowerCase();
    const cleanEmail = regEmail.trim().toLowerCase();

    if (cleanName.length < 2 || cleanUser.length < 3 || !cleanEmail) {
      setError('Vui lòng nhập đầy đủ họ tên, tên đăng nhập (≥ 3 ký tự) và email hợp lệ.');
      setRegPassword('');
      setRegConfirmPassword('');
      return;
    }
    if (regPassword.length < 6) {
      setError('Mật khẩu phải có ít nhất 6 ký tự.');
      setRegPassword('');
      setRegConfirmPassword('');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setError('Hai ô mật khẩu nhập lại không khớp nhau.');
      setRegPassword('');
      setRegConfirmPassword('');
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest<{ message: string; username: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          full_name: cleanName,
          username: cleanUser,
          email: cleanEmail,
          phone: regPhone.trim(),
          password: regPassword,
          confirm_password: regConfirmPassword,
        }),
      });
      setFullName('');
      setRegUsername('');
      setRegEmail('');
      setRegPhone('');
      setRegPassword('');
      setRegConfirmPassword('');
      setIdentifier(res.username);
      setPassword('');
      setMode('login');
      setNotice('Đăng ký tài khoản bạn đọc thành công! Vui lòng nhập mật khẩu để đăng nhập.');
    } catch (err) {
      // Nếu trùng username/email: giữ lại thông tin nhận diện cho tiện, xóa sạch 2 ô mật khẩu
      setRegPassword('');
      setRegConfirmPassword('');
      setError(err instanceof Error ? err.message : 'Đăng ký thất bại');
    } finally {
      setLoading(false);
    }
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
            kiến trúc 4 tầng Parnas, CSDL SQLite chuẩn hóa 3NF, bảo mật bcrypt + JWT và kiểm thử tự động.
          </p>

          <div className="login-metrics">
            <div className="login-metric-card">
              <div className="login-metric-icon">
                <Users size={18} aria-hidden="true" />
              </div>
              <div>
                <strong>Phân quyền 3 vai trò</strong>
                <span>Bạn đọc · Thủ thư Quản lý · Quản trị viên (27 quyền RBAC)</span>
              </div>
            </div>

            <div className="login-metric-card">
              <div className="login-metric-icon">
                <Sparkles size={18} aria-hidden="true" />
              </div>
              <div>
                <strong>30 Đầu sách · 90 Bản sao</strong>
                <span>Quản lý mã vạch TLU-BK-NNN &amp; phiếu mượn PM-YYYY-NNNN</span>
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
                <strong>Bảo mật xác thực</strong>
                <span>Mật khẩu băm 1 chiều bcrypt, JWT &amp; Prepared Statement SQL</span>
              </div>
            </div>
          </div>
        </div>

        <div className="login-footer-note">
          <span>QLThuVien · Node.js + SQLite 3NF + React 18</span>
          <span>Không lưu mật khẩu gốc · Truy vấn an toàn</span>
        </div>
      </section>

      <section className="login-form-panel">
        <div className="login-card">
          <div className="seg-tabs" role="tablist" aria-label="Chế độ xác thực" style={{ marginBottom: 18 }}>
            <button
              type="button"
              className={`seg-tab ${mode === 'login' ? 'active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => switchMode('login')}
            >
              <LogIn size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} aria-hidden="true" />
              Đăng nhập
            </button>
            <button
              type="button"
              className={`seg-tab ${mode === 'register' ? 'active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => switchMode('register')}
            >
              <UserPlus size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} aria-hidden="true" />
              Đăng ký bạn đọc
            </button>
          </div>

          <h2>{mode === 'login' ? 'Đăng nhập hệ thống' : 'Đăng ký thẻ bạn đọc mới'}</h2>
          <p className="login-sub">
            {mode === 'login'
              ? 'Nhập tên đăng nhập, email hoặc mã thẻ thư viện để tiếp tục'
              : 'Tài khoản mới tự động được gán quyền Bạn đọc (READER) và mã thẻ tuần tự'}
          </p>

          {notice && (
            <div className="alert alert-success" role="status">
              <span className="alert-left">
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>{notice}</span>
              </span>
            </div>
          )}

          {error && (
            <div className="alert alert-error" role="alert">
              <span className="alert-left">
                <AlertCircle size={16} aria-hidden="true" />
                <span>{error}</span>
              </span>
            </div>
          )}

          {mode === 'login' ? (
            <form method="post" onSubmit={handleLoginSubmit} className="form-grid" autoComplete="on">
              <div className="field">
                <label htmlFor="login-identifier">Tên đăng nhập / Email / Mã thẻ</label>
                <input
                  id="login-identifier"
                  name="username"
                  className="input"
                  type="text"
                  required
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Nhập tên đăng nhập hoặc email"
                />
              </div>

              <div className="field">
                <label htmlFor="login-password">Mật khẩu</label>
                <input
                  id="login-password"
                  name="password"
                  className="input"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu"
                />
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: '0.84rem',
                  color: 'var(--color-muted-foreground)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span>Ghi nhớ đăng nhập trên trình duyệt này</span>
              </label>

              <button className="btn btn-primary" type="submit" disabled={loading}>
                <LogIn size={16} aria-hidden="true" />
                {loading ? 'Đang xác thực...' : 'Đăng nhập'}
              </button>
            </form>
          ) : (
            <form method="post" onSubmit={handleRegisterSubmit} className="form-grid" autoComplete="on">
              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="reg-fullname">Họ và tên</label>
                  <input
                    id="reg-fullname"
                    name="full_name"
                    className="input"
                    type="text"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nguyễn Văn An"
                  />
                </div>

                <div className="field">
                  <label htmlFor="reg-username">Tên đăng nhập</label>
                  <input
                    id="reg-username"
                    name="username"
                    className="input"
                    type="text"
                    required
                    minLength={3}
                    maxLength={50}
                    autoComplete="username"
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value)}
                    placeholder="nguyenvana"
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="reg-email">Email</label>
                  <input
                    id="reg-email"
                    name="email"
                    className="input"
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="email@thanglong.edu.vn"
                  />
                </div>

                <div className="field">
                  <label htmlFor="reg-phone">Số điện thoại (tùy chọn)</label>
                  <input
                    id="reg-phone"
                    name="phone"
                    className="input"
                    type="tel"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="0912345678"
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="reg-password">Mật khẩu (≥ 6 ký tự)</label>
                  <input
                    id="reg-password"
                    name="password"
                    className="input"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="••••••"
                  />
                </div>

                <div className="field">
                  <label htmlFor="reg-confirm-password">Nhập lại mật khẩu</label>
                  <input
                    id="reg-confirm-password"
                    name="confirm_password"
                    className="input"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                    placeholder="••••••"
                  />
                </div>
              </div>

              <button className="btn btn-primary" type="submit" disabled={loading}>
                <UserPlus size={16} aria-hidden="true" />
                {loading ? 'Đang tạo tài khoản...' : 'Đăng ký tài khoản'}
              </button>
            </form>
          )}

          {onBrowseAsGuest && (
            <div
              style={{
                marginTop: 14,
                paddingTop: 14,
                borderTop: '1px solid var(--color-border-subtle)',
                textAlign: 'center',
              }}
            >
              <button
                type="button"
                className="btn btn-outline"
                style={{ width: '100%' }}
                onClick={onBrowseAsGuest}
              >
                <BookMarked size={15} aria-hidden="true" />
                Khách xem Trang chủ &amp; Tra cứu kho sách (Không cần đăng nhập)
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
