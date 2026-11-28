import type { ISODateString } from "@/types";

type FormatStyle = "short" | "medium" | "long";

const FORMAT_OPTIONS: Record<FormatStyle, Intl.DateTimeFormatOptions> = {
  short: { month: "short", day: "numeric" },
  medium: { month: "short", day: "numeric", year: "numeric" },
  long: {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  },
};

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a calendar date with no time or offset, such as "2026-12-16". */
export function isDateOnly(value: string): boolean {
  return DATE_ONLY.test(value);
}

/**
 * Format a date-only value as that calendar day.
 * `YYYY-MM-DD` is not an instant: parsing it with `new Date` treats it as
 * UTC midnight and shifts the day in timezones behind UTC.
 */
export function formatDateOnly(
  isoDate: string,
  options: Intl.DateTimeFormatOptions,
  locale = "en-US"
): string {
  const match = DATE_ONLY.exec(isoDate.slice(0, 10));
  if (!match) return isoDate;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const calendarDay = new Date(Date.UTC(year, month - 1, day));

  return new Intl.DateTimeFormat(locale, {
    ...options,
    timeZone: "UTC",
  }).format(calendarDay);
}

export function formatDate(
  date: ISODateString | Date,
  style: FormatStyle = "medium",
  locale = "en-US"
): string {
  if (typeof date === "string" && isDateOnly(date)) {
    return formatDateOnly(date, FORMAT_OPTIONS[style], locale);
  }

  const instant = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat(locale, FORMAT_OPTIONS[style]).format(instant);
}
