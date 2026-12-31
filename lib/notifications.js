// Shared display/lifecycle logic for notifications -- currently just the
// event_reminder day-relative rewording + auto-expiry, split out of
// app/api/notifications/route.js so it's unit-testable, matching this
// project's convention (lib/eventReminders.js,
// lib/payments.js's paymentReminderDue) of keeping date-relative decisions
// in a pure lib function rather than inline in the route.
import { sydneyTodayStr, sydneyDateStrPlusDays, isEventPast, localDateFromStr } from "./date.js"

// Both reminders: the day before, and (2027-01-01) the morning of the event.
const REMINDER_TYPES = new Set(["event_reminder", "event_today"])

// A day-before "event_reminder" (app/api/cron/event-reminder-check) writes
// its message ONCE, at creation time, hardcoding the word "tomorrow" -- so a
// resident who doesn't open the bell until the day of the event (or after it
// has already started) sees permanently stale wording. Reported by Iain
// 2026-08-30 via screenshot: "The Way" still read "is tomorrow at 18:00"
// while being viewed on the actual day of the screening, well after the
// reminder was created. Recompute the display text fresh from the event's
// real event_date/event_time on every read, rather than trusting the frozen
// stored string. Scoped to the two event reminders only -- the types whose whole
// point is a day-relative claim that can go stale; other types
// (payment_reminder, book_return_reminder, etc.) don't carry "tomorrow"
// wording and aren't evidenced as broken.
export function rewordEventReminder(n, now = new Date()) {
  if (!REMINDER_TYPES.has(n?.type) || !n.events?.event_date) return n
  const ev = n.events
  const past = isEventPast(ev, now)
  const today = sydneyTodayStr(now)
  const timeText = ev.event_time ? ` at ${ev.event_time.slice(0, 5)}` : ""
  const whereText = ev.location ? ` (${ev.location})` : ""
  // Any other date means the event was moved after the reminder went out.
  const dayWord = past ? "was"
    : ev.event_date === today ? "is today"
    : ev.event_date === sydneyDateStrPlusDays(1, now) ? "is tomorrow"
    : `is now on ${localDateFromStr(ev.event_date).toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long" }).replace(",", "")}`
  return {
    ...n,
    message: `Reminder: ${ev.title || "your event"} ${dayWord}${timeText}${whereText}.`,
  }
}

// Is this notification a day-before reminder whose event has now actually
// started? If so it's no longer actionable -- there's nothing left to
// remind anyone of -- so per Iain's explicit ask ("should not remain active
// for attention") it should stop counting as unread the moment this is
// true, not sit indefinitely until someone happens to open the drawer.
export function isExpiredEventReminder(n, now = new Date()) {
  return REMINDER_TYPES.has(n?.type) && !n.read_at && isEventPast(n.events, now)
}
