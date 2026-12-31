import { supabaseAdmin as supa } from "@/lib/supabaseAdmin"
import { NextResponse } from "next/server"
import { notify } from "@/lib/notify"
import { sydneyTodayStr, sydneyDateStrPlusDays, isoToSydneyDateStr } from "@/lib/date"
import { confirmedSeats, reminderKey, reminderMessage, isOnTodayStill, TODAY_TYPE, DAY_BEFORE_TYPE } from "@/lib/eventReminders"

// Mirrors app/api/cron/book-return-check and payment-due-check, including the
// caching gotcha found live 2026-07-15 (force-dynamic AND a no-store supabase
// client) -- see book-return-check for the full write-up.
export const dynamic = "force-dynamic"
export const maxDuration = 60

const BATCH = 10

// Two reminders for anything a resident has a confirmed seat on, every hub,
// including residents named on someone else's booking (Iain, 2027-01-01):
// the day before, and the morning of the event (which also shows as a popup).
//
// Runs 20:00 UTC, ~7am in Sydney (~6am in winter). Dates are Sydney's, never
// the server's: BUG-115, at 20:00 UTC the server's "tomorrow" is already
// Sydney's today, so the day-before reminder used to arrive on the day.
//
// "Already sent" is judged by what went out today, so a second run on the same
// day sends nothing twice, and an event moved to a new date is reminded again.
//
// Vercel Cron issues GET with Authorization: Bearer <CRON_SECRET>; fails closed
// if CRON_SECRET is unset (an open endpoint could spam every resident).
// ?dry_run=1 (same secret) reports the numbers and sends nothing.
export async function GET(req) {
  const configuredSecret = process.env.CRON_SECRET
  if (!configuredSecret) {
    return NextResponse.json({ error: "CRON_SECRET not configured" }, { status: 503 })
  }
  const auth = req.headers.get("authorization") || ""
  if (auth !== `Bearer ${configuredSecret}`) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 })
  }
  const dryRun = new URL(req.url).searchParams.get("dry_run") === "1"

  const now = new Date()
  const today = sydneyTodayStr(now)
  const tomorrow = sydneyDateStrPlusDays(1, now)

  const { data: events, error: evErr } = await supa
    .from("events")
    .select("id, title, event_date, event_time, location, archived")
    .in("event_date", [today, tomorrow])
    .eq("archived", false)
  if (evErr) return NextResponse.json({ error: evErr.message }, { status: 500 })

  const byId = new Map((events || []).filter(e => e.event_date === tomorrow || isOnTodayStill(e, now)).map(e => [e.id, e]))
  const ids = [...byId.keys()]
  const empty = { ok: true, dry_run: dryRun, today: 0, tomorrow: 0 }
  if (!ids.length) return NextResponse.json(empty)

  const [bk, at, nt] = await Promise.all([
    supa.from("bookings").select("event_id, member_id, contact_id, status").in("event_id", ids).in("status", ["confirmed", "waitlist"]),
    supa.from("booking_attendees").select("event_id, member_id, owner_id, owner_contact_id").in("event_id", ids).not("member_id", "is", null),
    supa.from("notifications").select("id, event_id, member_id, type, created_at, read_at").in("event_id", ids).in("type", [TODAY_TYPE, DAY_BEFORE_TYPE]),
  ])
  const failed = bk.error || at.error || nt.error
  if (failed) return NextResponse.json({ error: failed.message }, { status: 500 })

  const sentToday = new Set((nt.data || [])
    .filter(n => isoToSydneyDateStr(n.created_at) === today)
    .map(n => `${n.type}:${reminderKey(n.member_id, n.event_id)}`))

  const due = confirmedSeats(bk.data, at.data)
    .map(s => ({ ...s, event: byId.get(s.event_id), type: byId.get(s.event_id).event_date === today ? TODAY_TYPE : DAY_BEFORE_TYPE }))
    .filter(s => !sentToday.has(`${s.type}:${reminderKey(s.member_id, s.event_id)}`))

  const counts = {
    ...empty,
    today: due.filter(s => s.type === TODAY_TYPE).length,
    tomorrow: due.filter(s => s.type === DAY_BEFORE_TYPE).length,
    named: due.filter(s => s.named).length,
  }
  if (dryRun) return NextResponse.json(counts)

  // Today's reminder replaces yesterday's in the bell, so one event never
  // shows as two unread alerts. Before sending, so the phone's badge is right.
  const todays = new Set(due.filter(s => s.type === TODAY_TYPE).map(s => reminderKey(s.member_id, s.event_id)))
  const replaced = (nt.data || [])
    .filter(n => n.type === DAY_BEFORE_TYPE && !n.read_at && todays.has(reminderKey(n.member_id, n.event_id)))
    .map(n => n.id)
  for (let i = 0; i < replaced.length; i += 100) {
    await supa.from("notifications").update({ read_at: now.toISOString() }).in("id", replaced.slice(i, i + 100))
  }

  const pushes = []
  for (let i = 0; i < due.length; i += BATCH) {
    const sent = await Promise.all(due.slice(i, i + BATCH).map(s =>
      notify(s.member_id, s.event_id, s.type, reminderMessage(s.event, s.type))))
    pushes.push(...sent.map(r => r?.push))
  }
  await Promise.allSettled(pushes)

  return NextResponse.json(counts)
}
