// lib/eventReminders.js -- who gets an event reminder, and what the
// "It's today" popup shows (Iain, 2027-01-01). Pure rules only.
//
// Two reminders, both sent by app/api/cron/event-reminder-check (~7am Sydney):
//   event_reminder  the day before
//   event_today     the morning of the event; also shown as a popup
//                   (components/TodayPopup.js) until it's answered or read
//
// "Tomorrow" and "today" are always Sydney dates (lib/date.js). BUG-115: the
// job used the server's UTC date, so the day-before reminder went out on the
// day itself, still saying "tomorrow".
import { isEventPast, sydneyTodayStr } from "./date.js"

export const TODAY_TYPE = "event_today"
export const DAY_BEFORE_TYPE = "event_reminder"

export const reminderKey = (memberId, eventId) => `${memberId}:${eventId}`

const ownerKey = (eventId, memberId, contactId) =>
  memberId ? `${eventId}:m:${memberId}` : contactId ? `${eventId}:c:${contactId}` : null

/**
 * Everyone with a confirmed seat: residents with their own booking, plus
 * residents named on someone else's (a named seat counts the same as a
 * booking -- Iain, 2026-10-26). One entry per resident per event.
 *
 * A named resident is left out when the person who booked also has seats on
 * the waitlist: we can't tell whether theirs is one of the confirmed ones.
 */
export function confirmedSeats(bookings, attendees) {
  const seats = new Map()
  const confirmed = new Set(), waiting = new Set()
  for (const b of bookings || []) {
    const k = ownerKey(b.event_id, b.member_id, b.contact_id)
    if (!k) continue
    if (b.status === "waitlist") waiting.add(k)
    if (b.status !== "confirmed") continue
    confirmed.add(k)
    if (b.member_id) {
      seats.set(reminderKey(b.member_id, b.event_id), { member_id: b.member_id, event_id: b.event_id, named: false })
    }
  }
  for (const a of attendees || []) {
    if (!a.member_id) continue
    const k = ownerKey(a.event_id, a.owner_id, a.owner_contact_id)
    if (!k || !confirmed.has(k) || waiting.has(k)) continue
    const key = reminderKey(a.member_id, a.event_id)
    if (seats.has(key)) continue
    seats.set(key, {
      member_id: a.member_id, event_id: a.event_id, named: true,
      owner_id: a.owner_id || null, owner_contact_id: a.owner_contact_id || null,
    })
  }
  return [...seats.values()]
}

export function reminderMessage(event, type) {
  const day = type === TODAY_TYPE ? "today" : "tomorrow"
  const time = event?.event_time ? ` at ${event.event_time.slice(0, 5)}` : ""
  const place = event?.location ? ` (${event.location})` : ""
  return `Reminder: ${event?.title || "your event"} is ${day}${time}${place}.`
}

/** Worth interrupting someone for: on today (Sydney), not started, not cancelled. */
export function isOnTodayStill(event, now = new Date()) {
  return !!event && !event.archived && event.event_date === sydneyTodayStr(now) && !isEventPast(event, now)
}

/** An unread "It's today" notification whose event still qualifies. */
export function wantsPopup(n, now = new Date()) {
  return n?.type === TODAY_TYPE && !n.read_at && isOnTodayStill(n.events, now)
}
