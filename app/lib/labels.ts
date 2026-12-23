// Turns database values into the words people see.
// Kept in one place so every page says things the same way.

export const CATEGORY_LABELS = {
  "power-tools": "Power tools",
  "hand-tools": "Hand tools",
  garden: "Garden",
  kitchen: "Kitchen",
  camping: "Camping",
  cleaning: "Cleaning",
  other: "Other",
} as const;

export type Category = keyof typeof CATEGORY_LABELS;

export const CONDITION_LABELS = {
  new: "New",
  good: "Good",
  fair: "Fair",
  worn: "Worn",
} as const;

export type Condition = keyof typeof CONDITION_LABELS;

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

// "2026-12-22" -> "22 DEC"  (or "22 DEC 2026" with the year)
export function formatDate(iso: string, withYear = false): string {
  const [year, month, day] = iso.split("-");
  const text = `${day} ${MONTHS[Number(month) - 1]}`;
  return withYear ? `${text} ${year}` : text;
}