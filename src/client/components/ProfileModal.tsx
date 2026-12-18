import { FormEvent, useState } from 'react';
import { KeyRound, Save, UserCheck } from 'lucide-react';
import { apiRequest, replaceToken } from '../api';
import { Modal } from './Modal';
import { User } from '../types';

interface ProfileModalProps {
  user: User;
  onClose: () => void;
  onUserUpdated: (updated: User) => void;
}

export function ProfileModal({ user, onClose, onUserUpdated }: ProfileModalProps) {
  const [fullName, setFullName] = useState(user.full_name);
  const [phone, setPhone] = useState(user.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    try {
      const res = await apiRequest<{ user: User }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ full_name: fullName.trim(), phone: phone.trim() }),
      });
      onUserUpdated(res.user);
      setMessage('Đã cập nhật hồ sơ cá nhân thành công.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi cập nhật hồ sơ');
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    if (newPassword.length < 6) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setError('Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setError('Hai ô mật khẩu mới không khớp nhau.');
      return;
    }
    setSaving(true);
    try {
      const res = await apiRequest<{ token?: string }>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
          confirm_password: confirmPassword,
        }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      // Máy chủ thu hồi mọi phiên cũ và cấp token mới cho phiên hiện tại
      if (res.token) replaceToken(res.token);
      setMessage('Đã đổi mật khẩu thành công. Các thiết bị khác đã bị đăng xuất.');
    } catch (err) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setError(err instanceof Error ? err.message : 'Lỗi đổi mật khẩu');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title="Hồ sơ cá nhân & Thẻ thư viện" onClose={onClose}>
      <div className="form-grid" style={{ gap: 16 }}>
        {message && (
          <div className="alert alert-success" role="status" style={{ margin: 0 }}>
            <span>{message}</span>
          </div>
        )}
        {error && (
          <div className="alert alert-error" role="alert" style={{ margin: 0 }}>
            <span>{error}</span>
          </div>
        )}

        <div
          style={{
            background: 'var(--color-background)',
            border: '1px solid var(--color-border-subtle)',
            borderRadius: 'var(--radius-md)',
            padding: 12,
            fontSize: '0.84rem',
            display: 'grid',
            gap: 4,
          }}
        >
          <div>
            <strong>Tài khoản:</strong> <code className="mono">@{user.username}</code> ·{' '}
            <strong>Mã thẻ:</strong> <code className="mono">{user.member_code}</code>
          </div>
          <div>
            <strong>Email:</strong> {user.email}
          </div>
          <div>
            <strong>Hiệu lực thẻ đến:</strong>{' '}
            <span className="tabular">{user.card_expires_at || '2027-12-31'}</span> ·{' '}
            <span className={`badge ${user.status === 'ACTIVE' ? 'badge-green' : 'badge-red'}`}>
              {user.status}
            </span>
          </div>
        </div>

        <form method="post" onSubmit={handleSaveProfile} className="form-grid">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: '0.9rem' }}>
            <UserCheck size={16} aria-hidden="true" />
            <span>Thông tin liên hệ</span>
          </div>
          <div className="form-row-2">
            <div className="field">
              <label htmlFor="pf-fullname">Họ và tên</label>
              <input
                id="pf-fullname"
                className="input"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="pf-phone">Số điện thoại</label>
              <input
                id="pf-phone"
                className="input"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
              <Save size={14} aria-hidden="true" />
              Lưu hồ sơ
            </button>
          </div>
        </form>

        <form
          method="post"
          onSubmit={handleChangePassword}
          className="form-grid"
          style={{ paddingTop: 12, borderTop: '1px solid var(--color-border-subtle)' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: '0.9rem' }}>
            <KeyRound size={16} aria-hidden="true" />
            <span>Đổi mật khẩu đăng nhập</span>
          </div>
          <div className="field">
            <label htmlFor="pf-cur-pass">Mật khẩu hiện tại</label>
            <input
              id="pf-cur-pass"
              className="input"
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••"
            />
          </div>
          <div className="form-row-2">
            <div className="field">
              <label htmlFor="pf-new-pass">Mật khẩu mới (≥ 6 ký tự)</label>
              <input
                id="pf-new-pass"
                className="input"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••"
              />
            </div>
            <div className="field">
              <label htmlFor="pf-confirm-pass">Nhập lại mật khẩu mới</label>
              <input
                id="pf-confirm-pass"
                className="input"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••"
              />
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-outline btn-sm" disabled={saving}>
              <KeyRound size={14} aria-hidden="true" />
              Đổi mật khẩu
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
