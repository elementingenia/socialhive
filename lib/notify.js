import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { sendPushToMember } from "@/lib/push"


// Single place that creates a notification. Every server-side notification
// in the app should go through this (see lib/notifyEventAttendees.js for
// the bulk/multi-recipient variant) rather than inserting into
// `notifications` directly -- before 2026-07-14 this insert was duplicated
// across 4 separate files (app/api/bookings/route.js,
// app/api/coordinator/route.js, app/api/admin/bar-reconcile/route.js,
// lib/promoteWaitlist.js), each with its own local createNotification()
// helper. Consolidated so push (below) can be added in exactly one place
// instead of needing to be bolted onto 4 call sites that could drift.
//
// event_id may be null (e.g. bar_reconciled has no associated event).

// Types approved to also push to a resident's phone (Iain, 2026-07-14) --
// every type that actually fires except `bar_reconciled` (the Community
// Bar module is parked behind BAR_ENABLED anyway, see lib/features.js).
//
// `event_cancelled` was excluded here with a comment claiming no code path
// ever created it -- true on 2026-07-08, false by the time Movies/Social/
// Clubs all shipped a "cancel this event" action (2026-07-31 onward), each
// of which calls notifyEventAttendees(..., 'event_cancelled', ...). Found
// and fixed 2026-08-07 (Iain): a cancellation is arguably the highest-
// stakes notification in the app -- an attendee who doesn't happen to open
// the bell drawer would never learn the event they're expecting isn't
// happening. Added below, same as every other type that actually fires.
const PUSH_TYPES = new Set([
  "waitlist_promoted",
  "booking_cancelled",
  "payment_confirmed",
  "payment_submitted",
  "payment_partial",
  "payment_reminder",
  "event_reminder",
  "event_today",
  "booking_added",
  "booking_updated",
  "event_updated",
  "event_cancelled",
  "book_return_reminder",
  "book_return_overdue",
  "club_notice_posted",
  "hub_notice_posted",
  "event_notice_posted",
  "event_added",
  "payment_refunded",
  "question_received",
  "question_answered",
  "question_unanswered",
  "space_booking_cancelled",
  "space_request_validate",
  "voting_opened",
  "voting_results_published",
  "committee_post_added",
  "survey_opened",
  "survey_results_published",
  // Personal vehicle offers (migration 109, Iain 2026-09-17): a driver
  // bumping an already-seated passenger (as distinct from that passenger
  // leaving on their own, which needs no notification at all) is the one
  // mandatory notification touchpoint the scope called for -- "a real
  // notification, not a silent removal." Pushed for the same reason
  // event_cancelled is: it's the highest-stakes type in this feature, and a
  // resident who doesn't happen to open the bell drawer would otherwise
  // never learn their seat was taken away. The seat-assigned/seat-claimed
  // courtesy notifications (app/api/vehicle-offers/route.js) are
  // deliberately NOT pushed -- lower stakes, in-app only, same precedent as
  // bar_reconciled just above.
  "vehicle_offer_seat_removed",
  // Post-event Happenings News recap nudge to the event's coordinators
  // (Iain, 2026-10-02) -- app/api/cron/event-recap-prompt. Pushed: it's a
  // once-per-event prompt to act, sent the morning after, so a coordinator
  // who never opens the bell would otherwise miss it.
  "event_recap_prompt",
  // Weekly Digest + Invite a Neighbour (Iain, 2026-10-02). Both pushed: the
  // digest exists precisely to reach residents who don't open the app, and
  // an invite is a personal nudge that loses its point if it sits unseen.
  "weekly_digest",
  "event_invite",
  // Interests (backlog B3, Iain 2026-10-02): the once-daily admin alert that
  // new interest suggestions are waiting (app/api/cron/interests-review-alert,
  // sent ~8am). Pushed per Iain's Q2 caveat. The resident-facing outcomes
  // (interest_approved / interest_merged / interest_rejected) are
  // deliberately NOT pushed -- in-app only (Q3).
  "interest_review_pending",
  // New Features (Scope_Answered, Iain 2026-10-03): the once-a-day 08:30
  // announcement of approved features (app/api/cron/new-features-announce).
  // Pushed -- its whole point is reaching residents who don't open the app.
  "new_features",
  // Propose a group (backlog B1, migration 126, Iain 2026-10-04). Admin
  // alerts (a proposal to review; one that's reached the threshold) and the
  // "it's now a club" notice to everyone who tapped I'd join are pushed.
  // The proposer's approved/declined outcome is in-app only, same as the
  // interest-suggestion outcomes.
  "group_proposal_review",
  // Broadcast to every resident when an admin approves a proposal (Iain,
  // 2026-10-05) -- pushed, so residents who don't open the app still hear.
  "group_proposal_new",
  "group_proposal_ready",
  "group_proposal_club_created",
  // Swap & Sell (migration 129, Iain 2026-10-05). All pushed: a message is
  // only ever sent to the one other person in that conversation; new-listing
  // alerts only go to residents who chose to Join; the rest are once-off.
  "swap_message",
  "swap_item_gone",
  "swap_new_listing",
  "swap_expiring",
  "swap_report",
  // Show Time resident showings (migration 131, Iain 2026-10-07): Owners are
  // always told when a resident adds a showing, even if the creator chose
  // to notify nobody. Pushed so an Owner hears promptly.
  "showtime_resident_event",
  // Show Time repeating showings (migration 135, Iain 2026-10-10): a date
  // still "To be announced" 3 days out nudges its coordinators once.
  "showtime_tba_nudge",
  // Recommend a Trade (migration 148, Iain 2026-11-03): admins are told
  // when a resident adds a trade, so a bad entry is spotted quickly (Q7).
  "trade_added",
  "transport_request_new",
  "transport_broadcast",
  "transport_offer",
  "transport_offer_accepted",
  "transport_offer_withdrawn",
  "transport_not_needed",
  "transport_reopened",
  "transport_cancelled",
  "transport_changed",
  "transport_details_updated",
  "transport_change_accepted",
  "transport_change_declined",
])

