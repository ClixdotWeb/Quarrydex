import { Prisma } from '@prisma/client';

/** Exact decimal arithmetic for money and quantities (never JS floats). */
export const Dec = Prisma.Decimal;
export type Dec = Prisma.Decimal;
export type DecInput = Prisma.Decimal | number | string;

export const ZERO = new Dec(0);
export const HUNDRED = new Dec(100);

export const d = (v: DecInput | null | undefined): Dec => new Dec(v ?? 0);

/** Money: 2 dp, half-up. */
export const money = (v: DecInput): Dec => d(v).toDecimalPlaces(2, Dec.ROUND_HALF_UP);
/** Quantity: 3 dp, half-up. */
export const qty = (v: DecInput): Dec => d(v).toDecimalPlaces(3, Dec.ROUND_HALF_UP);
/** Unit cost / rate: 4 dp, half-up. */
export const rate = (v: DecInput): Dec => d(v).toDecimalPlaces(4, Dec.ROUND_HALF_UP);

export const sum = (values: DecInput[]): Dec => values.reduce<Dec>((acc, v) => acc.plus(d(v)), ZERO);

/** Thrown for business-rule violations; the HTTP layer maps it to 400. */
export class EngineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EngineError';
  }
}

/**
 * Split `total` across `weights` so the parts are rounded with `round` and add up to `total` exactly:
 * every part but the last is rounded, the last takes the remainder.
 */
export function allocate(total: Dec, weights: Dec[], round: (v: DecInput) => Dec): Dec[] {
  const weightSum = sum(weights);
  if (weightSum.lte(0)) throw new EngineError('Cannot allocate against zero total weight.');
  const parts: Dec[] = [];
  let allocated = ZERO;
  weights.forEach((w, i) => {
    if (i === weights.length - 1) {
      parts.push(total.minus(allocated));
    } else {
      const part = round(total.times(w).dividedBy(weightSum));
      parts.push(part);
      allocated = allocated.plus(part);
    }
  });
  return parts;
}

/** Posting into a locked period or a closed financial year → HTTP 423. */
export class PeriodLockedError extends EngineError {
  constructor(message: string) {
    super(message);
    this.name = 'PeriodLockedError';
  }
}

/** Business warnings the user must confirm (resend with confirmWarnings: true) → HTTP 409 { warnings }. */
export class WarningsError extends EngineError {
  constructor(public readonly warnings: string[]) {
    super(`Please confirm: ${warnings.join(' ')}`);
    this.name = 'WarningsError';
  }
}

/** The same Idempotency-Key was sent with a different request body → HTTP 409. */
export class IdempotencyConflictError extends EngineError {
  constructor() {
    super('This Idempotency-Key was already used for a different entry. Reload the form and try again.');
    this.name = 'IdempotencyConflictError';
  }
}

/**
 * Lists and registers return every row of the chosen period, never a silent first-N slice (QD-003 / QD-004).
 * Above this many rows the user is asked to choose a shorter period instead.
 */
export const MAX_LIST_ROWS = 5000;
export function checkListSize(count: number, what = 'entries') {
  if (count > MAX_LIST_ROWS) {
    throw new EngineError(`${count} ${what} in this period: more than ${MAX_LIST_ROWS} can be shown at once. Choose a shorter period.`);
  }
}
