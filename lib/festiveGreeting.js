// lib/festiveGreeting.js -- when the full-screen fireworks greeting plays, and
// what it says (Iain, 2026-12-31). Pure rules only; the picture itself is
// components/FestiveFireworks.js.
//
// Plays once per resident per device, the first time the app is opened (or
// brought back to the front) inside the window, then switches itself off.
// To reuse it for another day, change GREETING -- a new `id` makes it play
// again for people who closed the last one.
//
// start/end are exact instants with Sydney's own offset written in (+11:00,
// daylight saving), so they don't depend on the phone's timezone.

export const GREETING = {
  id: 'new-year-2027',
  start: '2027-01-01T00:00:00+11:00',
  end: '2027-01-08T00:00:00+11:00', // last day is 7 January
  title: 'Happy New Year',
  subtitle: 'Welcome to 2027',
}

// ?fireworks=preview on any signed-in page plays it at any time and is never
// remembered as seen.
export const isPreview = (search) =>
  new URLSearchParams(search || '').get('fireworks') === 'preview'

export function isInWindow (now = new Date(), g = GREETING) {
  const t = now.getTime()
  return t >= Date.parse(g.start) && t < Date.parse(g.end)
}

/** Milliseconds until the greeting starts; null once it has started or ended. */
export function msUntilStart (now = new Date(), g = GREETING) {
  const ms = Date.parse(g.start) - now.getTime()
  return ms > 0 ? ms : null
}

// Keyed by resident as well as device: couples share tablets.
export const seenKey = (memberId, g = GREETING) => `eh_festive_${g.id}_${memberId}`

/**
 * First name from a display name. Residents type these freely, so take the
 * leading run of letters: "Jan." -> "Jan", "Hermi@26" -> "Hermi",
 * "Mary-Anne Smith" -> "Mary-Anne". Nothing usable -> "".
 */
export function firstNameOf (displayName) {
  const m = String(displayName || '').trim().match(/^\p{L}+(?:['’-]\p{L}+)*/u)
  return m ? m[0] : ''
}

export function greetingLine (member, g = GREETING) {
  const first = firstNameOf(member?.display_name) || firstNameOf(member?.name)
  return first ? `${g.title}, ${first}!` : `${g.title}!`
}
