import { supabaseAdmin as supa } from "@/lib/supabaseAdmin"
import { requireAdminOrAreaOwner } from "@/lib/areaAuth"
import { isHappeningsNewsLive } from "@/lib/happeningsNewsTier"
import { TRANSPORT_HUB_TYPE, normaliseMode } from "@/lib/transport"
import { isSwapLive, isValidListingCap, DEFAULT_LISTING_CAP } from "@/lib/swap"
export const dynamic = "force-dynamic"

// Which hub_settings rows an Owner (not just admin) may write, and which
// hub-Owner context_key (space_owners.context_key under context_type='hub')
// governs each. Added 2026-08-12, Part A of the Owner self-service scope —
// 'home' and 'bookclub' (and anything else unmapped) stay admin-only: home
// text isn't scoped to any one area's Owner, and Book Club is deliberately
// unchanged by this work (it's a Groups & Clubs club, not a hub — its own
// notices/settings already go through club-scoped routes).
const HUB_TYPE_TO_OWNER_KEY = {
  movies: "movie",
  movies_suggestions: "movie",
  movies_dvd: "movie",
  social: "social",
  library: "library",
  library_books: "library",
}

export async function GET() {
  // Try with sub_messages (migration 016). Fall back to welcome_text only (015).
  // Return empty object if table doesn't exist yet.
  // The three single-column reads are separate so the main select never
  // depends on a newer column (if its migration hasn't run, only that value
  // falls back). They run together because every Home load waits on this.
  const one = (hubType, col) => supa.from("hub_settings").select(col).eq("hub_type", hubType).maybeSingle()
  const [{ data, error }, { data: wd }, { data: sw }, { data: tr }] = await Promise.all([
    supa.from("hub_settings")
      .select("hub_type, welcome_text, sub_messages, loan_cap, enabled, production_enabled, happenings_news_archive_days"),
    one("weekly_digest", "digest_audience"),
    one("swap", "swap_listing_cap"),
    one(TRANSPORT_HUB_TYPE, "transport_mode"),
  ])

  if (error) {
    // Column or table missing — try without sub_messages
    const fallback = await supa.from("hub_settings").select("hub_type, welcome_text")
    if (fallback.error) {
      // Table doesn't exist yet — return empty, don't 500
      return Response.json({})
    }
    const out = {}
    for (const row of fallback.data || []) {
      out[row.hub_type] = { text: row.welcome_text || "", subs: [], enabled: true }
    }
    return Response.json(out)
  }

  const out = {}
  for (const row of data || []) {
    out[row.hub_type] = {
      text: row.welcome_text || "",
      subs: Array.isArray(row.sub_messages) ? row.sub_messages : [],
      loanCap: typeof row.loan_cap === "number" ? row.loan_cap : 3,
      // Voting hub show/hide (2026-09-02). Defaults true for every existing
      // hub (migration 088's ALTER TABLE default) -- only 'voting' is seeded
      // false, and only 'voting' currently has any UI reading this field.
      enabled: row.enabled !== false,
    }
    // happenings_news carries two extra, independently-toggleable flags
    // (Preview `enabled` / Production `production_enabled`) plus its
    // archive-delay admin setting -- see migration 112 and
    // lib/happeningsNewsTier.js's isHappeningsNewsLive() for why a single
    // `enabled` flag isn't enough here, unlike every other hub above.
    // Swap & Sell (migration 129) uses the same Preview/Production pair.
    if (row.hub_type === "swap") {
      out[row.hub_type].production_enabled = !!row.production_enabled
      out[row.hub_type].live = isSwapLive(row)
    }
    if (row.hub_type === "happenings_news") {
      out[row.hub_type].production_enabled = !!row.production_enabled
      out[row.hub_type].live = isHappeningsNewsLive(row)
      out[row.hub_type].archive_days = row.happenings_news_archive_days || 90
    }
  }
  // Weekly Digest audience (migration 119).
  if (out.weekly_digest) {
    out.weekly_digest.audience = wd?.digest_audience === "community" ? "community" : "admins"
  }
  // Swap & Sell listing cap (migration 129).
  if (out.swap) {
    out.swap.listing_cap = isValidListingCap(sw?.swap_listing_cap) ? Number(sw.swap_listing_cap) : DEFAULT_LISTING_CAP
  }
  // Transport Needs switch (migration 150): Home needs it before it draws.
  if (out[TRANSPORT_HUB_TYPE]) {
    out[TRANSPORT_HUB_TYPE].mode = normaliseMode(tr?.transport_mode)
  }
  return Response.json(out)
}

