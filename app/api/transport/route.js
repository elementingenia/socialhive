// Transport Needs (Iain, 2026-12-10,
// Element_Happenings_Transport_Needs_Scope_Answered).
//
// GET /api/transport?view=
//   open      (default) outstanding requests anyone can offer on
//   mine      my requests, and trips I've offered on or am driving
//   summary   for the Home tile: can I use it, how many are open
//   calendar  my accepted trips between ?from and ?to (Calendar)
//   people    residents for the "who is travelling" step
//   one       ?id= one request (the sheet)
// POST /api/transport  { action, ... }
//   create / edit / cancel / send_everyone          -- the requester
//   offer / withdraw / change_response              -- a helper
//   accept                                          -- the requester
//   away                                            -- a helper pausing alerts
//   mode                                            -- admin: Off / Admins / Everyone
//
// Rules in lib/transport.js. Everything is service role; the browser never
// reads these tables directly. Contact details only ever leave the server
// for the requester and a driver they accepted (scope Q2).
import { NextResponse } from "next/server"
import { supabaseAdmin as supa } from "@/lib/supabaseAdmin"
import { resolveMemberName } from "@/lib/memberName"
import { sydneyTodayStr } from "@/lib/date"
import {
  TRANSPORT_HUB_TYPE, TRANSPORT_MODES, OFFER_NOTE_MAX, LIVE_OFFER_STATUSES, ACCEPTED_STATUSES,
  canUseTransport, validateRequest, normaliseOfferLegs, canAccept, legsFor, legOfferId,
  legsAssignedTo, statusForLegs, canSendToEveryone, changedTripFields, hasPickupPassed,
  isTripOver, sortBySoonest, cleanText, calendarTitle, tripStateLine, legLabel, MESSAGES,
} from "@/lib/transport"
import {
  REQUEST_COLS, loadTransportMode, transportViewer, membersById, contactsById, loadRequest,
  loadOffers, loadOffer, helperRecipients, helperCount, notifyMany, pushUrl, requesterName,
  broadcastRequest, sweepTransport, serializeRequest, noLoginResidents, calendarTrips,
} from "@/lib/transportServer"
import { notify } from "@/lib/notify"

export const dynamic = "force-dynamic"

const json = (body, status = 200) => NextResponse.json(body, { status })

async function peopleFor(requests, offers) {
  const memberIds = [
    ...requests.map(r => r.requester_id),
    ...requests.flatMap(r => r.traveller_member_ids || []),
    ...offers.map(o => o.helper_id),
  ]
  const [people, contacts] = await Promise.all([
    membersById(memberIds),
    contactsById(requests.flatMap(r => r.traveller_contact_ids || [])),
  ])
  return { people, contacts }
}