// Short push-banner titles -- the in-app notification only ever needed
// `message` (the drawer already colour/icon-codes by type), but a push
// notification needs a distinct title line above the body text.
const PUSH_TITLES = {
  waitlist_promoted: "You're in!",
  booking_cancelled: "Booking cancelled",
  payment_confirmed: "Payment confirmed",
  payment_submitted: "Payment submitted",
  // Added 2026-08-11 alongside the partial/short-payment scope -- a short
  // payment recorded by the EC is its own push, distinct from the full
  // payment_confirmed one, so a resident glancing at a lock-screen banner
  // sees "$30 of $50 received" rather than a misleadingly plain "confirmed".
  payment_partial:   "Partial payment recorded",
  payment_reminder:  "Payment reminder",
  event_reminder:    "Coming up tomorrow",
  event_today:       "It's today",
  booking_added:     "You've been added",
  booking_updated:   "Booking updated",
  event_updated:     "Event updated",
  event_cancelled:   "Event cancelled",
  book_return_reminder: "Book Club reminder",
  book_return_overdue:  "Book overdue",
  club_notice_posted:   "Club notice",
  hub_notice_posted:    "Hub notice",
  event_notice_posted:  "Event notice",
  event_added:           "New event",
  payment_refunded:      "Refund processed",
  question_received:     "New question",
  question_answered:     "Answer received",
  question_unanswered:   "Question needs an answer",
  space_booking_cancelled: "Space booking cancelled",
  voting_opened:          "Voting is open",
  voting_results_published: "Voting results are in",
  showtime_resident_event: "New Show Time showing",
  space_request_validate: "Confirm with Ingenia",
  committee_post_added:   "Committee update",
  survey_opened:          "New survey",
  survey_results_published: "Survey results are in",
  vehicle_offer_seat_removed: "Car seat no longer available",
  event_recap_prompt: "Share the highlights",
  weekly_digest: "This week at Element Happenings",
  event_invite: "You're invited",
  interest_review_pending: "Interests to review",
  new_features: "New in Element Happenings",
  group_proposal_review: "Group proposal to review",
  group_proposal_new: "New group proposed",
  group_proposal_ready: "Group proposal ready",
  group_proposal_club_created: "New club created",
  swap_message: "Swap & Sell message",
  swap_item_gone: "Swap & Sell",
  swap_new_listing: "New in Swap & Sell",
  swap_expiring: "Your listing is ending soon",
  swap_report: "Swap & Sell report",
  showtime_tba_nudge: "Choose what's showing",
  trade_added: "New trade recommended",
  transport_request_new: "Someone needs a lift",
  transport_broadcast: "Someone needs a lift",
  transport_offer: "Offer of a lift",
  transport_offer_accepted: "Your offer was accepted",
  transport_offer_withdrawn: "A driver can't help now",
  transport_not_needed: "Lift sorted — thank you",
  transport_reopened: "Lift needs a driver again",
  transport_cancelled: "Trip cancelled",
  transport_changed: "Trip changed — please check",
  transport_details_updated: "Trip details updated",
  transport_change_accepted: "Driver confirmed the change",
  transport_change_declined: "Driver can't do the change",
}

export async function notify(member_id, event_id, type, message, url, actorId) {
  // Never notify someone about their own action (Iain, 2026-07-21): cancelling
  // your own booking, editing an event you're attending, etc. Callers pass the
  // acting member as actorId; this central guard means a future call site can't
  // reintroduce self-notification by forgetting to filter.
  if (actorId && member_id === actorId) return
  try {
    await supabaseAdmin.from("notifications").insert({ member_id, event_id: event_id || null, type, message })
  } catch (_) {}

  if (PUSH_TYPES.has(type)) {
    // No event-specific deep link yet -- the notifications list is a
    // drawer opened from Header, not its own URL, and no page currently
    // reads an ?event= param to jump straight to one. Land on /home, the
    // one destination guaranteed to exist and make sense for every type.
    //
    // Deliberately NOT awaited (2026-07-14): every caller of notify() --
    // cancel_booking, promoteWaitlist's per-waiter loop, set_payment, etc.
    // -- awaits notify() as part of a user-facing request/response. Push is
    // a network round-trip per subscription to an external service (Apple/
    // Google/Mozilla); blocking the response on it added real, user-visible
    // latency to actions like Cancel Booking once push goes live, on top of
    // whatever the DB work itself takes. sendPushToMember() already treats
    // push as best-effort and swallows its own errors, so there's nothing
    // useful to await here anyway.
    //
    // Handed back (wrapped, so awaiting notify() still doesn't wait for it)
    // for cron jobs: once a job has replied, the server can be paused before
    // the last phone alerts have left, so those callers wait for `push`.
    const push = sendPushToMember(member_id, { title: PUSH_TITLES[type], body: message, url: url || "/home" }).catch(() => {})
    return { push }
  }
}
