/**
 * Uganda localisation helpers.
 * Dates: DD/MM/YYYY. Timestamps: Uganda time (EAT, UTC+3).
 * Money: three-letter currency code, comma thousands, decimals only when needed.
 */

export const EAT_TIME_ZONE = "Africa/Kampala";

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

function toNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Round to the given precision using half-away-from-zero. */
export function roundMoney(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return (Math.sign(value) * Math.round(Math.abs(value) * factor + Number.EPSILON)) / factor;
}

export function formatAmount(value: number | string | null | undefined, maxDecimals = 2): string {
  const n = toNumber(value);
  if (n === null) return "—";
  const rounded = roundMoney(n, maxDecimals);
  const hasFraction = maxDecimals > 0 && Math.abs(rounded % 1) > 0;
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: hasFraction ? maxDecimals : 0,
    maximumFractionDigits: hasFraction ? maxDecimals : 0,
  }).format(rounded);
}

/** e.g. `UGX 1,250,000`, `USD 1,250.50` */
export function formatMoney(
  value: number | string | null | undefined,
  currency: string = "UGX",
  maxDecimals = 2,
): string {
  const n = toNumber(value);
  if (n === null) return "—";
  return `${currency.toUpperCase()} ${formatAmount(n, maxDecimals)}`;
}

function eatParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: EAT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return {
    day: get("day"),
    month: get("month"),
    year: get("year"),
    hour: get("hour") === "24" ? "00" : get("hour"),
    minute: get("minute"),
  };
}

/** DD/MM/YYYY. Date-only strings are not shifted by time zone. */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  if (typeof value === "string") {
    const m = DATE_ONLY.exec(value);
    if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  }
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  const p = eatParts(d);
  return `${p.day}/${p.month}/${p.year}`;
}

/** DD/MM/YYYY HH:mm EAT */
export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  const p = eatParts(d);
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute} EAT`;
}

/** Today's date in Uganda as YYYY-MM-DD. */
export function todayEAT(now: Date = new Date()): string {
  const p = eatParts(now);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Whole days from today (EAT) until the given YYYY-MM-DD date. Negative = overdue. */
export function daysUntil(dateOnly: string, now: Date = new Date()): number {
  const [y = 0, m = 1, d = 1] = dateOnly.split("-").map(Number);
  const [ty = 0, tm = 1, td = 1] = todayEAT(now).split("-").map(Number);
  const target = Date.UTC(y, m - 1, d);
  const today = Date.UTC(ty, tm - 1, td);
  return Math.round((target - today) / 86_400_000);
}

export type DeadlineState = "overdue" | "due-soon" | "on-track" | "closed";

export function deadlineState(
  dateOnly: string,
  isClosed: boolean,
  warningDays = 7,
  now: Date = new Date(),
): DeadlineState {
  if (isClosed) return "closed";
  const days = daysUntil(dateOnly, now);
  if (days < 0) return "overdue";
  if (days <= warningDays) return "due-soon";
  return "on-track";
}

export function initials(name: string | null | undefined): string {
  if (!name) return "?";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]!.toUpperCase())
    .join("");
}
