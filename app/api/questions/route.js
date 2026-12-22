import { NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { notify } from "@/lib/notify"
import {
  primaryAnswererIds, contextLabel, answeringBoxQuestions, HUB_LABELS,
  askableCategories, sortQuestionsForDisplay,
} from "@/lib/questionRouting"
import { resolveMemberName } from "@/lib/memberName"
import { readMessageRequest, prepareImages, storeImages } from "@/lib/questionImages"
import { hasContent, photoSuffix } from "@/lib/questionImageRules"
import { ANSWERED_STATUSES } from "@/lib/questionSeen"

export const dynamic = "force-dynamic"

async function getMember(req) {
  const token = (req.headers.get("authorization") || "").replace("Bearer ", "")
  if (!token) return null
  const { data: { user } } = await supabaseAdmin.auth.getUser(token)
  if (!user) return null
  const { data: m } = await supabaseAdmin.from("members").select("id, name, is_admin").eq("auth_id", user.id).single()
  return m || null
}

// Attach asker name, a human context label, and reply summary to a list of rows.
// `viewer` (the requesting member, id + is_admin) drives the same two-tier
// name rule as loadThread() in app/api/questions/[id]/route.js: non-admins
// get the Display Name (or the masked fallback for a Private asker);
// admins additionally see the Real Name via resolveMemberName's canManage.
async function enrich(rows, viewer) {
  if (!rows.length) return []
  const askerIds = [...new Set(rows.map(r => r.asker_member_id))]
  const clubIds  = [...new Set(rows.filter(r => r.context_type === "club").map(r => r.context_key))]
  const eventIds = [...new Set(rows.filter(r => r.context_type === "event").map(r => r.context_key))]
  const votingIds = [...new Set(rows.filter(r => r.context_type === "voting_event").map(r => r.context_key))]
  const catIds   = [...new Set(rows.filter(r => r.context_type === "category").map(r => r.context_key))]
  const qIds     = rows.map(r => r.id)

  const [{ data: askers }, { data: clubs }, { data: events }, { data: votingEvents }, { data: cats }, { data: replies }] = await Promise.all([
    supabaseAdmin.from("members").select("id, name, display_name, hide_name").in("id", askerIds),
    clubIds.length  ? supabaseAdmin.from("clubs").select("id, name").in("id", clubIds)       : Promise.resolve({ data: [] }),
    eventIds.length ? supabaseAdmin.from("events").select("id, title").in("id", eventIds)     : Promise.resolve({ data: [] }),
    votingIds.length ? supabaseAdmin.from("voting_events").select("id, title").in("id", votingIds) : Promise.resolve({ data: [] }),
    catIds.length   ? supabaseAdmin.from("contact_categories").select("id, name").in("id", catIds) : Promise.resolve({ data: [] }),
    supabaseAdmin.from("question_replies").select("question_id, created_at").in("question_id", qIds),
  ])
  const askerName = Object.fromEntries((askers || []).map(m => [
    m.id, resolveMemberName(m, { viewerId: viewer?.id, canManage: !!viewer?.is_admin }),
  ]))
  const clubName  = Object.fromEntries((clubs  || []).map(c => [c.id, c.name]))
  const eventName = Object.fromEntries((events || []).map(e => [e.id, e.title]))
  const votingEventName = Object.fromEntries((votingEvents || []).map(e => [e.id, e.title]))
  const catName   = Object.fromEntries((cats   || []).map(c => [String(c.id), c.name]))
  const replyAgg  = {}
  for (const r of replies || []) {
    const a = replyAgg[r.question_id] || { count: 0, last: null }
    a.count += 1
    if (!a.last || r.created_at > a.last) a.last = r.created_at
    replyAgg[r.question_id] = a
  }

  const label = (r) =>
    r.context_type === "general" ? "Admins" :
    r.context_type === "hub"     ? (HUB_LABELS[r.context_key] || "a hub") :
    r.context_type === "club"    ? (clubName[r.context_key] || "a group/club") :
    r.context_type === "event"   ? (eventName[r.context_key] || "an event") :
    r.context_type === "voting_event" ? (votingEventName[r.context_key] || "a vote") :
    r.context_type === "category"? (catName[r.context_key] || "a contact group") : "Admins"

  return rows.map(r => ({
    id: r.id, subject: r.subject, status: r.status,
    context_type: r.context_type, context_key: r.context_key, context_label: label(r),
    asker_name: askerName[r.asker_member_id] || "Resident",
    answered_by: r.answered_by, answered_at: r.answered_at,
    asker_seen_at: r.asker_seen_at,
    created_at: r.created_at, updated_at: r.updated_at,
    reply_count: replyAgg[r.id]?.count || 0,
    last_reply_at: replyAgg[r.id]?.last || null,
  }))
}

export async function GET(req) {
  const member = await getMember(req)
  if (!member) return NextResponse.json({ error: "Unauthorised" }, { status: 401 })
  const { searchParams } = new URL(req.url)

  // Badge count: things needing my attention (as answerer + as asker).
  if (searchParams.get("count")) {
    const box = await answeringBoxQuestions(member, { openOnly: true })
    const toAnswer = box.filter(q => q.status === "open" || q.status === "followup").length
    const { data: mine } = await supabaseAdmin.from("questions")
      .select("id").eq("asker_member_id", member.id)
      .in("status", ANSWERED_STATUSES).is("asker_seen_at", null)
      // Only a real answerer reply counts (lib/questionSeen.js, BUG-112):
      // Finalise with no reply leaves answered_at null.
      .not("answered_at", "is", null)
    const mineUnseen = (mine || []).length
    return NextResponse.json({ count: toAnswer + mineUnseen, toAnswer, mineUnseen })
  }

  const box = searchParams.get("box") || "mine"
  if (box === "answering") {
    const rows = await answeringBoxQuestions(member)
    return NextResponse.json(await enrich(sortQuestionsForDisplay(rows), member))
  }
  // mine
  const { data: rows } = await supabaseAdmin.from("questions")
    .select("*").eq("asker_member_id", member.id)
  return NextResponse.json(await enrich(sortQuestionsForDisplay(rows || []), member))
}

export async function POST(req) {
  const member = await getMember(req)
  if (!member) return NextResponse.json({ error: "Unauthorised" }, { status: 401 })

  // Multipart when photos are attached (up to 3, Iain 2026-09-25), JSON otherwise.
  const { fields, files } = await readMessageRequest(req)
  const { context_type, context_key, subject } = fields
  const body = fields.body || ""
  if (!["general", "hub", "club", "event", "category", "voting_event"].includes(context_type))
    return NextResponse.json({ error: "Invalid context" }, { status: 400 })
  if (context_type !== "general" && !context_key)
    return NextResponse.json({ error: "Missing context" }, { status: 400 })
  if (!subject?.trim() || !hasContent(body, files.length))
    return NextResponse.json({ error: "Please add a subject and your question (or a photo)" }, { status: 400 })

  // Resize every photo before writing anything -- a bad photo fails the
  // whole send with nothing half-saved.
  const prep = await prepareImages(files)
  if (prep.error) return NextResponse.json({ error: prep.error }, { status: 400 })

  // Category targets are gated SERVER-SIDE, not just hidden in the picker
  // (dynamic-eligibility-in-routes standard). Both conditions are checked
  // by askableCategories(): admin policy (askable) AND >= 1 member with a
  // login. Without this, a hand-crafted POST could address Residents (a
  // ~34-person broadcast) or Trades (nobody who can answer, so it would
  // fall through to admins and mislead the asker).
  if (context_type === "category") {
    const allowed = await askableCategories()
    if (!allowed.some(c => c.id === String(context_key)))
      return NextResponse.json({ error: "That group can't be asked questions" }, { status: 400 })
  }

  const key = context_type === "general" ? null : String(context_key)
  const { data: q, error } = await supabaseAdmin.from("questions").insert({
    asker_member_id: member.id, context_type, context_key: key,
    subject: subject.trim().slice(0, 200), body: body.trim(), status: "open",
  }).select("id").single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const stored = await storeImages(prep.processed, { questionId: q.id, memberId: member.id })
  if (stored.error) {
    // Roll the question back so the asker can simply try again -- a
    // question that silently lost its photos would be worse than a clear
    // failure. Nobody has been notified yet at this point.
    await supabaseAdmin.from("questions").delete().eq("id", q.id)
    return NextResponse.json({ error: stored.error }, { status: 500 })
  }

  // Notify the answerer(s) for this context (excluding the asker).
  const answerers = (await primaryAnswererIds(context_type, key)).filter(id => id !== member.id)
  const label = await contextLabel(context_type, key)
  for (const id of answerers) {
    await notify(id, null, "question_received", `New question about ${label}: "${subject.trim().slice(0, 80)}"${photoSuffix(prep.processed.length)}`, "/questions")
  }
  return NextResponse.json({ id: q.id })
}
