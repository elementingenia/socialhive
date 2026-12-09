// Transport Needs (Iain, 2026-12-10,
// Element_Happenings_Transport_Needs_Scope_Answered). Pure rules -- no I/O,
// unit-tested in tests/unit/transport.test.mjs. Server side is
// lib/transportServer.js + app/api/transport.
//
// A resident asks for a lift. Residents who joined as helpers are told and
// can offer ("I can help"). On a return trip an offer can cover the trip
// out, the trip back, or both; the requester accepts one offer per leg.

import { toInstant, sydneyOffsetMinutes } from './spaces.js'
import { sydneyTodayStr } from './date.js'

export const TRANSPORT_HUB_TYPE = 'transport'
// Helpers are hub_followers rows with this hub_type ("Happy to drive sometimes").
export const HELPERS_HUB_TYPE = 'transport_helpers'
export const TRANSPORT_MODES = ['off', 'admins', 'everyone']

// Calendar look (Q7, agreed 2026-12-10): deep indigo + a diagonal stripe +
// the car icon. Every hue was already taken by a hub or a club colour, so
// the stripe is what makes a trip unmistakable. The literal hex is needed
// because CSS gradients can't take var() alpha suffixes.
export const TRANSPORT_HEX = '#3730a3'
export const TRANSPORT_STRIPES =
  `repeating-linear-gradient(135deg, ${TRANSPORT_HEX}26 0 7px, ${TRANSPORT_HEX}0d 7px 14px)`

export const LIABILITY_LINE =
  'This is a private arrangement between neighbours. It is not organised by Ingenia or the committee.'

export const BAGS = { none: 'No bags', small: 'Small bag', large: 'Large bag or suitcase', several: 'Several bags' }
export const MOBILITY = { walker: 'Walker', wheelchair: 'Wheelchair', help: 'Needs help getting in and out' }

export const DEST_PUBLIC_MAX = 80
export const DEST_ADDRESS_MAX = 200
export const NOTES_MAX = 500
export const OFFER_NOTE_MAX = 300
export const MOBILITY_OTHER_MAX = 120
export const GUEST_NAME_MAX = 60
export const MAX_GUESTS = 6

// Offers still in play. The rest are finished.
export const LIVE_OFFER_STATUSES = ['offered', 'accepted', 'change_pending']
// Accepted for at least one leg (including "accepted, change waiting").
export const ACCEPTED_STATUSES = ['accepted', 'change_pending']

export function normaliseMode(mode) {
  return TRANSPORT_MODES.includes(mode) ? mode : 'off'
}

// off -- nobody; admins -- admins only (trial); everyone -- every resident.
export function canUseTransport(mode, { isAdmin = false } = {}) {
  const m = normaliseMode(mode)
  if (m === 'everyone') return true
  if (m === 'admins') return !!isAdmin
  return false
}

export function cleanText(v, max) {
  const s = String(v ?? '').replace(/\s+/g, ' ').trim()
  return max ? s.slice(0, max) : s
}

