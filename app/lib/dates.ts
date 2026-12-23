// "2026-12-24" becomes "24 December"
export function niceDate(date: string): string {
  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

export function dateRange(start: string, end: string): string {
  return start === end ? niceDate(start) : `${niceDate(start)} to ${niceDate(end)}`;
}