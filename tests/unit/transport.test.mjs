// Unit tests for lib/transport.js -- Transport Needs (2026-12-10). Pure logic.
//
//   npm run test:unit

import {
  canUseTransport, normaliseMode, validateRequest, travellerCount, tripStart, hoursUntilTrip,
  isTripOver, legsFor, openLegs, offerCoversLeg, normaliseOfferLegs, statusForLegs,
  legsAssignedTo, canAccept, canSendToEveryone, autoBroadcastDue, changedTripFields,
  canSeeContact, calendarRole, tripTypeLabel, fmtWait, tripStateLine, isAway, sortBySoonest,
  calendarTitle, mobilityLabels, MESSAGES, hasPickupPassed,
} from '../../lib/transport.js'

let pass = 0, fail = 0
const ok = (cond, msg) => { cond ? pass++ : (fail++, console.log('  ✗', msg)) }

// A fixed "now": Wed 10 Dec 2026, 9:00am Sydney (AEDT, UTC+11) = 22:00Z on 9 Dec.
const NOW = new Date('2026-12-09T22:00:00Z')

// Switch
ok(normaliseMode('x') === 'off', 'unknown mode -> off')
ok(!canUseTransport('off', { isAdmin: true }), 'off: nobody')
ok(canUseTransport('admins', { isAdmin: true }) && !canUseTransport('admins'), 'admins mode')
ok(canUseTransport('everyone'), 'everyone mode')

// Validation
const base = { destination_public: 'Newcastle Airport', trip_date: '2026-12-12', pickup_time: '09:30' }
let v = validateRequest(base, { now: NOW })
ok(v.ok && v.value.trip_type === 'one_way' && v.value.return_mode === null, 'minimal one-way request is valid')
ok(v.value.requester_travelling === true, 'requester travels by default')
v = validateRequest({ ...base, destination_public: '  ' }, { now: NOW })
ok(!v.ok && v.errors.destination_public, 'destination required')
v = validateRequest({ ...base, trip_date: '2026-12-09' }, { now: NOW })
ok(!v.ok && v.errors.trip_date === 'That date has passed', 'past date rejected')
v = validateRequest({ ...base, trip_date: '2026-12-10', pickup_time: '08:00' }, { now: NOW })
ok(!v.ok && v.errors.pickup_time === 'That time has passed', 'same day, earlier time rejected')
v = validateRequest({ ...base, trip_date: '2026-12-10', pickup_time: '13:00' }, { now: NOW })
ok(v.ok, 'same-day request allowed (Q8)')
v = validateRequest({ ...base, trip_type: 'return' }, { now: NOW })
ok(!v.ok && v.errors.return_mode, 'return needs a return mode')
v = validateRequest({ ...base, trip_type: 'return', return_mode: 'wait' }, { now: NOW })
ok(!v.ok && v.errors.wait_minutes, 'wait needs minutes')
v = validateRequest({ ...base, trip_type: 'return', return_mode: 'wait', wait_minutes: 120 }, { now: NOW })
ok(v.ok && v.value.wait_minutes === 120, 'return with wait ok')
v = validateRequest({ ...base, trip_type: 'return', return_mode: 'call', wait_minutes: 120 }, { now: NOW })
ok(v.ok && v.value.wait_minutes === null, 'call mode drops wait minutes')
v = validateRequest({ ...base, trip_type: 'one_way', return_mode: 'call', wait_minutes: 30 }, { now: NOW })
ok(v.ok && v.value.return_mode === null && v.value.wait_minutes === null, 'one-way drops return fields')
v = validateRequest({ ...base, requester_travelling: false }, { now: NOW })
ok(!v.ok && v.errors.travellers, 'someone must travel')
v = validateRequest({ ...base, requester_travelling: false, traveller_contact_ids: ['c1', 'c1'] }, { now: NOW })
ok(v.ok && v.value.traveller_contact_ids.length === 1, 'on behalf of a contact, de-duplicated')
v = validateRequest({ ...base, bags: 'trunk', mobility: ['walker', 'jetpack'] }, { now: NOW })
ok(v.value.bags === 'none' && v.value.mobility.join() === 'walker', 'unknown bags/mobility values dropped')
ok(travellerCount({ requester_travelling: true, traveller_member_ids: ['a'], guest_names: ['Bob'] }) === 3, 'traveller count')