export async function GET(req) {
  const [v, mode] = await Promise.all([transportViewer(req), loadTransportMode()])
  if (v.error) return json({ error: v.error }, v.status)
  const { me } = v
  const isAdmin = !!me.is_admin
  const canUse = canUseTransport(mode, { isAdmin })
  const params = new URL(req.url).searchParams
  const view = params.get("view") || "open"

  if (view === "mode") return json({ mode, isAdmin })
  if (!canUse) return json({ mode, canUse: false, isAdmin })

  // Housekeeping is cheap; running it on page loads keeps the automatic
  // "send to everyone" close to on time (crons on this plan run daily).
  const sweep = sweepTransport({ mode }).catch(() => {})

  // Home waits on this one, so the count runs alongside the housekeeping. It
  // skips trips whose pickup has passed, so it doesn't need them closed first.
  if (view === "summary") {
    const [{ data }] = await Promise.all([
      supa.from("transport_requests").select("id, trip_date, pickup_time, status").eq("status", "open"),
      sweep,
    ])
    const openCount = (data || []).filter(r => !hasPickupPassed(r)).length
    return json({ mode, canUse, openCount })
  }
  await sweep

  if (view === "calendar") {
    const list = await calendarTrips(me, { from: params.get("from"), to: params.get("to") })
    return json({
      trips: list.map(({ request: r, offers, role }) => ({
        id: `trip-${r.id}`,
        trip_id: r.id,
        is_trip: true,
        hub_type: "transport",
        title: calendarTitle(r, role),
        event_date: r.trip_date,
        event_time: String(r.pickup_time || "").slice(0, 5),
        trip_line: tripStateLine(r, offers),
        role,
      })),
    })
  }

  if (view === "people") {
    const [{ data: members }, contacts] = await Promise.all([
      supa.from("members").select("id, name, display_name, hide_name, house_number").eq("status", "active").eq("is_test", false),
      noLoginResidents(),
    ])
    // Same rule as every resident picker: a Private resident can't be named
    // on someone else's request (Iain, 2026-10-03).
    const list = [
      ...(members || []).filter(m => m.id !== me.id && !m.hide_name)
        .map(m => ({ id: m.id, type: "member", name: m.display_name || m.name, house_number: m.house_number || null })),
      ...contacts.map(c => ({ id: c.id, type: "contact", name: c.name, house_number: c.house_number || null, no_app: true })),
    ].sort((a, b) => (a.name || "").localeCompare(b.name || ""))
    return json({ people: list })
  }

  if (view === "one") {
    const r = await loadRequest(params.get("id"))
    if (!r) return json({ error: "That request isn't available any more." }, 404)
    const offers = await loadOffers([r.id])
    const involved = r.requester_id === me.id || offers.some(o => o.helper_id === me.id) || (r.traveller_member_ids || []).includes(me.id)
    if (!involved && (r.status !== "open" || isTripOver(r))) return json({ error: "That request isn't available any more." }, 404)
    const { people, contacts } = await peopleFor([r], offers)
    return json({ request: serializeRequest(r, { offers, people, contacts, me, isAdmin }) })
  }

  if (view === "mine") {
    const today = sydneyTodayStr()
    const [{ data: mineReqs }, { data: myOfferRows }, { data: travelling }] = await Promise.all([
      supa.from("transport_requests").select(REQUEST_COLS).eq("requester_id", me.id).neq("status", "cancelled").gte("trip_date", today),
      supa.from("transport_offers").select("request_id").eq("helper_id", me.id).in("status", LIVE_OFFER_STATUSES),
      supa.from("transport_requests").select(REQUEST_COLS).contains("traveller_member_ids", [me.id]).in("status", ["open", "covered"]).gte("trip_date", today),
    ])
    const offerReqIds = [...new Set((myOfferRows || []).map(o => o.request_id))]
    const { data: offeredReqs } = offerReqIds.length
      ? await supa.from("transport_requests").select(REQUEST_COLS).in("id", offerReqIds).in("status", ["open", "covered"]).gte("trip_date", today)
      : { data: [] }
    const all = [...(mineReqs || []), ...(offeredReqs || []), ...(travelling || [])]
    const offers = await loadOffers(all.map(r => r.id))
    const { people, contacts } = await peopleFor(all, offers)
    const ser = r => serializeRequest(r, { offers, people, contacts, me, isAdmin })
    const { data: away } = await supa.from("transport_helper_away").select("until_date").eq("member_id", me.id).maybeSingle()
    return json({
      mode, canUse, isAdmin,
      requests: sortBySoonest(mineReqs || []).map(ser),
      offers: sortBySoonest(offeredReqs || []).map(ser),
      travelling: sortBySoonest((travelling || []).filter(r => r.requester_id !== me.id)).map(ser),
      away_until: away?.until_date || null,
    })
  }

  // Default: outstanding requests.
  const { data: open } = await supa.from("transport_requests").select(REQUEST_COLS).eq("status", "open").gte("trip_date", sydneyTodayStr())
  const list = sortBySoonest((open || []).filter(r => !hasPickupPassed(r)))
  const offers = await loadOffers(list.map(r => r.id))
  const { people, contacts } = await peopleFor(list, offers)
  const [{ data: away }, { data: follow }, count] = await Promise.all([
    supa.from("transport_helper_away").select("until_date").eq("member_id", me.id).maybeSingle(),
    supa.from("hub_followers").select("member_id").eq("hub_type", "transport_helpers").eq("member_id", me.id).maybeSingle(),
    helperCount(),
  ])
  return json({
    mode, canUse, isAdmin,
    me: { id: me.id, is_helper: !!follow, away_until: away?.until_date || null },
    helper_count: count,
    requests: list.map(r => serializeRequest(r, { offers, people, contacts, me, isAdmin })),
  })
}

