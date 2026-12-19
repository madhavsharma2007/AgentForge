import type { BusinessHours } from "@/types";

export function isWithinBusinessHours(bh: BusinessHours | null | undefined): boolean {
  if (!bh || !bh.enabled) return true;

  try {
    const now = new Date();
    const tz = bh.timezone || "Asia/Kolkata";

    const dayFormatter = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      weekday: "short",
    });
    const timeFormatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });

    const dayStr = dayFormatter.format(now);
    const dayMap: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };
    const currentDay = dayMap[dayStr] ?? now.getDay();
    if (!bh.days.includes(currentDay)) {
      return false;
    }

    const currentTime = timeFormatter.format(now); // "HH:MM"
    const [ch, cm] = currentTime.split(":").map(Number);
    const [sh, sm] = (bh.start || "09:00").split(":").map(Number);
    const [eh, em] = (bh.end || "18:00").split(":").map(Number);

    const cur = ch * 60 + cm;
    const start = sh * 60 + sm;
    const end = eh * 60 + em;

    if (end >= start) {
      return cur >= start && cur <= end;
    }
    // Overnight schedule (e.g. 22:00 - 06:00)
    return cur >= start || cur <= end;
  } catch {
    return true;
  }
}

export const COMMON_TIMEZONES = [
  "Asia/Kolkata",
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
];
