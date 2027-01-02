"use client"
import { useEffect, useState } from "react"
import { FormattedText } from "@/lib/textFormatter"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase"
import { authedFetch } from "@/lib/getAuthToken"
import { sydneyTodayStr, isEventPast } from "@/lib/date"
import { useUser } from "@/lib/UserContext"
import { MoviesIcon, SocialIcon, BookClubIcon, BarIcon, InfoIcon, ClubsIcon, SpaceIcon, VotingIcon, SpecialEventsIcon, CommitteeIcon, SurveysIcon, HappeningsNewsIcon, MyStuffIcon, CarIcon } from "@/components/NavIcons"
import HeartButton from "@/components/HeartButton"
import { BAR_ENABLED, SPACE_BOOKINGS_ENABLED } from "@/lib/features"
import { isHtmlContent } from "@/lib/richText"
import { pickHomeVote } from "@/lib/voting"
import { canUseTransport } from "@/lib/transport"

// Home hub grid — kept to at most TWO rows (Iain: mobile vertical space is
// premium). Row 1 = three tiles (span 2 of a 6-col grid), row 2 = three tiles.
// Shed (Phase 3 placeholder) removed from Home 2026-08-12 — never built,
// dropped in favour of the Library hub taking this grid slot.
const HUBS = [
  { key: "movies", label: "Show Time", Icon: MoviesIcon, path: "/movies",      colour: "var(--teal)",       span: 2 },
  { key: "social", label: "Social Hive", Icon: SocialIcon, path: "/social",        colour: "var(--terracotta)", span: 2 },
  { key: "library", label: "Library", Icon: BookClubIcon, path: "/booklibrary/books", colour: "var(--purple)",   span: 2 },
  { key: "clubs",  label: "Groups & Clubs",  Icon: ClubsIcon,  path: "/clubs",         colour: "var(--purple)",     span: 2 },
  { key: "info",   label: "Info",   Icon: InfoIcon,   path: "/info/contacts", colour: "#4e7aab",           span: 2 },
  // My Stuff takes the old "Ask a question" slot (Iain, 2026-10-10). Asking a
  // question moved to the small ? button above Find (components/AskButton.js).
  { key: "mystuff", label: "My Stuff", Icon: MyStuffIcon, path: "/my-stuff",  colour: "var(--amber-dark)", span: 2 },
]

// Render HTML (WYSIWYG) or legacy BBCode content
function HubContent({ text, c1Colour, c2Colour }) {
  if (!text) return null
  if (isHtmlContent(text)) {
    return <span dangerouslySetInnerHTML={{ __html: text }} />
  }
  return <FormattedText text={text} c1Colour={c1Colour} c2Colour={c2Colour} />
}

// Softened 2026-08-28 (Iain feedback, first-impression readability): the
// Main Notice used to be a full solid-amber fill with black text -- high
// contrast on paper (~9:1) but visually loud as the only saturated block on
// an otherwise white/card Home screen, and residents found it hard to read.
// Now uses the same tint + accent-border "shaded callout" treatment as
// Iain's own reference document style, reusing existing design tokens
// (--amber-light, --amber, --text) rather than inventing new colours.
// Base font size bumped 0.95rem -> 1.05rem; admins can go further per-notice
// via RichEditor's new font-size control (see components/RichEditor.js).
function MainNoticeCard({ text, memberName }) {
  if (!text) return null
  return (
    <div style={{
      background: "var(--amber-light)", color: "var(--text)", borderRadius: "14px",
      borderLeft: "5px solid var(--amber)",
      padding: "1.1rem 1.25rem", marginBottom: "0.75rem",
    }}>
      {memberName && (
        <div style={{ fontSize: "0.95rem", fontWeight: 700, opacity: 0.85, marginBottom: "0.45rem" }}>
          Welcome {memberName},
        </div>
      )}
      <div style={{ fontSize: "1.05rem", lineHeight: 1.6 }}>
        <HubContent text={text} c1Colour="var(--teal)" c2Colour="var(--text-dim)" />
      </div>
    </div>
  )
}