// Time
const req = { id: 'r1', trip_date: '2026-12-10', pickup_time: '13:00:00', trip_type: 'one_way', status: 'open', created_at: '2026-12-09T21:00:00Z' }
ok(tripStart(req).toISOString() === '2026-12-10T02:00:00.000Z', 'pickup to instant in AEDT')
ok(Math.abs(hoursUntilTrip(req, NOW) - 4) < 0.001, 'hours until trip')
ok(!hasPickupPassed(req, NOW), 'pickup not passed')
ok(!isTripOver(req, NOW) && isTripOver({ trip_date: '2026-12-09' }, NOW), 'trip over the day after')

// Legs
const ret = { id: 'r2', trip_type: 'return', return_mode: 'call', status: 'open', out_offer_id: null, back_offer_id: null }
ok(legsFor(ret).join() === 'out,back' && legsFor(req).join() === 'out', 'legs')
ok(normaliseOfferLegs(req, 'back') === 'out' && normaliseOfferLegs(ret, 'x') === 'both', 'offer legs normalised')
ok(offerCoversLeg({ legs: 'both' }, 'back') && !offerCoversLeg({ legs: 'out' }, 'back'), 'offer covers leg')
const o1 = { id: 'o1', helper_id: 'h1', legs: 'out', status: 'offered' }
const o2 = { id: 'o2', helper_id: 'h2', legs: 'both', status: 'offered' }
ok(canAccept(ret, o1, 'back') === "That offer doesn't cover this part of the trip", 'cannot accept out-only for back')
ok(canAccept(ret, o1, 'out') === null, 'accept out-only for out')
const ret2 = { ...ret, out_offer_id: 'o1' }
ok(canAccept(ret2, o2, 'out') === 'Someone is already driving this part of the trip', 'leg already taken')
ok(canAccept(ret2, o2, 'back') === null, 'second helper for the back leg')
ok(openLegs(ret2).join() === 'back' && statusForLegs(ret2) === 'open', 'one leg open')
const ret3 = { ...ret2, back_offer_id: 'o2' }
ok(statusForLegs(ret3) === 'covered', 'both legs covered')
ok(statusForLegs({ ...ret3, status: 'cancelled' }) === 'cancelled', 'cancelled stays cancelled')
ok(legsAssignedTo({ ...ret, out_offer_id: 'o2', back_offer_id: 'o2' }, 'o2').join() === 'out,back', 'same helper both legs')
ok(canAccept({ ...ret, out_offer_id: 'o2' }, { ...o2, status: 'accepted' }, 'back') === null, 'accepted helper can take the other leg too')
ok(canAccept(ret, { ...o1, status: 'withdrawn' }, 'out') === 'That offer is no longer available', 'withdrawn offer')

// Send to everyone (Q1)
const fresh = { ...req, trip_date: '2026-12-20', pickup_time: '10:00', created_at: '2026-12-09T21:00:00Z' }
ok(!canSendToEveryone(fresh, { now: NOW }), 'new request far away: not yet')
ok(canSendToEveryone({ ...fresh, created_at: '2026-12-08T21:00:00Z' }, { now: NOW }), 'after 24 hours: yes')
ok(canSendToEveryone({ ...fresh, trip_date: '2026-12-11' }, { now: NOW }), 'under 48 hours away: straight away')
ok(!canSendToEveryone({ ...fresh, trip_date: '2026-12-11' }, { now: NOW, hasOffer: true }), 'not once there is an offer')
ok(!canSendToEveryone({ ...fresh, trip_date: '2026-12-11', broadcast_at: 'x' }, { now: NOW }), 'only once')
ok(!autoBroadcastDue({ ...fresh, trip_date: '2026-12-11', pickup_time: '10:00' }, { now: NOW }), 'auto: not ticked')
ok(!autoBroadcastDue({ ...fresh, auto_broadcast: true, trip_date: '2026-12-11', pickup_time: '10:00' }, { now: NOW }), 'auto: 25 hours away, not yet')
ok(autoBroadcastDue({ ...fresh, auto_broadcast: true, trip_date: '2026-12-11', pickup_time: '08:00' }, { now: NOW }), 'auto: 23 hours away, due')
ok(!autoBroadcastDue({ ...fresh, auto_broadcast: true, trip_date: '2026-12-11', pickup_time: '08:00' }, { now: NOW, hasOffer: true }), 'auto: not with an offer')
ok(!autoBroadcastDue({ ...fresh, auto_broadcast: true, trip_date: '2026-12-10', pickup_time: '08:00' }, { now: NOW }), 'auto: not after pick-up')

