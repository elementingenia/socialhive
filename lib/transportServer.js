// Transport Needs -- server helpers (service role). Rules live in
// lib/transport.js; this file only loads, shapes and saves.
import { supabaseAdmin as supa } from "@/lib/supabaseAdmin"
import { notify } from "@/lib/notify"
import { resolveMemberName } from "@/lib/memberName"
import { withStreetNames } from "@/lib/streetsServer"
import { formatAddress } from "@/lib/address"
import { isBuiltInCategory } from "@/lib/contactCategories"
import {
  TRANSPORT_HUB_TYPE, HELPERS_HUB_TYPE, LIVE_OFFER_STATUSES, ACCEPTED_STATUSES,
  normaliseMode, canUseTransport, legsFor, legOfferId, legsAssignedTo, openLegs,
  canSeeContact, canSendToEveryone, autoBroadcastDue, calendarRole, isAway,
  hasPickupPassed, isTripOver, travellerCount, MESSAGES, tripStateLine,
} from "@/lib/transport"

export const REQUEST_COLS = "id, requester_id, requester_travelling, traveller_member_ids, traveller_contact_ids, guest_names, bags, mobility, mobility_other, destination_public, destination_address, trip_date, pickup_time, trip_type, return_mode, wait_minutes, fuel_contribution, auto_broadcast, broadcast_at, notes, status, out_offer_id, back_offer_id, created_at, updated_at"
export const OFFER_COLS = "id, request_id, helper_id, legs, note, status, created_at, updated_at"
const MEMBER_COLS = "id, name, display_name, hide_name, is_admin, is_test, status, phone, email, house_number, street_id, avatar_url"

export async function loadTransportMode() {
  const { data } = await supa.from("hub_settings").select("transport_mode").eq("hub_type", TRANSPORT_HUB_TYPE).maybeSingle()
  return normaliseMode(data?.transport_mode)
}

// The caller, with the fields this feature needs.
export async function transportViewer(req) {
  const token = (req.headers.get("authorization") || "").replace("Bearer ", "")
  if (!token) return { error: "Unauthenticated", status: 401 }
  const { data: { user }, error } = await supa.auth.getUser(token)
  if (error || !user) return { error: "Unauthenticated", status: 401 }
  const { data: me } = await supa.from("members").select(MEMBER_COLS).eq("auth_id", user.id).maybeSingle()
  if (!me) return { error: "Member not found", status: 403 }
  return { me }
}

export async function membersById(ids) {
  const uniq = [...new Set((ids || []).filter(Boolean))]
  if (!uniq.length) return {}
  const { data } = await supa.from("members").select(MEMBER_COLS).in("id", uniq)
  const rows = await withStreetNames(supa, data || [])
  return Object.fromEntries(rows.map(m => [m.id, m]))
}

export async function contactsById(ids) {
  const uniq = [...new Set((ids || []).filter(Boolean))]
  if (!uniq.length) return {}
  const { data } = await supa.from("contacts").select("id, name, phone, email, house_number, street_id").in("id", uniq)
  const rows = await withStreetNames(supa, data || [])
  return Object.fromEntries(rows.map(c => [c.id, c]))
}

export async function loadRequest(id) {
  if (!id) return null
  const { data } = await supa.from("transport_requests").select(REQUEST_COLS).eq("id", id).maybeSingle()
  return data || null
}

export async function loadOffers(requestIds) {
  const ids = [...new Set((requestIds || []).filter(Boolean))]
  if (!ids.length) return []
  const { data } = await supa.from("transport_offers").select(OFFER_COLS).in("request_id", ids).order("created_at")
  return data || []
}

export async function loadOffer(id) {
  if (!id) return null
  const { data } = await supa.from("transport_offers").select(OFFER_COLS).eq("id", id).maybeSingle()
  return data || null
}

// Helpers who should hear about a new request: joined, not paused, able to
// use the feature under the current switch, not the requester.
export async function helperRecipients({ mode, excludeIds = [] }) {
  const { data: followers } = await supa.from("hub_followers").select("member_id").eq("hub_type", HELPERS_HUB_TYPE)
  const ids = (followers || []).map(f => f.member_id).filter(id => !excludeIds.includes(id))
  if (!ids.length) return []
  const [{ data: people }, { data: away }] = await Promise.all([
    supa.from("members").select("id, is_admin, is_test, status").in("id", ids),
    supa.from("transport_helper_away").select("member_id, until_date").in("member_id", ids),
  ])
  const awayMap = Object.fromEntries((away || []).map(a => [a.member_id, a.until_date]))
  return (people || [])
    .filter(m => m.status === "active" && !m.is_test && !isAway(awayMap[m.id]) && canUseTransport(mode, { isAdmin: m.is_admin }))
    .map(m => m.id)
}