function SubNoticeCard({ text }) {
  if (!text) return null
  return (
    <div style={{
      background: "var(--surface)", color: "var(--text)", borderRadius: "12px",
      borderLeft: "4px solid var(--amber)",
      padding: "0.85rem 1.1rem", marginBottom: "0.6rem",
      border: "1px solid var(--border)", borderLeftWidth: "4px", borderLeftColor: "var(--amber)",
      fontSize: "0.95rem", lineHeight: 1.55,
    }}>
      <HubContent text={text} c1Colour="var(--amber-dark)" c2Colour="var(--text-dim)" />
    </div>
  )
}

function HubTiles() {
  const router = useRouter()
  const tile = (h, onClick) => (
    <button key={h.key} onClick={onClick}
      style={{
        gridColumn: `span ${h.span || 2}`,
        background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "12px",
        padding: "0.65rem 0.25rem", display: "flex", flexDirection: "column",
        alignItems: "center", gap: "0.3rem", cursor: "pointer", fontFamily: "inherit",
      }}>
      <span style={{ color: h.colour, height: 36, display: "flex", alignItems: "center", justifyContent: "center", lineHeight: 1, fontSize: h.emoji ? 26 : undefined }}>{h.emoji ? h.emoji : <h.Icon size={36} />}</span>
      <span style={{ fontSize: "0.7rem", fontWeight: 600, color: "var(--text)", lineHeight: 1.2, textAlign: "center" }}>{h.label}</span>
    </button>
  )
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: "0.5rem", marginBottom: "0.75rem", position: "relative" }}>
      {HUBS.map(h => tile(h, () => router.push(h.path)))}
    </div>
  )
}

// Full-width pill below the Home grid (Iain, 2026-08-22, Book_a_Space_Scope_
// v2.md: "New dedicated Home tile -- a full-width pill below the second row
// -- not squeezed into the existing two-row grid"). Same shape as
// BarTabCard below -- reusing that pattern rather than inventing a new
// pill style, per the app's canonical-asset convention. Unlike BarTabCard
// this is NOT opt-in gated -- every resident can use Book a Space.
function SpaceBookingTile() {
  const router = useRouter()
  const [nextEvent, setNextEvent] = useState(undefined) // undefined = loading, null = none

  useEffect(() => {
    let cancelled = false
    async function load() {
      const todayStr = sydneyTodayStr()
      const { data } = await supabase
        .from("events")
        .select("id, title, event_date, event_time")
        .eq("hub_type", "space").eq("archived", false)
        .gte("event_date", todayStr)
        .order("event_date", { ascending: true })
        .order("event_time", { ascending: true })
        .limit(5)
      if (cancelled) return
      setNextEvent((data || []).find(e => !isEventPast(e)) || null)
    }
    load()
    return () => { cancelled = true }
  }, [])

  function label() {
    if (nextEvent === undefined) return "Loading…"
    if (!nextEvent) return "Book a room, or open one up to others"
    const [y, m, d] = nextEvent.event_date.split("-").map(Number)
    const dateStr = new Date(y, m - 1, d).toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" })
    return `Next: ${nextEvent.title} — ${dateStr}`
  }

  return (
    <div onClick={() => router.push("/spaces")} style={{
      background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "14px",
      padding: "1rem 1.25rem", cursor: "pointer", display: "flex",
      alignItems: "center", justifyContent: "space-between", marginTop: "0.5rem", marginBottom: "0.75rem",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
        <span style={{ color: "var(--space)", lineHeight: 0, display: "flex", alignItems: "center" }}><SpaceIcon size={40} /></span>
        <div>
          <div style={{ fontWeight: 700, fontSize: "0.88rem" }}>Book a Space</div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-dim)" }}>{label()}</div>
        </div>
      </div>
      <span style={{ color: "var(--text-dim)", fontSize: "1.1rem" }}>›</span>
    </div>
  )
}

// Full-width pill below the Home grid, same shape as SpaceBookingTile above
// -- Voting is occasional (an election cycle or two a year), not a routine
// tile, so it lives here rather than in the fixed 6-col grid (Iain,
// 2026-09-02: "the option to Show/Hide the HUB so its not a constant").
// Gated entirely on hub_settings.voting.enabled -- an admin-only toggle
// (see app/api/hub-settings/route.js) -- so this renders nothing at all
// until an admin turns Voting on.
function VotingTile({ enabled }) {
  const router = useRouter()
  const [openEvent, setOpenEvent] = useState(undefined) // undefined = loading

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (!enabled) { setOpenEvent(null); return }

      const res = await authedFetch("/api/voting").catch(() => null)
      const json = res ? await res.json().catch(() => ({})) : {}
      if (cancelled) return
      setOpenEvent(pickHomeVote(json.events))
    }
    load()
    return () => { cancelled = true }
  }, [enabled])

  if (!enabled) return null

  function label() {
    if (openEvent === undefined) return "Loading…"
    if (!openEvent) return "No votes yet"
    if (openEvent.status === "published") return `${openEvent.title} — results published`
    const closes = new Date(openEvent.closes_at)
    const dateStr = isNaN(closes.getTime()) ? "" : closes.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short", timeZone: "Australia/Sydney" })
    if (openEvent.status === "closed") return `${openEvent.title} — closed${dateStr ? " " + dateStr : ""}`
    return `${openEvent.title}${dateStr ? " — closes " + dateStr : ""}`
  }

  return (
    <div onClick={() => router.push("/voting")} style={{
      background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "14px",
      padding: "1rem 1.25rem", cursor: "pointer", display: "flex",
      alignItems: "center", justifyContent: "space-between", marginTop: "0.5rem", marginBottom: "0.75rem",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
        <span style={{ color: "var(--voting)", lineHeight: 0, display: "flex", alignItems: "center" }}><VotingIcon size={40} /></span>
        <div>
          <div style={{ fontWeight: 700, fontSize: "0.88rem" }}>Voting</div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-dim)" }}>{label()}</div>
        </div>
      </div>
      <span style={{ color: "var(--text-dim)", fontSize: "1.1rem" }}>›</span>
    </div>
  )
}

