import { FormEvent, useState } from 'react';
import {
  AlertCircle,
  BookMarked,
  CheckCircle2,
  LogIn,
  UserPlus,
} from 'lucide-react';
import { apiRequest } from '../api';
import { User } from '../types';

interface LoginPageProps {
  onLoggedIn: (user: User, token: string, remember: boolean) => void;
  initialMode?: 'login' | 'register';
  onBrowseAsGuest?: () => void;
  /** Thông báo hiển thị sẵn (ví dụ: phiên đăng nhập đã hết hạn). */
  sessionNotice?: string;
}

export function LoginPage({ onLoggedIn, initialMode = 'login', onBrowseAsGuest, sessionNotice }: LoginPageProps) {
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
  const [error, setError] = useState(sessionNotice ?? '');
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
            TRUNG TÂM THÔNG TIN – THƯ VIỆN
          </span>
          <h1>Thư viện Đại học Thăng Long</h1>
          <div className="login-divider" aria-hidden="true" />
          <p className="login-subtitle">
            Không gian lưu giữ tri thức học thuật — Tra cứu danh mục sách, mượn trả và đặt giữ tài liệu trực tuyến.
          </p>
        </div>

        <div className="login-hero-art" aria-hidden="true">
          <svg viewBox="0 0 440 240" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="archGlow" x1="220" y1="10" x2="220" y2="210" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#D4A853" stopOpacity="0.24" />
                <stop offset="65%" stopColor="#D4A853" stopOpacity="0.06" />
                <stop offset="100%" stopColor="#0F1724" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="lampCone" x1="220" y1="48" x2="220" y2="200" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#FDE68A" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Vòm cửa sổ phòng đọc cổ điển */}
            <path
              d="M90 218V118C90 50.62 148.2 4 220 4C291.8 4 350 50.62 350 118V218"
              fill="url(#archGlow)"
              stroke="#D4A853"
              strokeOpacity="0.28"
              strokeWidth="1.5"
            />
            <path
              d="M112 218V122C112 65.67 160.35 22 220 22C279.65 22 328 65.67 328 122V218"
              stroke="#FFFFFF"
              strokeOpacity="0.12"
              strokeWidth="1"
            />
            <line x1="220" y1="22" x2="220" y2="124" stroke="#FFFFFF" strokeOpacity="0.1" strokeWidth="1" />
            <line x1="112" y1="118" x2="328" y2="118" stroke="#FFFFFF" strokeOpacity="0.1" strokeWidth="1" />

            {/* Ánh đèn đọc sách ấm */}
            <path d="M220 46L156 206H284L220 46Z" fill="url(#lampCone)" />
            <line x1="220" y1="22" x2="220" y2="44" stroke="#D4A853" strokeOpacity="0.55" strokeWidth="1.4" />
            <path d="M204 46C204 39.37 211.16 34 220 34C228.84 34 236 39.37 236 46H204Z" fill="#D4A853" fillOpacity="0.72" />

            {/* Hàng kệ sách tầng trên */}
            <rect x="64" y="138" width="312" height="5" rx="2.5" fill="#D4A853" fillOpacity="0.32" />
            <rect x="86" y="88" width="16" height="50" rx="2" fill="#2A4468" stroke="#93C5FD" strokeOpacity="0.22" />
            <rect x="104" y="96" width="13" height="42" rx="2" fill="#1F3554" stroke="#FFFFFF" strokeOpacity="0.16" />
            <rect x="119" y="84" width="18" height="54" rx="2" fill="#8C6239" fillOpacity="0.68" stroke="#FDE68A" strokeOpacity="0.25" />
            <rect x="139" y="94" width="14" height="44" rx="2" fill="#233D5E" stroke="#FFFFFF" strokeOpacity="0.16" />
            <rect x="155" y="100" width="12" height="38" rx="2" fill="#324F74" stroke="#FFFFFF" strokeOpacity="0.18" />

            <rect x="272" y="94" width="14" height="44" rx="2" fill="#233D5E" stroke="#FFFFFF" strokeOpacity="0.16" />
            <rect x="288" y="86" width="18" height="52" rx="2" fill="#8C6239" fillOpacity="0.62" stroke="#FDE68A" strokeOpacity="0.25" />
            <rect x="308" y="98" width="13" height="40" rx="2" fill="#1C314E" stroke="#FFFFFF" strokeOpacity="0.16" />
            <rect x="323" y="88" width="16" height="50" rx="2" fill="#2A4468" stroke="#93C5FD" strokeOpacity="0.22" />
            <rect x="342" y="104" width="14" height="34" rx="2" transform="rotate(-12 342 104)" fill="#A17238" fillOpacity="0.65" />

            {/* Cuốn sách mở ở trung tâm bàn đọc */}
            <path
              d="M168 192C184 185 204 185 220 193C236 185 256 185 272 192V214C256 208 236 208 220 215C204 208 184 208 168 214V192Z"
              fill="#F8F5EE"
              fillOpacity="0.88"
              stroke="#D4A853"
              strokeOpacity="0.55"
              strokeWidth="1.2"
            />
            <line x1="220" y1="193" x2="220" y2="215" stroke="#94A3B8" strokeWidth="1" />
            <line x1="178" y1="199" x2="210" y2="199" stroke="#64748B" strokeOpacity="0.45" strokeWidth="1.2" />
            <line x1="178" y1="205" x2="206" y2="205" stroke="#64748B" strokeOpacity="0.35" strokeWidth="1.2" />
            <line x1="230" y1="199" x2="262" y2="199" stroke="#64748B" strokeOpacity="0.45" strokeWidth="1.2" />
            <line x1="234" y1="205" x2="262" y2="205" stroke="#64748B" strokeOpacity="0.35" strokeWidth="1.2" />

            {/* Mặt bàn thư viện */}
            <rect x="44" y="216" width="352" height="6" rx="3" fill="#D4A853" fillOpacity="0.45" />
          </svg>
        </div>

        <div className="login-footer-note">
          <span>Đại học Thăng Long · Cổng thông tin Thư viện</span>
          <span>Giờ mở cửa: Thứ Hai – Thứ Bảy · 07:30 – 21:00</span>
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
