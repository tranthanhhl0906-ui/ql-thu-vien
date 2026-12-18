import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { DatabaseBackup, Download, Save, SlidersHorizontal, Upload } from 'lucide-react';
import { apiRequest, downloadWithAuth, SESSION_EXPIRED_EVENT, setToken } from '../api';
import { SystemPolicySettings } from '../types';

export function SettingsPage() {
  const [settings, setSettings] = useState<SystemPolicySettings | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement>(null);

  async function loadSettings() {
    const res = await apiRequest<{ settings: SystemPolicySettings }>('/api/settings');
    setSettings(res.settings);
  }

  useEffect(() => {
    void loadSettings().catch((err) =>
      setError(err instanceof Error ? err.message : 'Không tải được cấu hình hệ thống')
    );
  }, []);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setError('');
    setMessage('');
    setSaving(true);
    try {
      const res = await apiRequest<{ settings: SystemPolicySettings }>('/api/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      setSettings(res.settings);
      setMessage('Đã lưu quy định lưu thông & mức phạt mới (áp dụng ngay cho các giao dịch kế tiếp).');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi lưu cấu hình');
    } finally {
      setSaving(false);
    }
  }

  async function handleBackup() {
    setError('');
    setMessage('');
    try {
      const dateStr = new Date().toISOString().slice(0, 10);
      await downloadWithAuth('/api/settings/backup', `qlthuvien-backup-${dateStr}.json`);
      setMessage('Đã xuất bản sao lưu toàn bộ dữ liệu hệ thống (.JSON) an toàn.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi sao lưu dữ liệu');
    }
  }

  async function handleRestoreFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setMessage('');
    let payload: unknown;
    try {
      payload = JSON.parse(await file.text());
    } catch {
      setError('File đã chọn không phải JSON hợp lệ.');
      return;
    }
    const confirmed = window.confirm(
      `Khôi phục dữ liệu từ "${file.name}"?\n\nToàn bộ dữ liệu hiện tại (sách, bạn đọc, phiếu mượn, đặt trước, phí phạt, nhật ký, quy định) sẽ bị THAY THẾ và mọi người dùng phải đăng nhập lại. Thao tác này không thể hoàn tác.`
    );
    if (!confirmed) return;

    setRestoring(true);
    try {
      const res = await apiRequest<{ message: string; usersNeedingPasswordReset: string[] }>(
        '/api/settings/restore',
        { method: 'POST', body: JSON.stringify(payload) }
      );
      const resetNote =
        res.usersNeedingPasswordReset.length > 0
          ? ` Có ${res.usersNeedingPasswordReset.length} tài khoản cần Quản trị viên đặt lại mật khẩu: ${res.usersNeedingPasswordReset.slice(0, 10).join(', ')}${res.usersNeedingPasswordReset.length > 10 ? '…' : ''}.`
          : '';
      // Máy chủ đã thu hồi mọi phiên đăng nhập: chuyển về màn hình đăng nhập
      setToken(null);
      window.dispatchEvent(
        new CustomEvent(SESSION_EXPIRED_EVENT, { detail: `${res.message}${resetNote}` })
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi khôi phục dữ liệu');
    } finally {
      setRestoring(false);
    }
  }

  if (!settings) {
    return (
      <div className="card">
        {error ? <div className="alert alert-error">{error}</div> : 'Đang tải quy định hệ thống...'}
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gap: 18 }}>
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

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <SlidersHorizontal size={18} aria-hidden="true" />
              Thiết lập Quy định Lưu thông &amp; Mức phạt
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--color-muted-foreground)' }}>
              Quản trị viên điều chỉnh hạn mức mượn, thời hạn mượn/gia hạn và đơn giá phạt quá hạn.
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="form-grid" style={{ marginTop: 14 }}>
          <div className="form-row-2">
            <div className="field">
              <label htmlFor="st-max-loans">Số sách mượn tối đa cùng lúc (cuốn)</label>
              <input
                id="st-max-loans"
                className="input tabular"
                type="number"
                min={1}
                max={30}
                value={settings.max_active_loans}
                onChange={(e) =>
                  setSettings({ ...settings, max_active_loans: Number(e.target.value) })
                }
              />
            </div>
            <div className="field">
              <label htmlFor="st-loan-days">Số ngày mượn mặc định (ngày)</label>
              <input
                id="st-loan-days"
                className="input tabular"
                type="number"
                min={1}
                max={120}
                value={settings.default_loan_days}
                onChange={(e) =>
                  setSettings({ ...settings, default_loan_days: Number(e.target.value) })
                }
              />
            </div>
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="st-renew-days">Số ngày cộng mỗi lần gia hạn</label>
              <input
                id="st-renew-days"
                className="input tabular"
                type="number"
                min={1}
                max={60}
                value={settings.renew_extra_days}
                onChange={(e) =>
                  setSettings({ ...settings, renew_extra_days: Number(e.target.value) })
                }
              />
            </div>
            <div className="field">
              <label htmlFor="st-max-renew">Số lần gia hạn tối đa / phiếu</label>
              <input
                id="st-max-renew"
                className="input tabular"
                type="number"
                min={0}
                max={10}
                value={settings.max_renew_count}
                onChange={(e) =>
                  setSettings({ ...settings, max_renew_count: Number(e.target.value) })
                }
              />
            </div>
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="st-hold-days">Thời gian giữ chỗ sách đặt trước READY (ngày)</label>
              <input
                id="st-hold-days"
                className="input tabular"
                type="number"
                min={1}
                max={30}
                value={settings.reservation_hold_days}
                onChange={(e) =>
                  setSettings({ ...settings, reservation_hold_days: Number(e.target.value) })
                }
              />
            </div>
            <div className="field">
              <label htmlFor="st-lost-pct">Tỷ lệ đền bù khi mất sách (% giá bìa)</label>
              <input
                id="st-lost-pct"
                className="input tabular"
                type="number"
                min={0}
                max={200}
                value={settings.lost_compensation_pct}
                onChange={(e) =>
                  setSettings({ ...settings, lost_compensation_pct: Number(e.target.value) })
                }
              />
            </div>
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="st-fine-1">Phạt trễ bậc 1 (ngày 1–7, VNĐ/ngày)</label>
              <input
                id="st-fine-1"
                className="input tabular"
                type="number"
                min={0}
                step={1000}
                value={settings.fine_tier1_rate}
                onChange={(e) =>
                  setSettings({ ...settings, fine_tier1_rate: Number(e.target.value) })
                }
              />
            </div>
            <div className="field">
              <label htmlFor="st-fine-2">Phạt trễ bậc 2 (ngày 8–14, VNĐ/ngày)</label>
              <input
                id="st-fine-2"
                className="input tabular"
                type="number"
                min={0}
                step={1000}
                value={settings.fine_tier2_rate}
                onChange={(e) =>
                  setSettings({ ...settings, fine_tier2_rate: Number(e.target.value) })
                }
              />
            </div>
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="st-fine-3">Phạt trễ bậc 3 (từ ngày 15, VNĐ/ngày)</label>
              <input
                id="st-fine-3"
                className="input tabular"
                type="number"
                min={0}
                step={1000}
                value={settings.fine_tier3_rate}
                onChange={(e) =>
                  setSettings({ ...settings, fine_tier3_rate: Number(e.target.value) })
                }
              />
            </div>
            <div className="field">
              <label htmlFor="st-fine-cap">Trần phí phạt quá hạn tối đa (VNĐ)</label>
              <input
                id="st-fine-cap"
                className="input tabular"
                type="number"
                min={0}
                step={10000}
                value={settings.max_fine_cap}
                onChange={(e) => setSettings({ ...settings, max_fine_cap: Number(e.target.value) })}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={16} aria-hidden="true" />
              {saving ? 'Đang lưu...' : 'Lưu quy định hệ thống'}
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <DatabaseBackup size={18} aria-hidden="true" />
              Sao lưu Dữ liệu Hệ thống
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--color-muted-foreground)' }}>
              Xuất bản sao lưu JSON đầy đủ 9 bảng (danh mục, sách, bản sao, tài khoản — đã loại bỏ mật khẩu, phiếu mượn, đặt trước, phí phạt, nhật ký, quy định) và khôi phục lại từ file đó. Khi khôi phục, tài khoản hiện có giữ nguyên mật khẩu.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-outline" onClick={() => void handleBackup()}>
              <Download size={16} aria-hidden="true" />
              Tải bản sao lưu (.JSON)
            </button>
            <button
              type="button"
              className="btn btn-outline"
              disabled={restoring}
              onClick={() => restoreInputRef.current?.click()}
            >
              <Upload size={16} aria-hidden="true" />
              {restoring ? 'Đang khôi phục...' : 'Khôi phục từ file'}
            </button>
            <input
              ref={restoreInputRef}
              type="file"
              accept="application/json,.json"
              hidden
              aria-label="Chọn file sao lưu JSON để khôi phục"
              onChange={(e) => void handleRestoreFile(e)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
