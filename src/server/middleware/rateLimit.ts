import { NextFunction, Request, Response } from 'express';
import { AppError } from '../domain/errors.js';

/**
 * Bộ đếm lần thất bại trong cửa sổ thời gian (lưu trong bộ nhớ của tiến trình).
 * Dùng cho đăng nhập: chỉ tính các lần sai, đăng nhập đúng sẽ xóa bộ đếm.
 */
export class FailureLimiter {
  private readonly entries = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly maxFailures: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now
  ) {}

  private get(key: string) {
    const entry = this.entries.get(key);
    if (entry && entry.resetAt <= this.now()) {
      this.entries.delete(key);
      return undefined;
    }
    return entry;
  }

  assertAllowed(key: string): void {
    const entry = this.get(key);
    if (entry && entry.count >= this.maxFailures) {
      const minutes = Math.max(1, Math.ceil((entry.resetAt - this.now()) / 60_000));
      throw new AppError(
        `Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau ${minutes} phút.`,
        429
      );
    }
  }

  recordFailure(key: string): void {
    const entry = this.get(key);
    if (entry) {
      entry.count += 1;
    } else {
      this.entries.set(key, { count: 1, resetAt: this.now() + this.windowMs });
    }
    if (this.entries.size > 10_000) this.prune();
  }

  reset(key: string): void {
    this.entries.delete(key);
  }

  private prune(): void {
    const now = this.now();
    for (const [key, entry] of this.entries) {
      if (entry.resetAt <= now) this.entries.delete(key);
    }
  }
}

/** Giới hạn số request theo IP trong một cửa sổ thời gian. */
export function rateLimit(max: number, windowMs: number, message: string) {
  const limiter = new FailureLimiter(max, windowMs);
  return (req: Request, _res: Response, next: NextFunction): void => {
    const key = req.ip ?? 'unknown';
    try {
      limiter.assertAllowed(key);
    } catch {
      next(new AppError(message, 429));
      return;
    }
    limiter.recordFailure(key);
    next();
  };
}
