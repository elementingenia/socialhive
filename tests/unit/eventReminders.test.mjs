// Unit tests for lib/eventReminders.js (2027-01-01): the day-before and
// on-the-day reminders and the "It's today" popup. No real clock.
// Run: node tests/unit/eventReminders.test.mjs
import { confirmedSeats, reminderMessage, isOnTodayStill, wantsPopup } from '../../lib/eventReminders.js'
import { sydneyTodayStr, sydneyDateStrPlusDays } from '../../lib/date.js'
import { rewordEventReminder, isExpiredEventReminder } from '../../lib/notifications.js'

let pass = 0, fail = 0
const eq = (a, b, m) => { JSON.stringify(a) === JSON.stringify(b) ? pass++ : (fail++, console.log('  ✗', `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`)) }

// ── BUG-115: the job runs at 20:00 UTC, already the next morning in Sydney ──
const summerRun = new Date('2026-12-30T20:07:00Z') // 7:07am 31 Dec, Sydney
const winterRun = new Date('2026-07-30T20:07:00Z') // 6:07am 31 Jul, Sydney
eq([sydneyTodayStr(summerRun), sydneyDateStrPlusDays(1, summerRun)], ['2026-12-31', '2027-01-01'], 'summer run: today and tomorrow are Sydney dates')
eq([sydneyTodayStr(winterRun), sydneyDateStrPlusDays(1, winterRun)], ['2026-07-31', '2026-08-01'], 'winter run: same')

// ── who has a confirmed seat ──
const who = (b, a = []) => confirmedSeats(b, a).map(s => `${s.member_id}@${s.event_id}${s.named ? '*' : ''}`)
const own = (member_id, status = 'confirmed', event_id = 'e1') => ({ event_id, member_id, contact_id: null, status })
const named = (member_id, owner_id, event_id = 'e1') => ({ event_id, member_id, owner_id, owner_contact_id: null })
eq(who([own('jan')]), ['jan@e1'], 'own confirmed booking')
eq(who([own('jan', 'waitlist')]), [], 'waitlist: no reminder')
eq(who([own('jan', 'cancelled')]), [], 'cancelled: no reminder')
eq(who([own('jan')], [named('bob', 'jan')]), ['jan@e1', 'bob@e1*'], 'named resident counts the same as a booking')
eq(who([own('jan'), own('bob')], [named('bob', 'jan')]), ['jan@e1', 'bob@e1'], 'booked and named: once, as their own booking')
eq(who([own('jan', 'waitlist')], [named('bob', 'jan')]), [], 'named on a waitlisted booking: no reminder')
eq(who([own('jan'), own('jan', 'waitlist')], [named('bob', 'jan')]), ['jan@e1'], 'booking split with the waitlist: the named seat is uncertain, left out')
eq(who([own('jan', 'confirmed', 'e2')], [named('bob', 'jan', 'e1')]), ['jan@e2'], 'the booker must be booked on that same event')
eq(who([{ event_id: 'e1', member_id: null, contact_id: 'c1', status: 'confirmed' }], [{ event_id: 'e1', member_id: 'bob', owner_id: null, owner_contact_id: 'c1' }]), ['bob@e1*'], 'named on a booking held by someone without a login')
eq(who([own('jan')], [{ event_id: 'e1', member_id: null, owner_id: 'jan' }]), ['jan@e1'], 'guests are not residents')
eq(who(null, null), [], 'nothing in, nothing out')

// ── wording ──
const ev = { title: 'New Years Eve', event_date: '2026-12-31', event_time: '18:30:00', location: 'Community Main Dining', archived: false }
eq(reminderMessage(ev, 'event_today'), 'Reminder: New Years Eve is today at 18:30 (Community Main Dining).', 'on the day')
eq(reminderMessage(ev, 'event_reminder'), 'Reminder: New Years Eve is tomorrow at 18:30 (Community Main Dining).', 'the day before')

// ── when the popup shows ──
const at = s => new Date(s)
const n = { type: 'event_today', read_at: null, events: ev }
eq(isOnTodayStill(ev, summerRun), true, 'morning of the event')
eq(isOnTodayStill(ev, at('2026-12-31T18:29:00+11:00')), true, 'a minute before the start')
eq(isOnTodayStill(ev, at('2026-12-31T18:30:00+11:00')), false, 'started')
eq(isOnTodayStill(ev, at('2026-12-30T23:59:00+11:00')), false, 'the night before')
eq(isOnTodayStill({ ...ev, archived: true }, summerRun), false, 'cancelled event')
eq(isOnTodayStill({ ...ev, event_date: '2027-01-02' }, summerRun), false, 'moved to another day')
eq(isOnTodayStill(null, summerRun), false, 'no event')
eq(wantsPopup(n, summerRun), true, 'unread, on today')
eq(wantsPopup({ ...n, read_at: 'x' }, summerRun), false, 'already ticked off in the bell')
eq(wantsPopup({ ...n, type: 'event_reminder' }, summerRun), false, 'the day-before reminder never pops up')

// ── in the bell ──
eq(isExpiredEventReminder(n, at('2026-12-31T18:30:00+11:00')), true, 'stops counting as unread once it starts')
eq(rewordEventReminder(n, at('2026-12-31T20:00:00+11:00')).message, 'Reminder: New Years Eve was at 18:30 (Community Main Dining).', 'past tense afterwards')
eq(rewordEventReminder({ ...n, events: { ...ev, event_date: '2027-01-08' } }, summerRun).message, 'Reminder: New Years Eve is now on Friday 8 January at 18:30 (Community Main Dining).', 'moved to a later date: says the date, not "tomorrow"')

console.log(`\nlib/eventReminders.js: ${pass} passed, ${fail} failed`)
if (fail > 0) process.exit(1)
