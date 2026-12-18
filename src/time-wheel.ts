/** Helpers of the 24-hour time wheel (components/TimeWheel). */

/** Height of one row of the wheel, in px (matches `.time-wheel-item` in main.scss). */
export const WHEEL_ITEM = 36;

export const pad = (value: number): string => String(value).padStart(2, '0');

/** Hours and minutes of an `HH:MM` value, clamped to a 24-hour day. */
export function hhmm(value: string): [number, number] {
  const match = /^(\d{1,2}):(\d{2})/.exec(value ?? '');
  return match ? [Math.min(23, Number(match[1])), Math.min(59, Number(match[2]))] : [0, 0];
}

/** The index of the row under the band of a column scrolled to `scrollTop`. */
export function wheelIndex(scrollTop: number, count: number): number {
  return Math.max(0, Math.min(count - 1, Math.round(scrollTop / WHEEL_ITEM)));
}
