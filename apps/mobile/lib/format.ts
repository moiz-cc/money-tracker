export function formatMoney(amount: number, symbol: string): string {
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${amount < 0 ? "-" : ""}${symbol}${formatted}`;
}

// transaction.date is a nominal calendar day (stored as UTC midnight, see
// toDateInputValue below) rather than a real point in time — format it in
// UTC so it always shows the day that was actually picked, regardless of
// the viewer's own timezone. Contrast with formatDateTime, which formats a
// genuine instant (createdAt) and should stay in local time.
export function formatDate(dateIso: string): string {
  const d = new Date(dateIso);
  return d.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatDateObject(date: Date): string {
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateShort(dateIso: string): string {
  const d = new Date(dateIso);
  return d.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function formatDateTime(dateIso: string): string {
  const d = new Date(dateIso);
  return d.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function toDateInputValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function monthLabel(month: string): string {
  const [year, mon] = month.split("-").map(Number);
  const d = new Date(year, mon - 1, 1);
  return d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

export function currentMonthValue(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function shiftMonth(month: string, delta: number): string {
  const [year, mon] = month.split("-").map(Number);
  const d = new Date(year, mon - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