// Same shape as VotingTile above -- Special Events is occasional (Iain,
// 2026-09-04: "needs to be a toggle to activate this so it can be off MOST
// of the time and not clutter the UI"). Gated entirely on
// hub_settings.special.enabled, so this renders nothing at all until an
// admin turns Special Events on via /special-events/manage.
function SpecialEventsTile({ enabled }) {
  const router = useRouter()
  const [nextEvent, setNextEvent] = useState(undefined) // undefined = loading

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (!enabled) { setNextEvent(null); return }

      const todayStr = sydneyTodayStr()
      const { data } = await supabase
        .from("events")
        .select("id, title, event_date, event_time")
        .eq("hub_type", "special").eq("archived", false)
        .gte("event_date", todayStr)
        .order("event_date", { ascending: true })
        .order("event_time", { ascending: true })
        .limit(5)
      if (cancelled) return
      setNextEvent((data || []).find(e => !isEventPast(e)) || null)
    }
    load()
    return () => { cancelled = true }
  }, [enabled])

  if (!enabled) return null

  function label() {
    if (nextEvent === undefined) return "Loading…"
    if (!nextEvent) return "No upcoming Special Event"
    const d = new Date(nextEvent.event_date + "T00:00:00")
    const dateStr = isNaN(d.getTime()) ? "" : ` — ${d.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" })}`
    return `${nextEvent.title}${dateStr}`
  }

  return (
    <div onClick={() => router.push("/special-events")} style={{
      background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "14px",
      padding: "1rem 1.25rem", cursor: "pointer", display: "flex",
      alignItems: "center", justifyContent: "space-between", marginTop: "0.5rem", marginBottom: "0.75rem",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
        <span style={{ color: "var(--special)", lineHeight: 0, display: "flex", alignItems: "center" }}><SpecialEventsIcon size={40} /></span>
        <div>
          <div style={{ fontWeight: 700, fontSize: "0.88rem" }}>Special Events</div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-dim)" }}>{label()}</div>
        </div>
      </div>
      <span style={{ color: "var(--text-dim)", fontSize: "1.1rem" }}>›</span>
    </div>
  )
}

