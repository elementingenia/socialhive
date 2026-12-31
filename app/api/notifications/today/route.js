import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { NextResponse } from "next/server"
import { confirmedSeats, wantsPopup, TODAY_TYPE, DAY_BEFORE_TYPE } from "@/lib/eventReminders"
import { eventDeepLinkFor } from "@/lib/eventNav"
import { resolveMemberName } from "@/lib/memberName"

export const dynamic = "force-dynamic"

// GET -- what the "It's today" popup should show for the signed-in resident:
// their unread event_today notifications, for events still to come today that
// they still have a confirmed seat on (they may have cancelled since 7am).
// The popup clears each one through the existing PATCH /api/notifications.
export async function GET(req) {
  const token = req.headers.get("Authorization")?.replace("Bearer ", "")
  if (!token) return NextResponse.json({ error: "Unauthorised" }, { status: 401 })
  const { data: { user }, error: authErr } = await supabaseAdmin.auth.getUser(token)
  if (authErr || !user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 })
  const { data: member } = await supabaseAdmin.from("members").select("id, is_test").eq("auth_id", user.id).single()
  if (!member) return NextResponse.json({ error: "Unauthorised" }, { status: 401 })
  // Never for the test account: it would cover the screen in the daily checks.
  if (member.is_test) return NextResponse.json([])

  const { data: rows, error } = await supabaseAdmin
    .from("notifications")
    .select("id, type, read_at, event_id, events(id, title, event_date, event_time, location, archived, hub_type, club_id, club:clubs!club_id(slug))")
    .eq("member_id", member.id).in("type", [TODAY_TYPE, DAY_BEFORE_TYPE]).is("read_at", null)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const now = new Date()
  const waiting = (rows || []).filter(n => wantsPopup(n, now))
  if (!waiting.length) return NextResponse.json([])

  const ids = [...new Set(waiting.map(n => n.event_id))]
  const [bk, at] = await Promise.all([
    supabaseAdmin.from("bookings").select("event_id, member_id, contact_id, status").in("event_id", ids).in("status", ["confirmed", "waitlist"]),
    supabaseAdmin.from("booking_attendees").select("event_id, member_id, owner_id, owner_contact_id").in("event_id", ids).eq("member_id", member.id),
  ])
  const failed = bk.error || at.error
  if (failed) return NextResponse.json({ error: failed.message }, { status: 500 })
  const seats = new Map(confirmedSeats(bk.data, at.data).filter(s => s.member_id === member.id).map(s => [s.event_id, s]))

  const out = []
  for (const id of ids) {
    const seat = seats.get(id)
    if (!seat) continue
    const ev = waiting.find(n => n.event_id === id).events
    // Someone else booked this seat, so only they can cancel it: name them.
    let bookedBy = null
    if (seat.named) {
      if (seat.owner_id) {
        const { data } = await supabaseAdmin.from("members").select("id, name, display_name, hide_name").eq("id", seat.owner_id).single()
        bookedBy = resolveMemberName(data, { fallback: "another resident" })
      } else {
        const { data } = await supabaseAdmin.from("contacts").select("name").eq("id", seat.owner_contact_id).single()
        bookedBy = data?.name || "another resident"
      }
    }
    out.push({
      // Every unread reminder for this event, so answering clears them all.
      ids: rows.filter(n => n.event_id === id).map(n => n.id),
      event_id: id, title: ev.title, time: ev.event_time, location: ev.location,
      bookedBy, link: eventDeepLinkFor(ev),
    })
  }
  out.sort((a, b) => String(a.time || "").localeCompare(String(b.time || "")))
  return NextResponse.json(out)
}