export async function PATCH(req) {
  const { hub_type, welcome_text, sub_messages, location_id, loan_cap, enabled, production_enabled, happenings_news_archive_days, digest_audience, swap_listing_cap } = await req.json()
  if (!hub_type) return Response.json({ error: "hub_type required" }, { status: 400 })

  // AUTH FROM THE TOKEN, not from the request body — the bearer token is the
  // only thing the client cannot forge. Widened 2026-08-12: an Owner of the
  // hub this hub_type belongs to may also write it, not just an admin,
  // matching the Owner self-service model already applied to events/EC view
  // (lib/areaAuth.js) and club notices/settings. hub_types with no Owner
  // mapping (home, bookclub) stay admin-only.
  const ownerKey = HUB_TYPE_TO_OWNER_KEY[hub_type]
  let member
  if (ownerKey) {
    const { error, status, member: m } = await requireAdminOrAreaOwner(req, "hub", ownerKey)
    if (error) return Response.json({ error }, { status })
    member = m
  } else {
    const token = req.headers.get("Authorization")?.replace("Bearer ", "")
    if (!token) return Response.json({ error: "Unauthorised" }, { status: 401 })
    const { data: { user } } = await supa.auth.getUser(token)
    if (!user) return Response.json({ error: "Unauthorised" }, { status: 401 })
    const { data: m } = await supa
      .from("members").select("id, is_admin").eq("auth_id", user.id).maybeSingle()
    if (!m?.is_admin) return Response.json({ error: "Forbidden" }, { status: 403 })
    member = m
  }

  // This route exists BECAUSE hub_settings cannot be written from the client.
  // Migration 015's policy is
  //     USING (EXISTS (SELECT 1 FROM members WHERE id = auth.uid() ...))
  // which compares members.id to the AUTH user id — it can never be true, so
  // every client write is silently filtered to zero rows. The service role used
  // here bypasses RLS. (The foundation RLS rewrite, migration 091, replaces
  // that policy with app_is_admin(), which compares auth_id correctly.)
  const update = { updated_at: new Date().toISOString(), updated_by: member.id }
  if (welcome_text !== undefined) update.welcome_text = welcome_text
  if (sub_messages !== undefined) update.sub_messages = sub_messages
  // Hub show/hide toggle -- admin-only, full stop, regardless of whether this
  // hub_type has an Owner mapping above (Iain, 2026-09-02, re: Voting: "Hub
  // toggle admin-only, event creation via existing requireAdminOrAreaOwner").
  // An Owner can still reach this route for welcome_text etc via the branch
  // above; they just can't flip `enabled` even if they got this far.
  if (enabled !== undefined) {
    if (!member.is_admin) return Response.json({ error: "Admins only can show/hide a hub" }, { status: 403 })
    update.enabled = !!enabled
  }
  // Happenings News' second, Production-only visibility flag -- admin-only,
  // same reasoning as `enabled` above. No hub_type other than
  // happenings_news reads or writes this field.
  if (production_enabled !== undefined) {
    if (!member.is_admin) return Response.json({ error: "Admins only can show/hide a hub" }, { status: 403 })
    update.production_enabled = !!production_enabled
  }
  if (happenings_news_archive_days !== undefined) {
    if (!member.is_admin) return Response.json({ error: "Admins only" }, { status: 403 })
    if (![30, 90, 150].includes(Number(happenings_news_archive_days))) {
      return Response.json({ error: "archive delay must be 30, 90, or 150 days" }, { status: 400 })
    }
    update.happenings_news_archive_days = Number(happenings_news_archive_days)
  }
  // Weekly Digest audience -- admin-only, weekly_digest row only.
  if (digest_audience !== undefined) {
    if (!member.is_admin) return Response.json({ error: "Admins only" }, { status: 403 })
    if (hub_type !== "weekly_digest" || !["admins", "community"].includes(digest_audience)) {
      return Response.json({ error: "digest_audience must be 'admins' or 'community' on weekly_digest" }, { status: 400 })
    }
    update.digest_audience = digest_audience
  }
  // Swap & Sell active-listing cap -- admin-only, swap row only.
  if (swap_listing_cap !== undefined) {
    if (!member.is_admin) return Response.json({ error: "Admins only" }, { status: 403 })
    if (hub_type !== "swap" || !isValidListingCap(swap_listing_cap)) {
      return Response.json({ error: "swap_listing_cap must be a whole number from 1 to 20 on swap" }, { status: 400 })
    }
    update.swap_listing_cap = Number(swap_listing_cap)
  }
  // null is meaningful here — it clears the hub's nominated venue.
  if (location_id !== undefined) update.location_id = location_id
  // Owner/admin-configurable loan cap (Iain, 2026-08-12: don't hardcode the
  // borrow limit for DVD or the Library — both read this per hub_type).
  if (loan_cap !== undefined) update.loan_cap = loan_cap

  const { error } = await supa
    .from("hub_settings")
    .upsert({ hub_type, ...update }, { onConflict: "hub_type" })

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
