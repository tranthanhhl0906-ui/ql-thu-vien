import { useEffect, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  CreditCard,
  LayoutDashboard,
  Library,
  LogOut,
  Repeat,
  Users,
} from 'lucide-react';
import { apiRequest, getToken, setToken } from './api';
import { BooksPage } from './pages/BooksPage';
import { DashboardPage } from './pages/DashboardPage';
import { FinesPage } from './pages/FinesPage';
import { LoansPage } from './pages/LoansPage';
import { LoginPage } from './pages/LoginPage';
import { ReservationsPage } from './pages/ReservationsPage';
import { UsersPage } from './pages/UsersPage';
import { User } from './types';

type TabKey = 'dashboard' | 'books' | 'loans' | 'reservations' | 'fines' | 'users';

const ROLE_LABELS: Record<User['role'], string> = {
  ADMIN: 'Quản trị viên',
  LIBRARIAN: 'Thủ thư',
  READER: 'Bạn đọc',
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setBooting(false);
      return;
    }
    apiRequest<{ user: User }>('/api/auth/me')
      .then((res) => {
        setUser(res.user);
        setActiveTab(res.user.role === 'READER' ? 'books' : 'dashboard');
      })
      .catch(() => {
        setToken(null);
      })
      .finally(() => setBooting(false));
  }, []);

  if (booting) {
    return (
      <div style={{ padding: 48, textAlign: 'center', color: '#5b6472' }}>
        Đang tải hệ thống QLThuVien...
      </div>
    );
  }

  if (!user) {
    return (
      <LoginPage
        onLoggedIn={(loggedUser, token) => {
          setToken(token);
          setUser(loggedUser);
          setActiveTab(loggedUser.role === 'READER' ? 'books' : 'dashboard');
        }}
      />
    );
  }

  const isStaff = user.role === 'LIBRARIAN' || user.role === 'ADMIN';

  const navItems: Array<{ key: TabKey; label: string; icon: JSX.Element; staffOnly?: boolean }> = [
    { key: 'dashboard', label: 'Tổng quan', icon: <LayoutDashboard size={17} />, staffOnly: true },
    { key: 'books', label: 'Kho sách & Tra cứu', icon: <BookOpen size={17} /> },
    { key: 'loans', label: 'Mượn / Trả & Gia hạn', icon: <Repeat size={17} /> },
    { key: 'reservations', label: 'Đặt trước sách', icon: <CalendarClock size={17} /> },
    { key: 'fines', label: 'Phí phạt quá hạn', icon: <CreditCard size={17} /> },
    { key: 'users', label: 'Bạn đọc & Nhân sự', icon: <Users size={17} />, staffOnly: true },
  ];

  const pageMeta: Record<TabKey, { title: string; subtitle: string }> = {
    dashboard: {
      title: 'Bảng điều khiển Thư viện',
      subtitle: 'Theo dõi tình hình lưu thông sách, phiếu quá hạn và hoạt động hệ thống',
    },
    books: {
      title: 'Danh mục Đầu sách & Tra cứu',
      subtitle: 'Tìm kiếm theo tên sách, tác giả, ISBN và kiểm tra bản sao vật lý trên kệ',
    },
    loans: {
      title: 'Quản lý Mượn – Trả & Gia hạn',
      subtitle: 'Cấp phiếu mượn (14 ngày), gia hạn trực tuyến (+7 ngày, tối đa 2 lần) và tính phí phạt',
    },
    reservations: {
      title: 'Phiếu Đặt trước sách',
      subtitle: 'Theo dõi hàng đợi giữ chỗ khi sách tạm hết bản sao sẵn sàng',
    },
    fines: {
      title: 'Quản lý Phí phạt quá hạn',
      subtitle: 'Tính lũy tiến 5k/10k/15k mỗi ngày (trần 200.000đ, miễn ngày lễ & Chủ nhật)',
    },
    users: {
      title: 'Quản lý Bạn đọc & Nhân sự',
      subtitle: 'Tra cứu danh sách bạn đọc; Quản trị viên cấp thẻ mới và khóa/mở khóa tài khoản',
    },
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-box">
          <div className="brand-icon">
            <Library size={20} />
          </div>
          <div>
            <div className="brand-title">QLThuVien</div>
            <div className="brand-sub">CSE1531 · TLU Library</div>
          </div>
        </div>

        <nav className="nav-list">
          {navItems
            .filter((item) => !item.staffOnly || isStaff)
            .map((item) => (
              <button
                key={item.key}
                className={`nav-item ${activeTab === item.key ? 'active' : ''}`}
                onClick={() => setActiveTab(item.key)}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
        </nav>

        <div className="sidebar-footer">
          <div>Phiên bản v1.1.0</div>
          <div>Kiến trúc 4 tầng · SQLite 3NF</div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-title">
            <h1>{pageMeta[activeTab].title}</h1>
            <p>{pageMeta[activeTab].subtitle}</p>
          </div>
          <div className="user-pill">
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontWeight: 600, color: '#132238' }}>{user.full_name}</div>
              <div style={{ fontSize: 12, color: '#5b6472' }}>
                {user.member_code} · <span className="role-chip">{ROLE_LABELS[user.role]}</span>
              </div>
            </div>
            <button
              className="btn btn-outline btn-sm"
              onClick={() => {
                setToken(null);
                setUser(null);
              }}
            >
              <LogOut size={15} />
              Đăng xuất
            </button>
          </div>
        </header>

        <main className="page-content">
          {activeTab === 'dashboard' && isStaff && <DashboardPage />}
          {activeTab === 'books' && <BooksPage user={user} />}
          {activeTab === 'loans' && <LoansPage user={user} />}
          {activeTab === 'reservations' && <ReservationsPage user={user} />}
          {activeTab === 'fines' && <FinesPage user={user} />}
          {activeTab === 'users' && isStaff && <UsersPage currentUser={user} />}
        </main>
      </div>
    </div>
  );
}
