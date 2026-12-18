import { useEffect, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  CreditCard,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Repeat,
  Users,
  X,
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
type NavGroup = 'overview' | 'circulation' | 'admin';

const ROLE_LABELS: Record<User['role'], string> = {
  ADMIN: 'Quản trị viên',
  LIBRARIAN: 'Thủ thư · Quản lý',
  READER: 'Bạn đọc',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
      <div style={{ padding: 48, textAlign: 'center', color: 'var(--color-muted-foreground)' }}>
        Đang khởi tạo hệ thống QLThuVien...
      </div>
    );
  }

  if (!user) {
    return (
      <LoginPage
        onLoggedIn={(loggedUser, token, remember) => {
          setToken(token, remember);
          setUser(loggedUser);
          setActiveTab(loggedUser.role === 'READER' ? 'books' : 'dashboard');
        }}
      />
    );
  }

  const isStaff = user.role === 'LIBRARIAN' || user.role === 'ADMIN';

  const navItems: Array<{
    key: TabKey;
    label: string;
    group: NavGroup;
    icon: JSX.Element;
    staffOnly?: boolean;
  }> = [
    {
      key: 'dashboard',
      label: 'Tổng quan',
      group: 'overview',
      icon: <LayoutDashboard size={17} aria-hidden="true" />,
      staffOnly: true,
    },
    {
      key: 'books',
      label: 'Kho sách & Tra cứu',
      group: 'circulation',
      icon: <BookOpen size={17} aria-hidden="true" />,
    },
    {
      key: 'loans',
      label: 'Mượn / Trả & Gia hạn',
      group: 'circulation',
      icon: <Repeat size={17} aria-hidden="true" />,
    },
    {
      key: 'reservations',
      label: 'Đặt trước sách',
      group: 'circulation',
      icon: <CalendarClock size={17} aria-hidden="true" />,
    },
    {
      key: 'fines',
      label: 'Phí phạt quá hạn',
      group: 'circulation',
      icon: <CreditCard size={17} aria-hidden="true" />,
    },
    {
      key: 'users',
      label: 'Bạn đọc & Nhân sự',
      group: 'admin',
      icon: <Users size={17} aria-hidden="true" />,
      staffOnly: true,
    },
  ];

  const pageMeta: Record<TabKey, { title: string; subtitle: string }> = {
    dashboard: {
      title: 'Bảng điều khiển Thư viện',
      subtitle: 'Giám sát lưu thông sách, phiếu quá hạn, phí phạt và nhật ký hoạt động',
    },
    books: {
      title: 'Danh mục Đầu sách & Tra cứu',
      subtitle: 'Tìm kiếm theo tên sách, tác giả, ISBN và kiểm tra bản sao vật lý trên kệ',
    },
    loans: {
      title: 'Quản lý Mượn – Trả & Gia hạn',
      subtitle: 'Cấp phiếu tuần tự PM-YYYY-NNNN (14 ngày), gia hạn (+7 ngày, tối đa 2 lần) và trả sách',
    },
    reservations: {
      title: 'Hàng đợi Đặt trước sách',
      subtitle: 'Phiếu PENDING hiệu lực 30 ngày · READY giữ chỗ 3 ngày và tự nhường người kế tiếp',
    },
    fines: {
      title: 'Quản lý Phí phạt quá hạn',
      subtitle: 'Lũy tiến 5k/10k/15k mỗi ngày (trần 200.000đ, miễn ngày lễ VN & Chủ nhật)',
    },
    users: {
      title: 'Quản lý Bạn đọc, Nhân sự & Phân quyền',
      subtitle: 'Quản lý tài khoản, phân quyền 3 vai trò (Admin / Quản lý / Bạn đọc) và ma trận RBAC',
    },
  };

  const visibleNav = navItems.filter((item) => !item.staffOnly || isStaff);
  const groupLabels: Record<NavGroup, string> = {
    overview: 'Tổng quan',
    circulation: 'Lưu thông & Tra cứu',
    admin: 'Quản trị hệ thống',
  };

  const groups: NavGroup[] = (['overview', 'circulation', 'admin'] as NavGroup[]).filter((g) =>
    visibleNav.some((item) => item.group === g)
  );

  function selectTab(key: TabKey) {
    setActiveTab(key);
    setMobileMenuOpen(false);
  }

  return (
    <div className="app-shell">
      <div
        className={`drawer-backdrop ${mobileMenuOpen ? 'open' : ''}`}
        onClick={() => setMobileMenuOpen(false)}
        aria-hidden="true"
      />

      <aside className={`sidebar ${mobileMenuOpen ? 'open' : ''}`} aria-label="Điều hướng chính">
        <div className="brand-box">
          <div className="brand-left">
            <div className="brand-icon">
              <Library size={20} aria-hidden="true" />
            </div>
            <div>
              <div className="brand-title">QLThuVien</div>
              <div className="brand-sub">CSE1531 · ĐH Thăng Long</div>
            </div>
          </div>
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Đóng menu"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <nav className="nav-list">
          {groups.map((grp) => (
            <div key={grp}>
              <div className="nav-group-label">{groupLabels[grp]}</div>
              {visibleNav
                .filter((i) => i.group === grp)
                .map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={`nav-item ${activeTab === item.key ? 'active' : ''}`}
                    onClick={() => selectTab(item.key)}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div>Phiên bản v1.1.0 · Swiss Modernism</div>
          <div>Kiến trúc 4 tầng · SQLite 3NF</div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở menu điều hướng"
            >
              <Menu size={18} aria-hidden="true" />
            </button>
            <div className="topbar-title">
              <h1>{pageMeta[activeTab].title}</h1>
              <p>{pageMeta[activeTab].subtitle}</p>
            </div>
          </div>

          <div className="user-pill">
            <span className={`avatar-circle avatar-${user.role}`} aria-hidden="true">
              {getInitials(user.full_name)}
            </span>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontWeight: 600, color: 'var(--color-foreground)', fontSize: '0.88rem' }}>
                {user.full_name}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-muted-foreground)' }}>
                <span className="mono">{user.member_code}</span> ·{' '}
                <span className="role-chip">{ROLE_LABELS[user.role]}</span>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setToken(null);
                setUser(null);
              }}
            >
              <LogOut size={15} aria-hidden="true" />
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