// Transport Needs (migration 150, Iain 2026-12-10). Same full-width pill
// as the tiles above. Renders nothing unless the switch lets this resident
// use it (Off / Admins / Everyone, Admin › Occasional Activities).
// Whether it shows comes with the page's own settings (BUG-117): it used to
// ask the server itself after the page was up, so it popped in late. Only
// the count underneath may still be loading. info: undefined = loading.
function TransportTile({ enabled, info }) {
  const router = useRouter()

  if (!enabled || info?.canUse === false) return null
  const n = info?.openCount || 0
  return (
    <div onClick={() => router.push("/transport")} style={{
      background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "14px",
      padding: "1rem 1.25rem", cursor: "pointer", display: "flex",
      alignItems: "center", justifyContent: "space-between", marginTop: "0.5rem", marginBottom: "0.75rem",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
        <span style={{ color: "var(--transport)", lineHeight: 0, display: "flex", alignItems: "center" }}><CarIcon size={40} /></span>
        <div>
          <div style={{ fontWeight: 700, fontSize: "0.88rem" }}>Transport Needs</div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-dim)" }}>
            {info === undefined ? "Loading…" : n === 0 ? "Need a lift? Ask here" : n === 1 ? "1 neighbour needs a lift" : `${n} neighbours need a lift`}
          </div>
        </div>
      </div>
      <span style={{ color: "var(--text-dim)", fontSize: "1.1rem" }}>›</span>
    </div>
  )
}

// Same shape as VotingTile/SpecialEventsTile above -- Committee Notice Board
// (Social_Hive_Committee_Notice_Board_Scope_v3_FINAL, Iain 2026-09-07) is
// also occasional, hidden until an admin turns it on via hub_settings.
// Shows the latest (pinned-first) post's snippet instead of an event date.
function CommitteeTile({ enabled }) {
  const router = useRouter()
  const [latest, setLatest] = useState(undefined) // undefined = loading

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (!enabled) { setLatest(null); return }

      const res = await authedFetch("/api/committee").catch(() => null)
      const json = res ? await res.json().catch(() => ({})) : {}
      if (cancelled) return
      setLatest((json.posts || [])[0] || null)
    }
    load()
    return () => { cancelled = true }
  }, [enabled])

  if (!enabled) return null

  function label() {
    if (latest === undefined) return "Loading…"
    if (!latest) return "No committee updates yet"
    const plain = (latest.content || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()
    return plain.length > 60 ? plain.slice(0, 58) + "…" : plain
  }

  return (
    <div onClick={() => router.push("/committee")} style={{
      background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "14px",
      padding: "1rem 1.25rem", cursor: "pointer", display: "flex",
      alignItems: "center", justifyContent: "space-between", marginTop: "0.5rem", marginBottom: "0.75rem",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
        <span style={{ color: "var(--committee)", lineHeight: 0, display: "flex", alignItems: "center" }}><CommitteeIcon size={40} /></span>
        <div>
          <div style={{ fontWeight: 700, fontSize: "0.88rem" }}>Committee</div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-dim)" }}>{label()}</div>
        </div>
      </div>
      <span style={{ color: "var(--text-dim)", fontSize: "1.1rem" }}>›</span>
    </div>
  )
}

// Same shape as VotingTile/SpecialEventsTile/CommitteeTile above -- Surveys
// (Social_Hive_Surveys_Scope_Answered.md, Iain 2026-09-08) is also
// occasional, hidden until an admin turns it on via hub_settings.surveys.
// Shows the currently-open survey (if any), same "no live event = plain
// fallback line" convention as VotingTile.
function SurveysTile({ enabled }) {
  const router = useRouter()
  const [openSurvey, setOpenSurvey] = useState(undefined) // undefined = loading

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (!enabled) { setOpenSurvey(null); return }

      const res = await authedFetch("/api/surveys").catch(() => null)
      const json = res ? await res.json().catch(() => ({})) : {}
      if (cancelled) return
      setOpenSurvey((json.surveys || []).find(s => s.status === "open") || null)
    }
    load()
    return () => { cancelled = true }
  }, [enabled])

  if (!enabled) return null

  function label() {
    if (openSurvey === undefined) return "Loading…"
    if (!openSurvey) return "No survey is currently open"
    const closes = new Date(openSurvey.closes_at)
    const closesStr = isNaN(closes.getTime()) ? "" : ` — closes ${closes.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" })}`
    return `${openSurvey.title}${closesStr}`
  }

  return (
    <div onClick={() => router.push("/surveys")} style={{
      background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "14px",
      padding: "1rem 1.25rem", cursor: "pointer", display: "flex",
      alignItems: "center", justifyContent: "space-between", marginTop: "0.5rem", marginBottom: "0.75rem",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
        <span style={{ color: "var(--surveys)", lineHeight: 0, display: "flex", alignItems: "center" }}><SurveysIcon size={40} /></span>
        <div>
          <div style={{ fontWeight: 700, fontSize: "0.88rem" }}>Surveys</div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-dim)" }}>{label()}</div>
        </div>
      </div>
      <span style={{ color: "var(--text-dim)", fontSize: "1.1rem" }}>›</span>
    </div>
  )
}

