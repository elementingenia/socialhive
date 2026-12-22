import assert from "node:assert/strict"
import { hasUnseenAnswer, ANSWERED_STATUSES } from "../../lib/questionSeen.js"

let n = 0
const t = (name, fn) => { fn(); n++ }
const q = (over = {}) => ({ status: "answered", answered_at: "2026-12-20T00:00:00Z", asker_seen_at: null, ...over })

t("statuses constant", () => assert.deepEqual(ANSWERED_STATUSES, ["answered", "closed"]))
t("answered, not seen -> unseen", () => assert.equal(hasUnseenAnswer(q()), true))
t("answered then finalised, not seen -> unseen", () => assert.equal(hasUnseenAnswer(q({ status: "closed" })), true))
t("BUG-112: finalised with no reply -> not unseen", () =>
  assert.equal(hasUnseenAnswer(q({ status: "closed", answered_at: null })), false))
t("seen -> not unseen", () => assert.equal(hasUnseenAnswer(q({ asker_seen_at: "2026-12-20T01:00:00Z" })), false))
t("open -> not unseen", () => assert.equal(hasUnseenAnswer(q({ status: "open", answered_at: null })), false))
t("followup (asker's own turn done) -> not unseen", () => assert.equal(hasUnseenAnswer(q({ status: "followup" })), false))
t("null -> false", () => assert.equal(hasUnseenAnswer(null), false))
t("undefined answered_at -> false", () => assert.equal(hasUnseenAnswer(q({ status: "closed", answered_at: undefined })), false))

console.log(`questionSeen: ${n} tests passed`)