// Changes (Q6)
ok(changedTripFields({ trip_date: '2026-12-12', pickup_time: '09:30:00' }, { trip_date: '2026-12-12', pickup_time: '09:30' }).length === 0, 'time format alone is not a change')
ok(changedTripFields({ pickup_time: '09:30' }, { pickup_time: '10:00' }).join() === 'pickup_time', 'time change detected')
ok(changedTripFields({ notes: 'a' }, { notes: 'b' }).length === 0, 'notes are not a trip change')
ok(changedTripFields({ destination_address: null }, { destination_address: '' }).length === 0, 'blank equals null')

// Contact sharing (Q2)
const reqC = { ...ret, requester_id: 'me', out_offer_id: 'o1' }
const offersC = [{ ...o1, status: 'accepted' }, o2]
ok(canSeeContact({ viewerId: 'me', request: reqC, offers: offersC }), 'requester sees once accepted')
ok(canSeeContact({ viewerId: 'h1', request: reqC, offers: offersC }), 'accepted helper sees')
ok(!canSeeContact({ viewerId: 'h2', request: reqC, offers: offersC }), 'provisional helper does not')
ok(!canSeeContact({ viewerId: 'me', request: { ...reqC, out_offer_id: null }, offers: [o1, o2] }), 'requester sees nothing before acceptance')
ok(!canSeeContact({ viewerId: 'x', request: reqC, offers: offersC }), 'stranger never')
ok(canSeeContact({ viewerId: 'h1', request: reqC, offers: [{ ...o1, status: 'change_pending' }] }), 'still shared while a change is pending')

// Calendar
const reqT = { ...reqC, traveller_member_ids: ['t1'] }
ok(calendarRole(reqT, offersC, 'me') === 'requester', 'requester in calendar')
ok(calendarRole(reqT, offersC, 't1') === 'traveller', 'traveller in calendar')
ok(calendarRole(reqT, offersC, 'h1') === 'driver', 'driver in calendar')
ok(calendarRole(reqT, offersC, 'h2') === null, 'provisional helper not in calendar')
ok(calendarRole({ ...reqT, out_offer_id: null }, [o1], 'me') === null, 'nothing accepted: not in calendar')
ok(calendarRole({ ...reqT, status: 'cancelled' }, offersC, 'me') === null, 'cancelled: not in calendar')
ok(calendarTitle({ destination_public: 'Airport' }, 'driver') === 'Driving: Airport', 'driver title')
ok(calendarTitle({ destination_public: 'Airport' }, 'requester') === 'Lift: Airport', 'traveller title')

// Labels
ok(fmtWait(120) === '2 hours' && fmtWait(90) === '1 hr 30 min' && fmtWait(45) === '45 min', 'wait labels')
ok(tripTypeLabel({ trip_type: 'one_way' }) === 'One way', 'one way label')
ok(tripTypeLabel({ trip_type: 'return', return_mode: 'call' }).includes('call'), 'call label')
ok(tripTypeLabel({ trip_type: 'return', return_mode: 'wait', wait_minutes: 60 }) === 'Return — wait about 1 hour', 'wait label')
ok(mobilityLabels({ mobility: ['walker'], mobility_other: 'Oxygen' }).join() === 'Walker,Oxygen', 'mobility labels')
ok(tripStateLine(reqC, [{ ...o1, status: 'change_pending' }]) === 'Change waiting for driver', 'state: change pending')
ok(tripStateLine(reqC, offersC) === 'Still needs a driver back', 'state: back leg open')
ok(tripStateLine({ ...ret, requester_id: 'me' }, []) === 'Waiting for a driver', 'state: waiting')
ok(MESSAGES.newRequest('Jan', { destination_public: 'Airport', trip_date: '2026-12-12', pickup_time: '09:30' }).includes('Sat, 12 Dec · 9:30am'), 'message date format')

// Away + sorting
ok(isAway('2026-12-10', NOW) && !isAway('2026-12-09', NOW) && !isAway(null, NOW), 'away until date inclusive')
ok(sortBySoonest([{ trip_date: '2026-12-12', pickup_time: '10:00' }, { trip_date: '2026-12-12', pickup_time: '08:00' }, { trip_date: '2026-12-11', pickup_time: '23:00' }])
  .map(r => r.pickup_time).join() === '23:00,08:00,10:00', 'soonest first')

console.log(`transport: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
