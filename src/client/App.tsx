import { useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarClock,
  CreditCard,
  LayoutDashboard,
  Library,
  LogIn,
  LogOut,
  Menu,
  Repeat,
  SlidersHorizontal,
  UserCog,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, getToken, SESSION_EXPIRED_EVENT, setToken } from './api';
import { ProfileModal } from './components/ProfileModal';
import { BooksPage } from './pages/BooksPage';
import { DashboardPage } from './pages/DashboardPage';
import { FinesPage } from './pages/FinesPage';
import { LoansPage } from './pages/LoansPage';
import { LoginPage } from './pages/LoginPage';
import { ReservationsPage } from './pages/ReservationsPage';
import { SettingsPage } from './pages/SettingsPage';
import { UsersPage } from './pages/UsersPage';
import { NotificationItem, NotificationsResponse, User } from './types';

type TabKey = 'dashboard' | 'books' | 'loans' | 'reservations' | 'fines' | 'users' | 'settings';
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
  const [guestMode, setGuestMode] = useState(true);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [booting, setBooting] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sessionNotice, setSessionNotice] = useState('');

  // Token hết hạn / bị thu hồi giữa phiên: đưa người dùng về màn hình đăng nhập
  useEffect(() => {
    function onSessionExpired(e: Event) {
      const detail = (e as CustomEvent<string>).detail;
      setUser(null);
      setGuestMode(false);
      setAuthMode('login');
      setShowProfileModal(false);
      setSessionNotice(detail || 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.');
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
  }, []);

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

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      return;
    }
    apiRequest<NotificationsResponse>('/api/notifications')
      .then((res) => setNotifications(res.notifications))
      .catch(() => {});
  }, [user, activeTab]);

  if (booting) {
    return (
      <div style={{ padding: 48, textAlign: 'center', color: 'var(--color-muted-foreground)' }}>
        Đang khởi tạo hệ thống QLThuVien...
      </div>
    );
  }

  if (!user) {
    if (guestMode) {
      return (
        <div style={{ minHeight: '100vh', background: 'var(--color-background)' }}>
          <header
            className="topbar"
            style={{
              position: 'sticky',
              top: 0,
              zIndex: 20,
              padding: '12px 24px',
              background: 'var(--color-surface)',
              borderBottom: '1px solid var(--color-border)',
            }}
          >
            <div className="topbar-left" style={{ gap: 12 }}>
              <div className="brand-icon">
                <Library size={20} aria-hidden="true" />
              </div>
              <div className="topbar-title">
                <h1>QLThuVien · Tra cứu Kho sách Công khai</h1>
                <p>Chế độ Khách (Chưa đăng nhập) — Tra cứu đầu sách, tồn kho thực tế và đăng ký thẻ độc giả</p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setAuthMode('register');
                  setGuestMode(false);
                }}
              >
                <UserPlus size={15} aria-hidden="true" />
                Đăng ký thẻ độc giả
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setAuthMode('login');
                  setGuestMode(false);
                }}
              >
                <LogIn size={15} aria-hidden="true" />
                Đăng nhập
              </button>
            </div>
          </header>
          <main className="page-content" style={{ maxWidth: 1280, margin: '0 auto', padding: '20px 24px' }}>
            <BooksPage
              user={null}
              onRequireAuth={(mode) => {
                setAuthMode(mode);
                setGuestMode(false);
              }}
            />
          </main>
        </div>
      );
    }

    return (
      <LoginPage
        initialMode={authMode}
        sessionNotice={sessionNotice}
        onBrowseAsGuest={() => setGuestMode(true)}
        onLoggedIn={(loggedUser, token, remember) => {
          setSessionNotice('');
          setToken(token, remember);
          setGuestMode(false);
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
    adminOnly?: boolean;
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
    {
      key: 'settings',
      label: 'Quy định & Sao lưu',
      group: 'admin',
      icon: <SlidersHorizontal size={17} aria-hidden="true" />,
      adminOnly: true,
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
      subtitle: 'Quản lý tài khoản, gia hạn thẻ bạn đọc, phân quyền 3 vai trò và ma trận RBAC',
    },
    settings: {
      title: 'Quy định Thư viện & Sao lưu Dữ liệu',
      subtitle: 'Thiết lập hạn mức mượn trả, đơn giá phạt quá hạn và xuất bản sao lưu hệ thống',
    },
  };

  const visibleNav = navItems.filter(
    (item) => (!item.staffOnly || isStaff) && (!item.adminOnly || user.role === 'ADMIN')
  );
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
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setShowNotifMenu((prev) => !prev)}
                aria-label="Thông báo hệ thống"
                style={{ position: 'relative' }}
              >
                <Bell size={15} aria-hidden="true" />
                {notifications.length > 0 && (
                  <span className="badge badge-red tabular" style={{ marginLeft: 4 }}>
                    {notifications.length}
                  </span>
                )}
              </button>
              {showNotifMenu && (
                <div
                  className="card"
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: 'calc(100% + 8px)',
                    width: 340,
                    maxWidth: '90vw',
                    zIndex: 50,
                    padding: 12,
                    boxShadow: '0 12px 28px rgba(15, 23, 42, 0.14)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 8,
                    }}
                  >
                    <strong style={{ fontSize: '0.86rem' }}>Thông báo ({notifications.length})</strong>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setShowNotifMenu(false)}
                    >
                      Đóng
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--color-muted-foreground)' }}>
                      Không có thông báo cần xử lý.
                    </p>
                  ) : (
                    <div style={{ display: 'grid', gap: 8, maxHeight: 320, overflowY: 'auto' }}>
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setActiveTab(n.targetTab);
                            setShowNotifMenu(false);
                          }}
                          style={{
                            textAlign: 'left',
                            padding: '8px 10px',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--color-border-subtle)',
                            background: 'var(--color-background)',
                            cursor: 'pointer',
                          }}
                        >
                          <div style={{ fontWeight: 600, fontSize: '0.82rem', marginBottom: 2 }}>
                            <span
                              className={`badge ${
                                n.severity === 'danger'
                                  ? 'badge-red'
                                  : n.severity === 'warning'
                                    ? 'badge-amber'
                                    : n.severity === 'success'
                                      ? 'badge-green'
                                      : 'badge-blue'
                              }`}
                              style={{ marginRight: 6 }}
                            >
                              {n.severity.toUpperCase()}
                            </span>
                            {n.title}
                          </div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--color-muted-foreground)' }}>
                            {n.message}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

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
              onClick={() => setShowProfileModal(true)}
            >
              <UserCog size={15} aria-hidden="true" />
              Hồ sơ
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setToken(null);
                setUser(null);
                setGuestMode(false);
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
          {activeTab === 'settings' && user.role === 'ADMIN' && <SettingsPage />}
        </main>
      </div>

      {showProfileModal && (
        <ProfileModal
          user={user}
          onClose={() => setShowProfileModal(false)}
          onUserUpdated={(updated) => setUser(updated)}
        />
      )}
    </div>
  );
}
