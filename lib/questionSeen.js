// Pure rule for the asker's "unseen answer" marker on In-App Questions
// (BUG-112, 2026-12-21). No server/browser imports, so the badge count
// (GET /api/questions?count=1), the My questions list highlight and the
// unit test all share one definition.
//
// A question only has something new for the asker when an answerer has
// actually replied. answered_at is set by the first answerer reply and never
// by Finalise (PATCH /api/questions/[id]), so a question finalised with no
// reply -- housekeeping, deliberately silent -- must not light the badge.
// Before this rule, status "closed" alone counted, so a no-reply Finalise
// showed the asker a "?" badge with nothing behind it.

export const ANSWERED_STATUSES = ["answered", "closed"]

export function hasUnseenAnswer(q) {
  if (!q) return false
  return !q.asker_seen_at && !!q.answered_at && ANSWERED_STATUSES.includes(q.status)
}
