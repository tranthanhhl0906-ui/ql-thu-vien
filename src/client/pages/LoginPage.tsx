import { FormEvent, useState } from 'react';
import { BookMarked, LogIn } from 'lucide-react';
import { apiRequest } from '../api';
import { User } from '../types';

interface LoginPageProps {
  onLoggedIn: (user: User, token: string) => void;
}

const DEMO_ACCOUNTS = [
  { label: 'Thủ thư', name: 'Trần Thị Lan Anh', email: 'thuthu@thanglong.edu.vn', pass: 'ThuThu@123' },
  { label: 'Quản trị viên', name: 'Nguyễn Minh Quân', email: 'admin@thanglong.edu.vn', pass: 'Admin@123' },
  { label: 'Bạn đọc 1', name: 'Lê Văn Hùng (A45101)', email: 'sv01@thanglong.edu.vn', pass: 'SinhVien@123' },
  { label: 'Bạn đọc 2', name: 'Phạm Thu Thảo (A45102)', email: 'sv02@thanglong.edu.vn', pass: 'SinhVien@123' },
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
        <div>
          <span className="login-badge">
            <BookMarked size={15} />
            ĐẠI HỌC THĂNG LONG · CSE1531
          </span>
          <h1>Hệ thống Quản lý Thư viện Web (QLThuVien)</h1>
          <p>
            Sản phẩm Bài tập lớn Công nghệ phần mềm: Thiết kế theo kiến trúc 4 tầng (Che giấu thông
            tin Parnas), CSDL chuẩn hóa 3NF, phát triển theo TDD & kiểm thử tự động CI.
          </p>

          <div className="login-highlights">
            <div className="login-highlight-item">
              <strong>Lưu thông & Gia hạn</strong>
              <span>Mượn 14 ngày · Gia hạn +7 ngày (tối đa 2 lần)</span>
            </div>
            <div className="login-highlight-item">
              <strong>Phí phạt minh bạch</strong>
              <span>Lũy tiến 5k/10k/15k · Tịnh tiến ngày lễ & Chủ nhật</span>
            </div>
            <div className="login-highlight-item">
              <strong>Hàng đợi đặt trước</strong>
              <span>Tự động giữ chỗ 3 ngày khi có bản sao trả về</span>
            </div>
            <div className="login-highlight-item">
              <strong>Phân quyền 3 vai trò</strong>
              <span>Bạn đọc · Thủ thư · Quản trị viên</span>
            </div>
          </div>
        </div>

        <div style={{ fontSize: 12, color: '#94a3b8' }}>
          Phiên bản v1.0.0 · Node.js + SQLite 3NF + React + Vitest
        </div>
      </section>

      <section className="login-form-panel">
        <div className="login-card">
          <h2>Đăng nhập hệ thống</h2>
          <p className="login-sub">Sử dụng tài khoản thư viện hoặc chọn nhanh tài khoản mẫu để Demo</p>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit} className="form-grid">
            <div className="field">
              <label>Email</label>
              <input
                className="input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@thanglong.edu.vn"
              />
            </div>

            <div className="field">
              <label>Mật khẩu</label>
              <input
                className="input"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button className="btn btn-primary" type="submit" disabled={loading}>
              <LogIn size={16} />
              {loading ? 'Đang xác thực...' : 'Đăng nhập'}
            </button>
          </form>

          <div style={{ marginTop: 22, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--navy-900)' }}>
              Đăng nhập nhanh 1-click (Demo bảo vệ):
            </div>
            <div className="quick-login-grid">
              {DEMO_ACCOUNTS.map((acc) => (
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
                  <strong>{acc.label}</strong>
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