// Multi-line text (notes): keep line breaks, trim each line.
export function cleanMultiline(v, max) {
  const s = String(v ?? '').replace(/\r\n?/g, '\n').split('\n').map(l => l.replace(/\s+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim()
  return max ? s.slice(0, max) : s
}

function uniq(list) {
  return [...new Set((list || []).filter(Boolean).map(String))]
}

function isDateStr(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) }
function isTimeStr(s) { return /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(String(s || '')) }

// Check a request. Returns { ok, errors, value } -- value is ready to save.
// Same-day requests are allowed (Q8); a pick-up already in the past is not.
export function validateRequest(input = {}, { now = new Date() } = {}) {
  const errors = {}
  const traveller_member_ids = uniq(input.traveller_member_ids)
  const traveller_contact_ids = uniq(input.traveller_contact_ids)
  const guest_names = (input.guest_names || []).map(n => cleanText(n, GUEST_NAME_MAX)).filter(Boolean).slice(0, MAX_GUESTS)
  const requester_travelling = input.requester_travelling !== false
  const bags = Object.keys(BAGS).includes(input.bags) ? input.bags : 'none'
  const mobility = uniq(input.mobility).filter(m => Object.keys(MOBILITY).includes(m))
  const mobility_other = cleanText(input.mobility_other, MOBILITY_OTHER_MAX) || null
  const destination_public = cleanText(input.destination_public, DEST_PUBLIC_MAX)
  const destination_address = cleanText(input.destination_address, DEST_ADDRESS_MAX) || null
  const trip_date = String(input.trip_date || '').slice(0, 10)
  const pickup_time = String(input.pickup_time || '').slice(0, 5)
  const trip_type = input.trip_type === 'return' ? 'return' : 'one_way'
  let return_mode = null
  let wait_minutes = null
  if (trip_type === 'return') {
    return_mode = input.return_mode === 'call' ? 'call' : input.return_mode === 'wait' ? 'wait' : null
    if (return_mode === 'wait') {
      const w = Math.round(Number(input.wait_minutes))
      wait_minutes = Number.isFinite(w) ? w : null
    }
  }

  const travellerCount = (requester_travelling ? 1 : 0) + traveller_member_ids.length + traveller_contact_ids.length + guest_names.length
  if (travellerCount < 1) errors.travellers = 'Say who is travelling'
  if (!destination_public) errors.destination_public = 'Say where you are going'
  if (!isDateStr(trip_date)) errors.trip_date = 'Choose a date'
  else if (trip_date < sydneyTodayStr(now)) errors.trip_date = 'That date has passed'
  if (!isTimeStr(pickup_time)) errors.pickup_time = 'Choose a pick-up time'
  if (!errors.trip_date && !errors.pickup_time) {
    const start = tripStart({ trip_date, pickup_time })
    if (start && start.getTime() < now.getTime()) errors.pickup_time = 'That time has passed'
  }
  if (trip_type === 'return') {
    if (!return_mode) errors.return_mode = 'Say when you need to come back'
    else if (return_mode === 'wait' && !(wait_minutes >= 5 && wait_minutes <= 720)) errors.wait_minutes = 'Choose how long the wait is'
  }

  const ok = Object.keys(errors).length === 0
  return {
    ok, errors,
    value: ok ? {
      requester_travelling, traveller_member_ids, traveller_contact_ids, guest_names,
      bags, mobility, mobility_other,
      destination_public, destination_address,
      trip_date, pickup_time, trip_type, return_mode, wait_minutes,
      fuel_contribution: !!input.fuel_contribution,
      auto_broadcast: !!input.auto_broadcast,
      notes: cleanMultiline(input.notes, NOTES_MAX) || null,
    } : null,
  }
}

export function travellerCount(req) {
  if (!req) return 0
  return (req.requester_travelling ? 1 : 0) + (req.traveller_member_ids || []).length
    + (req.traveller_contact_ids || []).length + (req.guest_names || []).length
}

// The pick-up as a real instant (Sydney local time).
export function tripStart(req) {
  if (!req?.trip_date || !req?.pickup_time) return null
  return toInstant(req.trip_date, String(req.pickup_time).slice(0, 5), sydneyOffsetMinutes(req.trip_date))
}

export function hoursUntilTrip(req, now = new Date()) {
  const s = tripStart(req)
  return s ? (s.getTime() - now.getTime()) / 3600000 : null
}

// A trip finishes being "outstanding" once its day is over (Sydney).
export function isTripOver(req, now = new Date()) {
  return !!req?.trip_date && req.trip_date < sydneyTodayStr(now)
}

// Has the pick-up time passed? (Offers stop once the lift should have left.)
export function hasPickupPassed(req, now = new Date()) {
  const h = hoursUntilTrip(req, now)
  return h !== null && h < 0
}

export function legsFor(req) {
  return req?.trip_type === 'return' ? ['out', 'back'] : ['out']
}

export function legOfferId(req, leg) {
  return leg === 'back' ? req?.back_offer_id || null : req?.out_offer_id || null
}

// Legs still waiting for a driver.
export function openLegs(req) {
  return legsFor(req).filter(l => !legOfferId(req, l))
}

export function offerCoversLeg(offer, leg) {
  if (!offer) return false
  return offer.legs === 'both' || offer.legs === leg
}

// Which legs a helper may offer on this request.
export function offerableLegs(req) {
  return req?.trip_type === 'return' ? ['both', 'out', 'back'] : ['out']
}

export function normaliseOfferLegs(req, legs) {
  if (req?.trip_type !== 'return') return 'out'
  return ['out', 'back', 'both'].includes(legs) ? legs : 'both'
}

// Status a request should have after its leg assignments change.
export function statusForLegs(req) {
  if (req?.status === 'cancelled' || req?.status === 'closed') return req.status
  return openLegs(req).length === 0 ? 'covered' : 'open'
}

// The legs a given offer is currently assigned to.
export function legsAssignedTo(req, offerId) {
  if (!offerId) return []
  return legsFor(req).filter(l => legOfferId(req, l) === offerId)
}

// Can the requester accept this offer for this leg right now?
export function canAccept(req, offer, leg) {
  if (!req || !offer) return 'Not found'
  if (req.status === 'cancelled' || req.status === 'closed') return 'This request is no longer open'
  if (!legsFor(req).includes(leg)) return 'This trip has no such leg'
  if (!['offered', 'accepted'].includes(offer.status)) return 'That offer is no longer available'
  if (!offerCoversLeg(offer, leg)) return "That offer doesn't cover this part of the trip"
  if (legOfferId(req, leg)) return 'Someone is already driving this part of the trip'
  return null
}

// "Send to everyone" by hand (Q1): after 24 hours with no offer, or straight
// away when the trip is under 48 hours away. Once only.
export function canSendToEveryone(req, { hasOffer = false, now = new Date() } = {}) {
  if (!req || req.status !== 'open' || req.broadcast_at || hasOffer) return false
  if (hasPickupPassed(req, now)) return false
  const ageHours = (now.getTime() - new Date(req.created_at).getTime()) / 3600000
  const until = hoursUntilTrip(req, now)
  return ageHours >= 24 || (until !== null && until < 48)
}

// Automatic send (requester's tick, Q1): still no offer 24 hours before the
// trip. Once only.
export function autoBroadcastDue(req, { hasOffer = false, now = new Date() } = {}) {
  if (!req || !req.auto_broadcast || req.broadcast_at || req.status !== 'open' || hasOffer) return false
  const until = hoursUntilTrip(req, now)
  return until !== null && until <= 24 && until > 0
}

// Fields whose change needs the accepted driver to agree again (Q6).
export const CHANGE_FIELDS = [
  'trip_date', 'pickup_time', 'destination_public', 'destination_address',
  'trip_type', 'return_mode', 'wait_minutes',
]

function norm(field, v) {
  if (v === undefined || v === null || v === '') return null
  if (field === 'pickup_time') return String(v).slice(0, 5)
  return String(v)
}

export function changedTripFields(before, after) {
  return CHANGE_FIELDS.filter(f => norm(f, before?.[f]) !== norm(f, after?.[f]))
}

// Contact details are shared only between the requester and a driver they
// accepted -- both ways, even for Private residents (Q2). Nobody else.
export function canSeeContact({ viewerId, request, offers = [] }) {
  if (!viewerId || !request) return false
  const accepted = offers.filter(o => ACCEPTED_STATUSES.includes(o.status) && legsAssignedTo(request, o.id).length > 0)
  if (request.requester_id === viewerId) return accepted.length > 0
  return accepted.some(o => o.helper_id === viewerId)
}

export function isAcceptedHelper(request, offers, memberId) {
  return (offers || []).some(o => o.helper_id === memberId
    && ACCEPTED_STATUSES.includes(o.status) && legsAssignedTo(request, o.id).length > 0)
}

// Is this person part of the trip (for their own Calendar)? Requester and
// named resident travellers once any leg is accepted; a driver for the legs
// they were accepted for.
export function calendarRole(request, offers, memberId) {
  if (!request || !memberId || request.status === 'cancelled') return null
  if (isAcceptedHelper(request, offers, memberId)) return 'driver'
  const anyAccepted = legsFor(request).some(l => legOfferId(request, l))
  if (!anyAccepted) return null
  if (request.requester_id === memberId) return 'requester'
  if ((request.traveller_member_ids || []).map(String).includes(String(memberId))) return 'traveller'
  return null
}

export function fmtWait(minutes) {
  const m = Number(minutes)
  if (!Number.isFinite(m) || m <= 0) return ''
  const h = Math.floor(m / 60)
  const r = m % 60
  if (!h) return `${r} min`
  if (!r) return h === 1 ? '1 hour' : `${h} hours`
  return `${h} hr ${r} min`
}

// "One way", "Return — wait about 2 hours", "Return — call when ready"
export function tripTypeLabel(req) {
  if (req?.trip_type !== 'return') return 'One way'
  if (req.return_mode === 'call') return "Return — I'll call when I'm done"
  return `Return — wait about ${fmtWait(req.wait_minutes)}`
}

export function bagsLabel(bags) {
  return BAGS[bags] || BAGS.none
}

export function mobilityLabels(req) {
  const list = (req?.mobility || []).map(m => MOBILITY[m]).filter(Boolean)
  if (req?.mobility_other) list.push(req.mobility_other)
  return list
}

export function legLabel(leg) {
  return leg === 'back' ? 'Trip back' : leg === 'both' ? 'There and back' : 'Trip there'
}

export function offerLegsLabel(req, legs) {
  if (req?.trip_type !== 'return') return 'Can drive'
  return legs === 'out' ? 'Can drive there only' : legs === 'back' ? 'Can drive back only' : 'Can drive there and back'
}

export function shortDate(dateStr) {
  if (!isDateStr(dateStr)) return ''
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
}

export function fmtTime12(t) {
  if (!isTimeStr(t)) return ''
  const [h, m] = String(t).slice(0, 5).split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')}${h >= 12 ? 'pm' : 'am'}`
}

export function whenLabel(req) {
  return [shortDate(req?.trip_date), fmtTime12(req?.pickup_time)].filter(Boolean).join(' · ')
}

// Calendar entry title (Iain, 2026-12-09).
export function calendarTitle(req, role) {
  const dest = req?.destination_public || 'Trip'
  return role === 'driver' ? `Driving: ${dest}` : `Lift: ${dest}`
}

// A small "where it stands" line for the calendar entry and My Trips.
export function tripStateLine(req, offers = []) {
  if (!req) return ''
  if (req.status === 'cancelled') return 'Cancelled'
  if ((offers || []).some(o => o.status === 'change_pending' && legsAssignedTo(req, o.id).length)) return 'Change waiting for driver'
  const open = openLegs(req)
  if (open.length === 0) return req.trip_type === 'return' && req.return_mode === 'call' ? 'Return: call when ready' : 'Driver confirmed'
  if (open.length === legsFor(req).length) return 'Waiting for a driver'
  return open[0] === 'back' ? 'Still needs a driver back' : 'Still needs a driver there'
}

// Notification wording. One place, so every message reads the same.
export const MESSAGES = {
  newRequest: (name, req) => `${name} needs a lift to ${req.destination_public} on ${whenLabel(req)}. Can you help?`,
  broadcast: (name, req) => `${name} still needs a lift to ${req.destination_public} on ${whenLabel(req)}. Can you help?`,
  offer: (name, req, legs) => `${name} offered to help with your trip to ${req.destination_public} (${offerLegsLabel(req, legs).toLowerCase()}).`,
  offerWithdrawn: (name, req) => `${name} can no longer help with your trip to ${req.destination_public}.`,
  accepted: (name, req, legs) => `${name} accepted your offer to drive to ${req.destination_public} on ${whenLabel(req)}${legs ? ` (${legs})` : ''}. You can now see their details.`,
  notNeeded: (req) => `Thanks for offering. The trip to ${req.destination_public} on ${whenLabel(req)} has been sorted.`,
  reopened: (req) => `The trip to ${req.destination_public} on ${whenLabel(req)} needs a driver again.`,
  cancelled: (name, req) => `${name} cancelled the trip to ${req.destination_public} on ${whenLabel(req)}. You're no longer needed.`,
  changed: (name, req) => `${name} changed the trip to ${req.destination_public} (now ${whenLabel(req)}). Please check and say if you can still drive.`,
  detailsUpdated: (name, req) => `${name} updated the details of the trip to ${req.destination_public} on ${whenLabel(req)}.`,
  changeAccepted: (name, req) => `${name} can still drive for the changed trip to ${req.destination_public} on ${whenLabel(req)}.`,
  changeDeclined: (name, req) => `${name} can't do the changed trip to ${req.destination_public} on ${whenLabel(req)}. That part needs a driver again.`,
}

// The requester's view of an offer's name: their real name once accepted
// (contact is shared both ways, Q2), otherwise the usual privacy rule.
export function offerDisplayName(helper, { accepted, viewerId, isAdmin, resolve }) {
  if (accepted) return helper?.display_name || helper?.name || 'Resident'
  return resolve(helper, { viewerId, canManage: isAdmin })
}

// Sort outstanding requests: soonest first.
export function sortBySoonest(list) {
  return [...(list || [])].sort((a, b) =>
    String(a.trip_date).localeCompare(String(b.trip_date)) || String(a.pickup_time).localeCompare(String(b.pickup_time)))
}

// Is a helper paused on a given date? (away mute)
export function isAway(untilDate, now = new Date()) {
  return !!untilDate && String(untilDate) >= sydneyTodayStr(now)
}