export async function POST(req) {
  const v = await transportViewer(req)
  if (v.error) return json({ error: v.error }, v.status)
  const { me } = v
  const isAdmin = !!me.is_admin
  const body = await req.json().catch(() => ({}))
  const action = body.action
  const mode = await loadTransportMode()

  if (action === "mode") {
    if (!isAdmin) return json({ error: "Admins only" }, 403)
    if (!TRANSPORT_MODES.includes(body.mode)) return json({ error: "mode must be off, admins or everyone" }, 400)
    const { error } = await supa.from("hub_settings")
      .upsert({ hub_type: TRANSPORT_HUB_TYPE, transport_mode: body.mode, updated_at: new Date().toISOString(), updated_by: me.id }, { onConflict: "hub_type" })
    if (error) return json({ error: error.message }, 500)
    return json({ ok: true, mode: body.mode })
  }

  if (!canUseTransport(mode, { isAdmin })) return json({ error: "Transport Needs isn't switched on." }, 403)
  const meName = me.display_name || me.name || "A resident"

  if (action === "away") {
    const until = String(body.until || "").slice(0, 10)
    if (!until) {
      await supa.from("transport_helper_away").delete().eq("member_id", me.id)
      return json({ ok: true, away_until: null })
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(until) || until < sydneyTodayStr()) return json({ error: "Choose a date from today on" }, 400)
    const { error } = await supa.from("transport_helper_away")
      .upsert({ member_id: me.id, until_date: until, updated_at: new Date().toISOString() }, { onConflict: "member_id" })
    if (error) return json({ error: error.message }, 500)
    return json({ ok: true, away_until: until })
  }

  // ── Requester ─────────────────────────────────────────────────────────────
  if (action === "create") {
    const check = validateRequest(body)
    if (!check.ok) return json({ error: Object.values(check.errors)[0], errors: check.errors }, 400)
    const ok = await travellersAllowed(check.value, me)
    if (ok !== true) return json({ error: ok }, 400)
    const { data: row, error } = await supa.from("transport_requests")
      .insert({ ...check.value, requester_id: me.id }).select(REQUEST_COLS).single()
    if (error) return json({ error: error.message }, 500)
    const ids = await helperRecipients({ mode, excludeIds: [me.id] })
    await notifyMany(ids, "transport_request_new", MESSAGES.newRequest(requesterName({ [me.id]: me }, row), row), pushUrl(row.id), me.id)
    return json({ ok: true, id: row.id, notified: ids.length })
  }

  if (["edit", "cancel", "send_everyone"].includes(action)) {
    const r = await loadRequest(body.id)
    if (!r) return json({ error: "Not found" }, 404)
    if (r.requester_id !== me.id && !isAdmin) return json({ error: "Only the person who asked can change this" }, 403)
    if (r.status === "cancelled" || r.status === "closed") return json({ error: "This request is no longer open" }, 409)
    const offers = await loadOffers([r.id])
    const accepted = offers.filter(o => ACCEPTED_STATUSES.includes(o.status) && legsAssignedTo(r, o.id).length)
    const provisional = offers.filter(o => o.status === "offered")

    if (action === "cancel") {
      const now = new Date().toISOString()
      await supa.from("transport_requests").update({ status: "cancelled", updated_at: now }).eq("id", r.id)
      await supa.from("transport_offers").update({ status: "cancelled", updated_at: now })
        .eq("request_id", r.id).in("status", LIVE_OFFER_STATUSES)
      await notifyMany(accepted.map(o => o.helper_id), "transport_cancelled", MESSAGES.cancelled(meName, r), "/transport/mine", me.id)
      await notifyMany(provisional.map(o => o.helper_id), "transport_not_needed", MESSAGES.notNeeded(r), "/transport", me.id)
      return json({ ok: true })
    }

    if (action === "send_everyone") {
      const live = offers.filter(o => LIVE_OFFER_STATUSES.includes(o.status))
      if (!canSendToEveryone(r, { hasOffer: live.length > 0 })) return json({ error: "You can't send this to everyone yet" }, 409)
      const n = await broadcastRequest(r, { mode })
      return json({ ok: true, notified: n })
    }

    // edit
    const check = validateRequest({ ...r, ...body, pickup_time: body.pickup_time ?? String(r.pickup_time).slice(0, 5) })
    if (!check.ok) return json({ error: Object.values(check.errors)[0], errors: check.errors }, 400)
    const ok = await travellersAllowed(check.value, me, r)
    if (ok !== true) return json({ error: ok }, 400)
    const next = { ...check.value }
    // A one-way trip has no trip back: drop that leg if it was turned off.
    const dropBack = next.trip_type === "one_way" && r.back_offer_id
    if (dropBack) next.back_offer_id = null
    const changed = changedTripFields(r, next)
    const updated = { ...r, ...next }
    next.status = statusForLegs(updated)
    next.updated_at = new Date().toISOString()
    const { error } = await supa.from("transport_requests").update(next).eq("id", r.id)
    if (error) return json({ error: error.message }, 500)

    if (dropBack) {
      const backOffer = offers.find(o => o.id === r.back_offer_id)
      if (backOffer && !legsAssignedTo({ ...updated, ...next }, backOffer.id).length) {
        await supa.from("transport_offers").update({ status: "not_needed", updated_at: next.updated_at }).eq("id", backOffer.id)
        await notify(backOffer.helper_id, null, "transport_not_needed", MESSAGES.notNeeded(updated), "/transport/mine", me.id)
      }
    }
    const stillAccepted = accepted.filter(o => legsAssignedTo({ ...updated, ...next }, o.id).length)
    if (changed.length && stillAccepted.length) {
      // Q6: the agreement stays; each driver is asked to say yes or no.
      await supa.from("transport_offers").update({ status: "change_pending", updated_at: next.updated_at }).in("id", stillAccepted.map(o => o.id))
      await notifyMany(stillAccepted.map(o => o.helper_id), "transport_changed", MESSAGES.changed(meName, updated), "/transport/mine", me.id)
    } else if (stillAccepted.length) {
      await notifyMany(stillAccepted.map(o => o.helper_id), "transport_details_updated", MESSAGES.detailsUpdated(meName, updated), "/transport/mine", me.id)
    }
    return json({ ok: true, changed, drivers_asked: changed.length ? stillAccepted.length : 0 })
  }

  if (action === "accept") {
    const offer = await loadOffer(body.offer_id)
    const r = offer ? await loadRequest(offer.request_id) : null
    if (!offer || !r) return json({ error: "Not found" }, 404)
    if (r.requester_id !== me.id && !isAdmin) return json({ error: "Only the person who asked can accept" }, 403)
    const legs = body.leg === "both" ? legsFor(r) : [body.leg || "out"]
    for (const leg of legs) {
      const why = canAccept(r, offer, leg)
      if (why) return json({ error: why }, 409)
    }
    const patch = {}
    for (const leg of legs) patch[leg === "back" ? "back_offer_id" : "out_offer_id"] = offer.id
    const updated = { ...r, ...patch }
    patch.status = statusForLegs(updated)
    patch.updated_at = new Date().toISOString()
    // Only take the leg if nobody else took it meanwhile.
    let q = supa.from("transport_requests").update(patch).eq("id", r.id)
    for (const leg of legs) q = q.is(leg === "back" ? "back_offer_id" : "out_offer_id", null)
    const { data: done, error } = await q.select("id")
    if (error) return json({ error: error.message }, 500)
    if (!done?.length) return json({ error: "Someone is already driving this part of the trip" }, 409)
    if (offer.status === "offered") await supa.from("transport_offers").update({ status: "accepted", updated_at: patch.updated_at }).eq("id", offer.id)
    const legText = r.trip_type === "return" ? legs.map(legLabel).join(" and ").toLowerCase() : ""
    await notify(offer.helper_id, null, "transport_offer_accepted", MESSAGES.accepted(meName, r, legText), "/transport/mine", me.id)
    if (patch.status === "covered") {
      const offers = await loadOffers([r.id])
      const leftOver = offers.filter(o => o.status === "offered" && !legsAssignedTo(updated, o.id).length)
      if (leftOver.length) {
        await supa.from("transport_offers").update({ status: "not_needed", updated_at: patch.updated_at }).in("id", leftOver.map(o => o.id))
        await notifyMany(leftOver.map(o => o.helper_id), "transport_not_needed", MESSAGES.notNeeded(r), "/transport", me.id)
      }
    }
    return json({ ok: true, status: patch.status })
  }

  // ── Helper ────────────────────────────────────────────────────────────────
  if (action === "offer") {
    const r = await loadRequest(body.id)
    if (!r) return json({ error: "Not found" }, 404)
    if (r.requester_id === me.id) return json({ error: "You can't offer on your own request" }, 400)
    if (r.status !== "open" || hasPickupPassed(r)) return json({ error: "This request is no longer open" }, 409)
    const legs = normaliseOfferLegs(r, body.legs)
    if (!legsFor(r).some(l => !legOfferId(r, l) && (legs === "both" || legs === l))) {
      return json({ error: "That part of the trip already has a driver" }, 409)
    }
    const note = cleanText(body.note, OFFER_NOTE_MAX) || null
    const { data: row, error } = await supa.from("transport_offers")
      .insert({ request_id: r.id, helper_id: me.id, legs, note }).select("id").single()
    if (error) {
      if (error.code === "23505") return json({ error: "You've already offered on this one" }, 409)
      return json({ error: error.message }, 500)
    }
    await notify(r.requester_id, null, "transport_offer", MESSAGES.offer(meName, r, legs), pushUrl(r.id), me.id)
    return json({ ok: true, id: row.id })
  }

  if (action === "withdraw" || action === "change_response") {
    const offer = await loadOffer(body.offer_id)
    const r = offer ? await loadRequest(offer.request_id) : null
    if (!offer || !r) return json({ error: "Not found" }, 404)
    if (offer.helper_id !== me.id) return json({ error: "That isn't your offer" }, 403)
    const now = new Date().toISOString()

    if (action === "change_response" && body.accept) {
      if (offer.status !== "change_pending") return json({ error: "There's no change waiting" }, 409)
      await supa.from("transport_offers").update({ status: "accepted", updated_at: now }).eq("id", offer.id)
      await notify(r.requester_id, null, "transport_change_accepted", MESSAGES.changeAccepted(meName, r), "/transport/mine", me.id)
      return json({ ok: true })
    }
    if (action === "change_response" && offer.status !== "change_pending") return json({ error: "There's no change waiting" }, 409)
    if (action === "withdraw" && !LIVE_OFFER_STATUSES.includes(offer.status)) return json({ error: "That offer has already ended" }, 409)

    const wasAssigned = legsAssignedTo(r, offer.id)
    await supa.from("transport_offers")
      .update({ status: action === "withdraw" ? "withdrawn" : "declined_change", updated_at: now }).eq("id", offer.id)
    if (wasAssigned.length && r.status !== "cancelled" && r.status !== "closed") {
      const patch = {}
      for (const leg of wasAssigned) patch[leg === "back" ? "back_offer_id" : "out_offer_id"] = null
      patch.status = statusForLegs({ ...r, ...patch })
      patch.updated_at = now
      await supa.from("transport_requests").update(patch).eq("id", r.id)
      const msg = action === "withdraw" ? MESSAGES.offerWithdrawn(meName, r) : MESSAGES.changeDeclined(meName, r)
      await notify(r.requester_id, null, action === "withdraw" ? "transport_offer_withdrawn" : "transport_change_declined", msg, pushUrl(r.id), me.id)
      // Tell anyone who offered before that it needs a driver again.
      const others = (await loadOffers([r.id])).filter(o => o.helper_id !== me.id && o.status === "not_needed")
      await notifyMany(others.map(o => o.helper_id), "transport_reopened", MESSAGES.reopened(r), pushUrl(r.id), me.id)
    } else if (r.status === "open" || r.status === "covered") {
      await notify(r.requester_id, null, "transport_offer_withdrawn", MESSAGES.offerWithdrawn(meName, r), pushUrl(r.id), me.id)
    }
    return json({ ok: true })
  }

  return json({ error: "Unknown action" }, 400)
}

// Named residents must be real, active, and not Private (a Private resident
// can't be named by someone else); contacts must be Contacts-only residents.
async function travellersAllowed(value, me, existing = null) {
  const memberIds = value.traveller_member_ids.filter(id => id !== me.id)
  const keep = new Set(existing?.traveller_member_ids || [])
  if (memberIds.length) {
    const { data } = await supa.from("members").select("id, hide_name, status, is_test").in("id", memberIds)
    const byId = Object.fromEntries((data || []).map(m => [m.id, m]))
    for (const id of memberIds) {
      const m = byId[id]
      if (!m || m.status !== "active" || m.is_test) return "One of the residents you named can't be found"
      if (m.hide_name && !keep.has(id)) return "A resident set to Private can't be added by someone else"
    }
  }
  value.traveller_member_ids = memberIds
  if (value.traveller_contact_ids.length) {
    const allowed = new Set((await noLoginResidents()).map(c => c.id))
    const keepC = new Set(existing?.traveller_contact_ids || [])
    if (value.traveller_contact_ids.some(id => !allowed.has(id) && !keepC.has(id))) return "One of the residents you named can't be found"
  }
  return true
}
