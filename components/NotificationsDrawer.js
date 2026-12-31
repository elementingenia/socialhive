"use client"
import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { authedFetch } from "@/lib/getAuthToken"
import { useUI } from "@/lib/UIContext"
import { eventDeepLink, recapPromptLink } from "@/lib/eventNav"
import { hubNoticeHomeFromMessage } from "@/lib/hubNotices"
import { clubNoticeLink } from "@/lib/clubNotices"
import { featureDocLink } from "@/lib/newFeatures"
import { isoToSydneyDateStr } from "@/lib/date"

const TOP_OFFSET = 72 // matches ProfileSlideOver

function timeAgo(dateStr) {
  const diff = Math.floor((Date.now() - new Date(dateStr)) / 1000)
  if (diff < 60)   return "Just now"
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`
  return new Date(dateStr).toLocaleDateString("en-AU", { day: "numeric", month: "short", timeZone: "Australia/Sydney" })
}

function typeIcon(type) {
  if (type?.startsWith("transport_")) return "🚗"
  switch (type) {
    case "waitlist_promoted": return "🎉"
    case "booking_added":     return "🙋"
    case "booking_updated":   return "✏️"
    case "event_updated":     return "📅"
    case "event_cancelled":   return "❌"
    case "booking_cancelled": return "🚫"
    case "payment_confirmed": return "✅"
    case "payment_submitted": return "🧾"
    case "payment_reminder":  return "💳"
    case "event_reminder":     return "⏰"
    case "event_today":        return "⏰"
    case "bar_reconciled":    return "🧾"
    case "book_return_reminder": return "📚"
    case "book_return_overdue":  return "📚"
    case "club_notice_posted":   return "📣"
    case "hub_notice_posted":    return "📣"
    case "event_notice_posted":  return "📣"
    case "event_added":          return "🗓️"
    case "showtime_resident_event": return "🎬"
    case "showtime_tba_nudge": return "🎬"
    case "trade_added":        return "🛠️"
    case "payment_refunded":     return "💸"
    case "question_received":    return "❓"
    case "question_answered":    return "💬"
    case "question_unanswered":  return "⏳"
    case "space_booking_cancelled": return "🚪"
    case "space_request_validate":  return "📋"
    case "voting_opened":            return "🗳️"
    case "voting_results_published": return "🗳️"
    case "survey_opened":            return "📝"
    case "survey_results_published": return "📊"
    case "event_recap_prompt":       return "📰"
    case "weekly_digest":            return "🗞️"
    case "new_features":             return "✨"
    case "event_invite":             return "✉️"
    case "interest_review_pending":  return "🏷️"
    case "group_proposal_review":       return "💡"
    case "group_proposal_ready":        return "💡"
    case "group_proposal_approved":     return "💡"
    case "group_proposal_new":          return "💡"
    case "group_proposal_declined":     return "💡"
    case "group_proposal_club_created": return "🎉"
    case "swap_message":                return "💬"
    case "swap_item_gone":              return "🔄"
    case "swap_new_listing":            return "🔄"
    case "swap_expiring":               return "⏳"
    case "swap_report":                 return "🚩"
    case "interest_approved":        return "🏷️"
    case "interest_merged":          return "🏷️"
    case "interest_rejected":        return "🏷️"
    default:                  return "🔔"
  }
}

function typeColour(type) {
  // Transport Needs (migration 150): one colour for every trip notice.
  if (type?.startsWith("transport_")) return "var(--transport)"
  switch (type) {
    case "waitlist_promoted": return "var(--teal)"
    case "booking_added":     return "var(--teal)"
    case "booking_updated":   return "var(--teal)"
    case "event_updated":     return "var(--amber-dark)"
    case "event_cancelled":   return "#e53e3e"
    case "booking_cancelled": return "#e53e3e"
    case "payment_confirmed": return "var(--teal)"
    case "payment_submitted": return "var(--teal)"
    case "payment_reminder":  return "var(--amber-dark)"
    case "event_reminder":     return "var(--teal)"
    case "event_today":        return "var(--amber-dark)"
    case "bar_reconciled":    return "var(--amber-dark)"
    case "book_return_reminder": return "var(--purple)"
    case "book_return_overdue":  return "#e53e3e"
    case "club_notice_posted":   return "var(--purple)"
    case "hub_notice_posted":    return "var(--teal)"
    case "event_notice_posted":  return "var(--teal)"
    case "event_added":          return "var(--teal)"
    case "showtime_resident_event": return "var(--teal)"
    case "showtime_tba_nudge": return "var(--teal)"
    case "trade_added":        return "var(--amber-dark)"
    case "payment_refunded":     return "var(--teal)"
    case "question_received":    return "var(--amber-dark)"
    case "question_answered":    return "var(--teal)"
    case "question_unanswered":  return "var(--danger)"
    case "space_booking_cancelled": return "#e53e3e"
    case "space_request_validate":  return "var(--amber-dark)"
    case "voting_opened":            return "var(--voting)"
    case "voting_results_published": return "var(--voting)"
    case "survey_opened":            return "var(--voting)"
    case "survey_results_published": return "var(--voting)"
    case "event_recap_prompt":       return "var(--happenings-news)"
    case "weekly_digest":            return "var(--teal)"
    case "new_features":             return "var(--teal)"
    case "event_invite":             return "var(--teal)"
    case "interest_review_pending":  return "var(--amber-dark)"
    case "group_proposal_review":       return "var(--amber-dark)"
    case "group_proposal_ready":        return "var(--purple)"
    case "group_proposal_approved":     return "var(--purple)"
    case "group_proposal_new":          return "var(--purple)"
    case "group_proposal_declined":     return "var(--text-dim)"
    case "group_proposal_club_created": return "var(--purple)"
    case "swap_message":
    case "swap_item_gone":
    case "swap_new_listing":
    case "swap_expiring":               return "var(--swap)"
    case "swap_report":                 return "var(--amber-dark)"
    case "interest_approved":        return "var(--teal)"
    case "interest_merged":          return "var(--teal)"
    case "interest_rejected":        return "var(--text-dim)"
    default:                  return "var(--text-dim)"
  }
}

// Maps a notification to where it should navigate. Where a hub's own
// event-list page supports the app's Event Deep Linking feature
// (2026-09-13, ?event=<id> read on mount -- see lib/eventShare.js and each
// page's own "Event Deep Linking" comment), route straight there with the
// real event id so the resident lands on the actual event with its booking
// modal already open, not just the hub's landing page (fixed 2026-09-18 --
// Iain: "should go to the Special Events Scheduled page and either land at
// the event tile OR open the booking modal for the event"). Movies'
// /screenings and Special Events' /special-events/events are their own
// list pages already, so this is a straight fix there too, not new scope.
// Club/Book Club events ARE deep-linkable this way too (fixed 2026-09-22,
// found while chasing a live report that the Find button had the same
// gap): ClubHome.js (/clubs/[slug]) has always supported ?event=<id>, it
// just needed the club's slug, which the query below now joins. See
// lib/eventNav.js for the full root-cause note.
// Notification types with no event_id and no case below (e.g. bar_reconciled)
// have no navigable target and stay tick-only. club_notice_posted used to be
// one of them -- tapping it did nothing (BUG-082); it now opens the club.
// The hub_type/club -> URL routing itself now lives in lib/eventNav.js
// (eventDeepLink), shared with the global Find button, so the two don't
// drift apart as hubs are added.
function targetForNotif(n) {
  if (n.type?.startsWith("question_")) return "/questions"
  if (n.type === "voting_opened" || n.type === "voting_results_published") return "/voting"
  if (n.type === "survey_opened" || n.type === "survey_results_published") return "/surveys"
  if (n.type === "committee_post_added") return "/committee"
  // Weekly Digest (2026-10-02): no event_id, always the Digest page.
  // (event_invite needs no case -- it carries the event_id and falls through
  // to eventDeepLink below, landing on the event itself.)
  if (n.type === "weekly_digest") return "/digest"
  // Recommend a Trade (migration 148): admin alert opens Contacts on Trades.
  if (n.type === "trade_added") return "/info/contacts?cat=trades"
  // Transport Needs (migration 150): a request still looking for a driver
  // opens Transport Needs; anything about a trip you're part of opens My Trips.
  if (["transport_request_new", "transport_broadcast", "transport_reopened", "transport_not_needed"].includes(n.type)) return "/transport"
  if (n.type?.startsWith("transport_")) return "/transport/mine"
  // New Features (migration 123): opens the PDF for the day it was sent --
  // one PDF per day, so the notification's own Sydney date identifies it.
  if (n.type === "new_features") return featureDocLink(isoToSydneyDateStr(n.created_at))
  // Interests (backlog B3): the admin alert opens Admin > Interests. The
  // resident outcome notices (approved/merged/rejected) have no page of
  // their own -- the result shows on the Profile slide-over -- so tick-only.
  if (n.type === "interest_review_pending") return "/admin?tab=Interests"
  if (n.type?.startsWith("interest_")) return null
  // Propose a group (B1): admin alerts open Admin > Group Proposals; the
  // resident notices open Groups & Clubs (a created club shows under
  // My Groups & Clubs, since supporters are auto-joined).
  if (n.type === "group_proposal_review" || n.type === "group_proposal_ready") return "/admin?tab=Clubs&sub=Proposals"
  if (n.type?.startsWith("group_proposal_")) return "/clubs"
  // Swap & Sell (migration 129). Notifications carry no conversation id,
  // so a message opens the Messages list (unread ones are marked there);
  // the push banner itself deep-links to the exact conversation.
  if (n.type === "swap_message" || n.type === "swap_item_gone") return "/swap/messages"
  if (n.type === "swap_new_listing") return "/swap"
  if (n.type === "swap_expiring") return "/swap/mine"
  if (n.type === "swap_report") return "/swap/manage"
  // Hub notices (2026-09-23): route back to the hub the message names.
  if (n.type === "hub_notice_posted") return hubNoticeHomeFromMessage(n.message)
  // Club notices (BUG-082): /api/notifications attaches club_slug.
  if (n.type === "club_notice_posted") return clubNoticeLink(n.club_slug)
  // Recap nudge (2026-10-02): the event has finished, so route via
  // recapPromptLink -- Show Time's /screenings can't open a past screening.
  if (n.type === "event_recap_prompt") return recapPromptLink({
    hubType: n.events?.hub_type,
    eventId: n.event_id,
    clubId: n.events?.club_id,
    clubSlug: n.events?.club?.slug,
  })
  return eventDeepLink({
    hubType: n.events?.hub_type,
    eventId: n.event_id,
    clubId: n.events?.club_id,
    clubSlug: n.events?.club?.slug,
  })
}

export default function NotificationsDrawer() {
  const { notifOpen, closeNotif, setNotifCount, refreshNotifCount } = useUI()
  const router = useRouter()

  const [mounted,  setMounted]  = useState(false)
  const [animIn,   setAnimIn]   = useState(false)
  const [notifs,   setNotifs]   = useState([])
  const [loading,  setLoading]  = useState(false)

  useEffect(() => {
    if (notifOpen) {
      setMounted(true)
      requestAnimationFrame(() => requestAnimationFrame(() => setAnimIn(true)))
      load()
    } else {
      setAnimIn(false)
      const t = setTimeout(() => setMounted(false), 280)
      return () => clearTimeout(t)
    }
  }, [notifOpen])

  // Fetches the list only -- no longer marks anything read just for having
  // been opened (fixed 2026-08-14, see the bellBtn comment in Header.js for
  // why that was a real bug, not a style choice). An alert now only leaves
  // the unread count when the resident explicitly acknowledges it: the ✓
  // tick, or clicking through to its matter via openMatter() below.
  const load = useCallback(async () => {
    setLoading(true)
    const res = await authedFetch('/api/notifications')
    if (res.ok) {
      const items = await res.json()
      setNotifs(items || [])
    }
    setLoading(false)
  }, [])

  // Marks a single notification read -- optimistic locally (both the row's
  // own state and the header badge count) so the tick feels instant, then
  // persists via the existing PATCH {ids:[...]} endpoint (already supported
  // server-side, no API change needed for this fix).
  const markOne = useCallback(async (id) => {
    setNotifs(prev => prev.map(n => (n.id === id && !n.read_at) ? { ...n, read_at: new Date().toISOString() } : n))
    setNotifCount(c => Math.max(0, c - 1))
    await authedFetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: [id] }),
    }).catch(() => {})
    refreshNotifCount()
  }, [setNotifCount, refreshNotifCount])

  // Marks every unread notification read in one go (Iain, 2026-11-19:
  // "there should be a clear all option i.e. mark all as read"). An explicit
  // button, so it doesn't undo the 2026-08-14 rule that merely OPENING the
  // drawer must not clear anything. Uses the existing PATCH {all:true}.
  const markAll = useCallback(async () => {
    const now = new Date().toISOString()
    setNotifs(prev => prev.map(n => n.read_at ? n : { ...n, read_at: now }))
    setNotifCount(0)
    await authedFetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ all: true }),
    }).catch(() => {})
    refreshNotifCount()
  }, [setNotifCount, refreshNotifCount])

  // Clicking the body of a notification (not the tick) acknowledges it AND
  // navigates to the relevant hub, satisfying Iain's "if they click through
  // to the matter, that counts as done too" -- so a resident who taps
  // straight into the event never has to also come back and tick it off.
  const openMatter = useCallback((n) => {
    const target = targetForNotif(n)
    if (!target) return
    if (!n.read_at) markOne(n.id)
    closeNotif()
    router.push(target)
  }, [markOne, closeNotif, router])

  if (!mounted) return null

  // Read notifications drop below every unread one (2026-08-24, Iain --
  // previously there was no read/unread grouping at all: /api/notifications
  // returns everything sorted by created_at alone, so a ticked notification
  // just stayed wherever its own timestamp put it, potentially above
  // genuinely new unread ones). Each half keeps the API's own created_at-desc
  // order -- this is a stable partition, not a re-sort, so "New" stays
  // newest-first and "Earlier" stays newest-read-content-first too.
  const unread = notifs.filter(n => !n.read_at)
  const read = notifs.filter(n => n.read_at)
  const ordered = [...unread, ...read]

  return (
    <>
      {/* Backdrop */}
      <div onClick={closeNotif} style={{
        position: "fixed", top: TOP_OFFSET, left: 0, right: 0, bottom: 0,
        background: "rgba(0,0,0,0.45)", backdropFilter: "blur(2px)", zIndex: 200,
        opacity: animIn ? 1 : 0, transition: "opacity 0.25s ease",
      }} />

      {/* Panel */}
      <div style={{
        position: "fixed", top: TOP_OFFSET, right: 0,
        maxHeight: `calc(100dvh - ${TOP_OFFSET}px)`,
        width: "min(400px, 100%)",
        background: "var(--surface)", zIndex: 201,
        display: "flex", flexDirection: "column",
        boxShadow: "-4px 0 24px rgba(0,0,0,0.2)",
        transform: animIn ? "translateX(0)" : "translateX(100%)",
        transition: "transform 0.25s ease",
      }}>
        {/* Header */}
        <div style={{ padding: "0.85rem 1rem 0.75rem", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
          <div style={{ fontWeight: 700, fontSize: "1rem", color: "var(--text)" }}>Notifications</div>
          <button onClick={closeNotif} style={{ background: "none", border: "none", cursor: "pointer", fontSize: "1.3rem", color: "var(--text-dim)", lineHeight: 1, padding: "0.1rem 0.25rem" }} aria-label="Close">✕</button>
        </div>

        {/* Body */}
        <div style={{ overflowY: "auto", flex: 1 }}>
          {loading ? (
            <div style={{ padding: "2rem", textAlign: "center", color: "var(--text-dim)", fontSize: "0.9rem" }}>Loading…</div>
          ) : notifs.length === 0 ? (
            <div style={{ padding: "3rem 1.5rem", textAlign: "center" }}>
              <div style={{ fontSize: "2.5rem", marginBottom: "0.75rem" }}>🔔</div>
              <div style={{ fontWeight: 600, fontSize: "0.95rem", color: "var(--text)", marginBottom: "0.35rem" }}>You're all caught up</div>
              <div style={{ fontSize: "0.82rem", color: "var(--text-dim)", lineHeight: 1.5 }}>Notifications will appear here when something needs your attention — like a waitlist seat becoming available.</div>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column" }}>
              {/* Unread stays visible (with a tick to dismiss) until acknowledged -- no longer auto-cleared just by opening the drawer */}
              {unread.length > 0 && (
                <div style={{ padding: "0.35rem 0.75rem 0.25rem 1rem", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem", flexWrap: "wrap" }}>
                  <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--text-dim)", textTransform: "uppercase", letterSpacing: "0.08em" }}>New</span>
                  <button
                    onClick={markAll}
                    style={{
                      background: "none", border: "1.5px solid var(--teal)", color: "var(--teal)",
                      borderRadius: 999, padding: "0.35rem 0.8rem", fontSize: "0.82rem", fontWeight: 700,
                      cursor: "pointer", fontFamily: "inherit", minHeight: 32,
                    }}
                  >
                    ✓ Mark all as read
                  </button>
                </div>
              )}
              {ordered.map((n, i) => {
                const isNew = !n.read_at
                const target = targetForNotif(n)
                // "Earlier" header renders once, right where the list
                // crosses from unread into read (i.e. the first read row,
                // when there's at least one unread row above it).
                const isFirstRead = !isNew && unread.length > 0 && i === unread.length
                return (
                  <div key={n.id}>
                    {isFirstRead && (
                      <div style={{ padding: "0.6rem 1rem 0.25rem", fontSize: "0.7rem", fontWeight: 700, color: "var(--text-dim)", textTransform: "uppercase", letterSpacing: "0.08em", borderTop: "1px solid var(--border)" }}>Earlier</div>
                    )}
                    <div
                    data-testid={`notif-row-${n.id}`}
                    onClick={target ? () => openMatter(n) : undefined}
                    style={{
                      display: "flex", gap: "0.75rem", padding: "0.85rem 1rem",
                      borderBottom: "1px solid var(--border)",
                      background: isNew ? "rgba(0,128,128,0.04)" : "transparent",
                      cursor: target ? "pointer" : "default",
                    }}
                  >
                    <div style={{ fontSize: "1.4rem", flexShrink: 0, lineHeight: 1.2 }}>{typeIcon(n.type)}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      {n.events?.title && (
                        <div style={{ fontSize: "0.7rem", fontWeight: 700, color: typeColour(n.type), textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.2rem" }}>
                          {n.events.title}
                        </div>
                      )}
                      <div style={{ fontSize: "0.88rem", color: "var(--text)", lineHeight: 1.45 }}>{n.message}</div>
                      <div style={{ fontSize: "0.72rem", color: "var(--text-dim)", marginTop: "0.3rem" }}>{timeAgo(n.created_at)}</div>
                    </div>
                    {isNew ? (
                      <button
                        onClick={(e) => { e.stopPropagation(); markOne(n.id) }}
                        aria-label="Mark as done"
                        title="Mark as done"
                        style={{
                          flexShrink: 0, alignSelf: "flex-start", marginTop: 2,
                          width: 26, height: 26, borderRadius: "50%",
                          border: "1.5px solid var(--teal)", background: "none", color: "var(--teal)",
                          display: "flex", alignItems: "center", justifyContent: "center",
                          fontSize: "0.85rem", fontWeight: 800, cursor: "pointer", padding: 0,
                        }}
                      >
                        ✓
                      </button>
                    ) : (
                      <div style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--border)", flexShrink: 0, marginTop: 6 }} />
                    )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
