import { supabaseAdmin } from "@/lib/supabaseAdmin"
export const dynamic = "force-dynamic"
import { NextResponse } from 'next/server'
import { rewordEventReminder, isExpiredEventReminder } from "@/lib/notifications"
import { wantsPopup } from "@/lib/eventReminders"
import { clubForNoticeMessage } from "@/lib/clubNotices"

async function getMember(token) {
  const { data: { user }, error } = await supabaseAdmin.auth.getUser(token)
  if (error || !user) return null
  const { data } = await supabaseAdmin
    .from('members').select('id').eq('auth_id', user.id).single()
  return data || null
}

// GET — fetch notifications for current member
export async function GET(req) {
  const token = req.headers.get('Authorization')?.replace('Bearer ', '')
  if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })
  const member = await getMember(token)
  if (!member) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })

  // Badge count (2026-10-12, Vercel CPU limit): the header badge polls this
  // and only needs a number. Same rules as the full list below -- the 50 most
  // recent, unread, with expired event reminders auto-marked read -- but
  // without the message text, event/club joins or club-notice lookups.
  if (new URL(req.url).searchParams.get('count')) {
    const { data, error } = await supabaseAdmin
      .from('notifications')
      .select('id, type, read_at, events(event_date, event_time, archived)')
      .eq('member_id', member.id)
      .order('created_at', { ascending: false })
      .limit(50)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    const now = new Date()
    const expiredIds = (data || []).filter(n => isExpiredEventReminder(n, now)).map(n => n.id)
    if (expiredIds.length) {
      await supabaseAdmin.from('notifications').update({ read_at: now.toISOString() }).in('id', expiredIds)
    }
    const count = (data || []).filter(n => !n.read_at && !expiredIds.includes(n.id)).length
    // today: how many "It's today" popups are waiting. Rides on this poll so
    // the popup needs no polling of its own (BUG-094).
    const today = (data || []).filter(n => wantsPopup(n, now)).length
    return NextResponse.json({ count, today })
  }

  const { data, error } = await supabaseAdmin
    .from('notifications')
    // club_id + club:clubs(slug) added (2026-09-22) so a club/Book Club
    // notification can deep-link straight to the event via
    // /clubs/<slug>?event=<id> (see lib/eventNav.js) instead of always
    // falling back to the club's plain landing page -- matches how
    // hubKeyOf() elsewhere in this app treats club_id, not hub_type, as
    // the ground truth for "is this a club event."
    .select('id, type, message, created_at, read_at, event_id, events(title, event_date, event_time, location, hub_type, club_id, club:clubs!club_id(slug))')
    .eq('member_id', member.id)
    .order('created_at', { ascending: false })
    .limit(50)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // A day-before reminder stops being actionable the instant its event has
  // actually started. Per Iain's explicit ask (2026-08-30, "should not
  // remain active for attention"), auto-mark any still-unread event_reminder
  // read in this same request once that's true -- not a separate cron --
  // so a resident who never opens the drawer that day doesn't carry a
  // phantom unread badge indefinitely, and the count stays consistent with
  // the (also-recomputed) message text on every poll.
  const now = new Date()
  const nowIso = now.toISOString()
  const expiredIds = (data || []).filter(n => isExpiredEventReminder(n, now)).map(n => n.id)

  if (expiredIds.length) {
    await supabaseAdmin.from('notifications').update({ read_at: nowIso }).in('id', expiredIds)
  }

  // Club notices (BUG-082, 2026-10-06): no event_id and no club column, so
  // resolve the club from the message prefix and attach its slug -- the
  // drawer uses it to open /clubs/<slug> instead of doing nothing on tap.
  const hasClubNotices = (data || []).some(n => n.type === 'club_notice_posted')
  let clubs = []
  if (hasClubNotices) {
    const { data: c } = await supabaseAdmin.from('clubs').select('name, slug').eq('archived', false)
    clubs = c || []
  }

  const out = (data || []).map(n => {
    const row = rewordEventReminder(
      expiredIds.includes(n.id) ? { ...n, read_at: n.read_at || nowIso } : n,
      now,
    )
    if (n.type === 'club_notice_posted') row.club_slug = clubForNoticeMessage(n.message, clubs)?.slug || null
    return row
  })

  return NextResponse.json(out)
}

// PATCH — mark notifications as read
// Body: { all: true } to mark all, or { ids: [...] } for specific ones
export async function PATCH(req) {
  const token = req.headers.get('Authorization')?.replace('Bearer ', '')
  if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })
  const member = await getMember(token)
  if (!member) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })

  const body = await req.json()
  const now = new Date().toISOString()

  let query = supabaseAdmin
    .from('notifications')
    .update({ read_at: now })
    .eq('member_id', member.id)
    .is('read_at', null)

  if (!body.all && body.ids?.length) {
    query = query.in('id', body.ids)
  }

  const { error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