// Happenings News tile (Iain, 2026-09-21): deliberately LARGER than every
// other Home tile above -- "large enough to show at least part of the
// post's written content as well as a photo... 50/50 split Text/Photo" when
// the latest post has a photo, all-text when it doesn't. Gated on the
// env-resolved `live` flag (isHappeningsNewsLive), not raw `enabled` --
// same Preview/Production independence every other piece of this hub
// respects. Renders nothing at all until an admin turns it on for THIS
// deployment via /happenings-news/manage.
function HappeningsNewsTile({ live, initialPost }) {
  const router = useRouter()
  // Loaded by HomePage before the page renders (2026-10-07, Iain): this tile
  // sits above the hub grid, so if it popped in late it shoved the grid down
  // just as residents tapped a tile. Local state only so the heart can update.
  const [post, setPost] = useState(initialPost ?? null)
  useEffect(() => { setPost(initialPost ?? null) }, [initialPost])

  if (!live) return null

  const snippet = post?.content ? (post.content.length > 160 ? post.content.slice(0, 160).trimEnd() + "…" : post.content) : null

  return (
    <div onClick={() => router.push("/happenings-news")} style={{
      background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "14px",
      overflow: "hidden", cursor: "pointer", display: "flex", minHeight: 128,
      marginTop: "0.5rem", marginBottom: "0.75rem", borderLeft: "4px solid var(--happenings-news)",
    }}>
      <div style={{ flex: post?.primary_photo ? "0 0 50%" : "1 1 100%", padding: "1rem 1.1rem", display: "flex", flexDirection: "column", justifyContent: "center", minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", marginBottom: "0.35rem" }}>
          <span style={{ color: "var(--happenings-news)", lineHeight: 0, display: "flex" }}><HappeningsNewsIcon size={22} /></span>
          <span style={{ fontWeight: 800, fontSize: "0.82rem", textTransform: "uppercase", letterSpacing: "0.04em", color: "var(--happenings-news)" }}>Happenings News</span>
        </div>
        {!post ? (
          <div style={{ fontSize: "0.85rem", color: "var(--text-dim)" }}>No recaps posted yet — check back after the next event.</div>
        ) : (
          <>
            {/* Title + heart share one row (vertical space); wraps at large
                text sizes so the heart never falls off-screen. Hearting from
                Home added 2026-10-05 (Iain); HeartButton stops the tap from
                also opening the feed. */}
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 6, flexWrap: "wrap", marginBottom: "0.25rem" }}>
              <div style={{ fontWeight: 700, fontSize: "0.92rem", minWidth: 0, flex: "1 1 auto" }}>{post.event?.title || "Recent event"}</div>
              <HeartButton postId={post.id} count={post.heart_count || 0} hearted={!!post.hearted_by_me} size="sm"
                onChange={({ count, hearted }) => setPost(p => ({ ...p, heart_count: count, hearted_by_me: hearted }))} />
            </div>
            <div style={{ fontSize: "0.82rem", color: "var(--text-dim)", lineHeight: 1.4 }}>{snippet}</div>
          </>
        )}
      </div>
      {post?.primary_photo && (
        <div style={{ flex: "0 0 50%", minWidth: 0 }}>
          <img src={post.primary_photo.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        </div>
      )}
    </div>
  )
}

function BarTabCard({ memberId }) {
  const router = useRouter()
  const [openTotal,    setOpenTotal]    = useState(null)
  const [outstanding,  setOutstanding]  = useState(0)

  useEffect(() => {
    if (!memberId) return
    async function load() {
      // Open (unreconciled) tab total
      const { data: openData } = await supabase
        .from("bar_tabs")
        .select("bar_products(price)")
        .eq("member_id", memberId)
        .is("reconciliation_id", null)
      const open = (openData || []).reduce((acc, row) => acc + parseFloat(row.bar_products?.price || 0), 0)
      setOpenTotal(open)

      // Outstanding: reconciled but unpaid
      const { data: reconTabs } = await supabase
        .from("bar_tabs")
        .select("quantity, reconciliation_id, bar_products(price)")
        .eq("member_id", memberId)
        .not("reconciliation_id", "is", null)
      const { data: paidPayments } = await supabase
        .from("bar_member_payments")
        .select("reconciliation_id")
        .eq("member_id", memberId)
      const paidIds = new Set((paidPayments || []).map(p => p.reconciliation_id))
      const out = (reconTabs || [])
        .filter(t => !paidIds.has(t.reconciliation_id))
        .reduce((acc, row) => acc + parseFloat(row.bar_products?.price || 0) * (row.quantity || 1), 0)
      setOutstanding(out)
    }
    load()
  }, [memberId])

  const hasOutstanding = outstanding > 0
  const grandTotal     = (openTotal || 0) + outstanding
  const loading        = openTotal === null

  function label() {
    if (loading) return "Loading..."
    if (hasOutstanding) return "$" + outstanding.toFixed(2) + " balance due — tap to view"
    if (grandTotal === 0) return "No open items"
    return "$" + grandTotal.toFixed(2) + " on your tab"
  }

  return (
    <div onClick={() => router.push("/bar")} style={{
      background: hasOutstanding ? "rgba(102,29,77,0.06)" : "var(--surface)",
      border: "1px solid " + (hasOutstanding ? "var(--wine)" : "var(--border)"),
      borderRadius: "14px",
      padding: "1rem 1.25rem", cursor: "pointer", display: "flex",
      alignItems: "center", justifyContent: "space-between", marginTop: "0.5rem",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
        <span style={{ color: "var(--wine)", lineHeight: 0 }}><BarIcon size={28} /></span>
        <div>
          <div style={{ fontWeight: 700, fontSize: "0.88rem" }}>My Bar Tab</div>
          <div style={{ fontSize: "0.75rem", color: hasOutstanding ? "var(--wine-dark)" : "var(--text-dim)" }}>
            {label()}
          </div>
        </div>
      </div>
      <span style={{ color: hasOutstanding ? "var(--wine)" : "var(--text-dim)", fontSize: "1.1rem" }}>›</span>
    </div>
  )
}

export default function HomePage() {
  const { member, memberName, barOptIn, memberId } = useUser()
  const [mainText, setMainText] = useState("")
  const [subTexts, setSubTexts] = useState([])
  const [loading,  setLoading]  = useState(true)
  const [hubs,     setHubs]     = useState({})
  const [newsPost, setNewsPost] = useState(null)
  const [transportInfo, setTransportInfo] = useState(undefined)

  // Everything that decides the page's LAYOUT loads before anything shows
  // (2026-10-07, Iain): tiles used to appear first and Happenings News
  // popped in above them a moment later, so residents tapped the wrong
  // thing. Settings and the latest news post load in parallel (the news
  // API doesn't depend on the live flag), then the page renders top to
  // bottom in one go. Occasional tiles get their on/off flag from here
  // rather than each refetching settings and popping in late.
  useEffect(() => {
    let cancelled = false
    const settingsP = fetch("/api/hub-settings").then(r => r.json())
    const newsP = authedFetch("/api/happenings-news?limit=1")
      .then(r => r.json()).catch(() => ({}))
    // Started with the rest but not waited for: it only fills in the count
    // on the Transport Needs tile, never whether the tile is there.
    authedFetch("/api/transport?view=summary").then(r => r.ok ? r.json() : null)
      .catch(() => null).then(d => { if (!cancelled) setTransportInfo(d) })
    Promise.all([settingsP, newsP])
      .then(([d, news]) => {
        if (cancelled) return
        setHubs(d || {})
        setNewsPost(d?.happenings_news?.live ? ((news?.posts || [])[0] || null) : null)
        // Admin's Page Texts "Shown to residents" switch (2026-09-22) --
        // treat a disabled Home section exactly like no text was ever
        // saved, so it falls through to the plain one-line greeting below
        // rather than rendering the saved (but hidden) copy.
        const homeEnabled = d.home?.enabled !== false
        setMainText(homeEnabled ? (d.home?.text || "") : "")
        setSubTexts(homeEnabled && Array.isArray(d.home?.subs) ? d.home.subs.filter(Boolean) : [])
        setLoading(false)
      })
      .catch(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const firstName = member?.name?.split(" ")[0] || "there"

  return (
    <div style={{ padding: "1.25rem 1rem 6rem" }}>
      {loading ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
          {[72, 48, 96, 56].map((h, i) => (
            <div key={i} style={{ height: h, borderRadius: "12px", background: "var(--surface2)" }} />
          ))}
        </div>
      ) : (
        <>
          {/* Primary notice -- when no text is saved (or the section is
              hidden), this must take exactly one line of height, not a
              placeholder card (Iain, 2026-09-22: was rendering an extra
              bordered "No announcements right now" box even with nothing
              to show). No box, no border, no padding beyond the same
              bottom margin the real card uses. */}
          {mainText
            ? <MainNoticeCard text={mainText} memberName={memberName} />
            : (
              <div style={{
                fontSize: "0.95rem", fontWeight: 700, color: "var(--text)",
                opacity: 0.85, margin: "0 0 0.75rem", lineHeight: 1.3,
              }}>
                Welcome{memberName ? ` ${memberName}` : ""},
              </div>
            )
          }

          {/* Happenings News -- deliberately above the hub grid, larger
              than every tile in it (see HappeningsNewsTile's own comment) */}
          <HappeningsNewsTile live={!!hubs?.happenings_news?.live} initialPost={newsPost} />

          {/* Hub tiles — between main and sub notices */}
          <HubTiles />

          {/* Book a Space — full-width pill, not part of the two-row grid (feature parked, see lib/features.js) */}
          {SPACE_BOOKINGS_ENABLED && <SpaceBookingTile />}
          <VotingTile enabled={!!hubs?.voting?.enabled} />
          <SpecialEventsTile enabled={!!hubs?.special?.enabled} />
          <CommitteeTile enabled={!!hubs?.committee?.enabled} />
          <SurveysTile enabled={!!hubs?.surveys?.enabled} />
          <TransportTile enabled={canUseTransport(hubs?.transport?.mode, { isAdmin: !!member?.is_admin })} info={transportInfo} />

          {/* Sub notices */}
          {subTexts.map((t, i) => <SubNoticeCard key={i} text={t} />)}

          {/* Bar tab — only for opted-in members (feature parked, see lib/features.js) */}
          {BAR_ENABLED && barOptIn && memberId && <BarTabCard memberId={memberId} />}
        </>
      )}
    </div>
  )
}