export async function helperCount() {
  const { count } = await supa.from("hub_followers").select("member_id", { count: "exact", head: true }).eq("hub_type", HELPERS_HUB_TYPE)
  return count || 0
}

export async function everyoneRecipients({ mode, excludeIds = [] }) {
  const { data } = await supa.from("members").select("id, is_admin").eq("status", "active").eq("is_test", false)
  return (data || []).filter(m => !excludeIds.includes(m.id) && canUseTransport(mode, { isAdmin: m.is_admin })).map(m => m.id)
}

export function pushUrl(requestId) {
  return `/transport?request=${requestId}`
}

export async function notifyMany(ids, type, message, url, actorId) {
  await Promise.all([...new Set(ids)].map(id => notify(id, null, type, message, url, actorId)))
}

export function requesterName(people, request, viewerId = null) {
  return resolveMemberName(people[request.requester_id], { viewerId: null, canManage: false }) || "A resident"
}

// Send a request to everyone (by hand or automatically). Once only.
export async function broadcastRequest(request, { mode }) {
  const { data: claimed } = await supa.from("transport_requests")
    .update({ broadcast_at: new Date().toISOString() })
    .eq("id", request.id).is("broadcast_at", null).select("id")
  if (!claimed?.length) return 0 // someone else already sent it
  const offers = await loadOffers([request.id])
  const exclude = [request.requester_id, ...offers.filter(o => LIVE_OFFER_STATUSES.includes(o.status)).map(o => o.helper_id)]
  const ids = await everyoneRecipients({ mode, excludeIds: exclude })
  const people = await membersById([request.requester_id])
  await notifyMany(ids, "transport_broadcast", MESSAGES.broadcast(requesterName(people, request), request), pushUrl(request.id), request.requester_id)
  return ids.length
}

// Housekeeping, run on page loads and by the daily cron: close trips whose
// day is over, and send any automatic "send to everyone" that is now due.
export async function sweepTransport({ now = new Date(), dryRun = false, mode: knownMode } = {}) {
  const mode = knownMode ?? await loadTransportMode()
  const { data: live } = await supa.from("transport_requests").select(REQUEST_COLS).in("status", ["open", "covered"])
  const list = live || []
  const over = list.filter(r => isTripOver(r, now))
  const candidates = list.filter(r => !isTripOver(r, now) && r.auto_broadcast && !r.broadcast_at && r.status === "open")
  const offers = await loadOffers(candidates.map(r => r.id))
  const due = candidates.filter(r => autoBroadcastDue(r, {
    now, hasOffer: offers.some(o => o.request_id === r.id && LIVE_OFFER_STATUSES.includes(o.status)),
  }))
  if (dryRun || mode === "off") return { closed: dryRun ? over.length : 0, broadcast: dryRun ? due.length : 0, dryRun, mode }
  if (over.length) {
    await supa.from("transport_requests").update({ status: "closed", updated_at: now.toISOString() }).in("id", over.map(r => r.id))
  }
  for (const r of due) await broadcastRequest(r, { mode })
  return { closed: over.length, broadcast: due.length, mode }
}

