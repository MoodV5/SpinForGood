import { Injectable } from '@nestjs/common';
import { throwHttpError } from './auth.service';

@Injectable()
export class RateLimitService {
  private readonly buckets = new Map<string, { until: number; count: number }>();
  private sweepAt = 0;

  check(key: string, limit: number): void {
    const now = Date.now();
    if (this.sweepAt < now) {
      for (const [name, value] of this.buckets) if (value.until < now) this.buckets.delete(name);
      this.sweepAt = now + 60_000;
    }
    const record = this.buckets.get(key);
    if (!record || record.until < now) {
      if (this.buckets.size >= 10000) throwHttpError(429, 'RATE_LIMIT', '時間を置いて再度お試しください。');
      this.buckets.set(key, { count: 1, until: now + 60_000 });
    } else if (++record.count > limit) {
      throwHttpError(429, 'RATE_LIMIT', '時間を置いて再度お試しください。');
    }
  }
}
