const TOKEN_KEY = 'qlthuvien_token';

export function getToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY) ?? localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null, remember = true): void {
  if (!token) {
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    return;
  }
  if (remember) {
    localStorage.setItem(TOKEN_KEY, token);
    sessionStorage.removeItem(TOKEN_KEY);
  } else {
    sessionStorage.setItem(TOKEN_KEY, token);
    localStorage.removeItem(TOKEN_KEY);
  }
}

/** Thay token hiện tại bằng token mới, giữ nguyên lựa chọn "ghi nhớ đăng nhập". */
export function replaceToken(token: string): void {
  setToken(token, localStorage.getItem(TOKEN_KEY) !== null);
}

/** Sự kiện phát ra khi phiên đăng nhập không còn hợp lệ (token hết hạn / bị thu hồi). */
export const SESSION_EXPIRED_EVENT = 'qlthuvien:session-expired';

function handleUnauthorized(hadToken: boolean, status: number, message: string): void {
  if (hadToken && status === 401) {
    setToken(null);
    window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT, { detail: message }));
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = data.error || `Lỗi máy chủ (${res.status})`;
    handleUnauthorized(Boolean(token), res.status, message);
    throw new Error(message);
  }
  return data as T;
}

export async function downloadWithAuth(path: string, filename: string): Promise<void> {
  const token = getToken();
  const headers = new Headers();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const res = await fetch(path, { headers });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    const message = errData.error || `Không thể tải xuống (${res.status})`;
    handleUnauthorized(Boolean(token), res.status, message);
    throw new Error(message);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function formatMoney(amount: number): string {
  return `${amount.toLocaleString('vi-VN')}đ`;
}