// Shape one request for one viewer: only what they may see.
export function serializeRequest(request, { offers = [], people = {}, contacts = {}, me, isAdmin, now = new Date() }) {
  const mine = request.requester_id === me.id
  const reqOffers = offers.filter(o => o.request_id === request.id)
  const myOffer = reqOffers.find(o => o.helper_id === me.id && LIVE_OFFER_STATUSES.includes(o.status)) || null
  const pairOk = canSeeContact({ viewerId: me.id, request, offers: reqOffers })
  const isTraveller = (request.traveller_member_ids || []).includes(me.id)
  const seeDetail = mine || pairOk || isTraveller
  const requester = people[request.requester_id]
  const liveOffers = reqOffers.filter(o => LIVE_OFFER_STATUSES.includes(o.status))

  const out = {
    id: request.id,
    status: request.status,
    mine,
    requester_name: mine ? "You" : (pairOk && requester ? (requester.display_name || requester.name) : resolveMemberName(requester, { viewerId: me.id, canManage: isAdmin })),
    requester_avatar: requester && !requester.hide_name ? (requester.avatar_url || null) : null,
    requester_initials_name: requester?.hide_name && !pairOk && !mine && !isAdmin ? "Resident" : (requester?.display_name || requester?.name || "Resident"),
    destination_public: request.destination_public,
    trip_date: request.trip_date,
    pickup_time: String(request.pickup_time || "").slice(0, 5),
    trip_type: request.trip_type,
    return_mode: request.return_mode,
    wait_minutes: request.wait_minutes,
    bags: request.bags,
    mobility: request.mobility || [],
    mobility_other: request.mobility_other,
    fuel_contribution: request.fuel_contribution,
    notes: request.notes,
    passengers: travellerCount(request),
    open_legs: openLegs(request),
    legs: legsFor(request),
    offer_count: liveOffers.length,
    pickup_passed: hasPickupPassed(request, now),
    state_line: tripStateLine(request, reqOffers),
    my_offer: myOffer ? {
      id: myOffer.id, legs: myOffer.legs, note: myOffer.note, status: myOffer.status,
      assigned_legs: legsAssignedTo(request, myOffer.id),
    } : null,
  }

  if (seeDetail) {
    out.destination_address = request.destination_address
    out.travellers = [
      ...(request.requester_travelling ? [mine ? "You" : (requester?.display_name || requester?.name || "Requester")] : []),
      ...(request.traveller_member_ids || []).map(id => id === me.id ? "You" : (people[id]?.display_name || people[id]?.name || "Resident")),
      ...(request.traveller_contact_ids || []).map(id => contacts[id]?.name || "Resident"),
      ...(request.guest_names || []),
    ]
  }

  if (pairOk && !mine && requester) {
    out.contact = {
      name: requester.display_name || requester.name,
      phone: requester.phone || null,
      email: requester.email || null,
      address: formatAddress(requester.house_number, requester.street_name) || null,
    }
  }

  if (mine) {
    out.auto_broadcast = request.auto_broadcast
    out.broadcast_at = request.broadcast_at
    out.can_send_everyone = canSendToEveryone(request, { now, hasOffer: liveOffers.length > 0 })
    out.requester_travelling = request.requester_travelling
    out.traveller_member_ids = request.traveller_member_ids || []
    out.traveller_contact_ids = request.traveller_contact_ids || []
    out.guest_names = request.guest_names || []
    out.offers = liveOffers.map(o => {
      const h = people[o.helper_id]
      const assigned = legsAssignedTo(request, o.id)
      const accepted = assigned.length > 0 && ACCEPTED_STATUSES.includes(o.status)
      return {
        id: o.id, legs: o.legs, note: o.note, status: o.status, assigned_legs: assigned,
        name: accepted ? (h?.display_name || h?.name || "Resident") : resolveMemberName(h, { viewerId: me.id, canManage: isAdmin }),
        avatar: h && !h.hide_name ? (h.avatar_url || null) : null,
        contact: accepted ? { phone: h?.phone || null, email: h?.email || null } : null,
      }
    })
  }
  return out
}

// Contacts-only residents (no app login) the requester can ask on behalf of.
export async function noLoginResidents() {
  const { data: cats } = await supa.from("contact_categories").select("id, name")
  const residentsId = (cats || []).find(c => isBuiltInCategory(c.name))?.id
  if (!residentsId) return []
  const { data: links } = await supa.from("contact_category_members").select("contact_id").eq("category_id", residentsId)
  const ids = (links || []).map(l => l.contact_id)
  if (!ids.length) return []
  const { data } = await supa.from("contacts").select("id, name, house_number, street_id, active, member_id")
    .in("id", ids).is("member_id", null).eq("active", true)
  return withStreetNames(supa, data || [])
}

// Calendar entries for one person (Iain, 2026-12-09): only trips they are
// part of, once a driver has been accepted.
export async function calendarTrips(me, { from, to }) {
  const [{ data: asRequester }, { data: asTraveller }, { data: myOffers }] = await Promise.all([
    supa.from("transport_requests").select(REQUEST_COLS).eq("requester_id", me.id).in("status", ["open", "covered"]),
    supa.from("transport_requests").select(REQUEST_COLS).contains("traveller_member_ids", [me.id]).in("status", ["open", "covered"]),
    supa.from("transport_offers").select("request_id").eq("helper_id", me.id).in("status", ACCEPTED_STATUSES),
  ])
  const drivingIds = (myOffers || []).map(o => o.request_id)
  const { data: asDriver } = drivingIds.length
    ? await supa.from("transport_requests").select(REQUEST_COLS).in("id", drivingIds).in("status", ["open", "covered"])
    : { data: [] }
  const byId = new Map()
  for (const r of [...(asRequester || []), ...(asTraveller || []), ...(asDriver || [])]) byId.set(r.id, r)
  const list = [...byId.values()].filter(r => (!from || r.trip_date >= from) && (!to || r.trip_date <= to))
  const offers = await loadOffers(list.map(r => r.id))
  return list.map(r => ({ request: r, offers: offers.filter(o => o.request_id === r.id), role: calendarRole(r, offers.filter(o => o.request_id === r.id), me.id) }))
    .filter(x => x.role)
}

export { legOfferId }
