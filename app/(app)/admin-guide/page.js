"use client"
import { useState, useEffect, useMemo, useRef } from "react"
import { useRouter } from "next/navigation"
import { useUser } from "@/lib/UserContext"
import { BAR_ENABLED } from "@/lib/features"

const PRINT_STYLE = `
  @media print {
    .no-print { display: none !important; }
    .print-break { page-break-before: always; break-before: page; }
    body { background: #fff !important; }
    section { break-inside: avoid; page-break-inside: avoid; }
    h2 { page-break-after: avoid; break-after: avoid; }
    a { color: inherit !important; text-decoration: none !important; }
  }
`

const amber  = "#c8791a"
const text   = "#2d2d2d"
const muted  = "#666"
const border = "#e2e8f0"
const bg     = "#faf8f5"

// This guide documents what the admin panel and admin-only screens actually
// DO — the resulting behaviour of each setting/toggle — checked line-by-line
// against the live source (app/(app)/admin/page.js, lib/clubs.js, lib/spaces.js,
// lib/questionRouting.js, ResidentEditPanel.js, and the screens they feed)
// rather than paraphrased from the field labels. Where a setting's behaviour
// surprised even the person who requested this guide (Request Only being a
// self-declaration, not an approval queue), that's flagged explicitly rather
// than smoothed over — the whole point of this page is that "what it's
// called" and "what it does" aren't always the same thing.
//
// See CLAUDE.md's "Known Dead Code — Left In Place" note (2026-08-18) for the
// one thing this guide deliberately does NOT describe: an unreachable,
// unused Notices tab that isn't part of either real notice system in
// Section 11.

const RAW_SECTIONS = [
  {
    id: "getting-in", num: 1, title: "Getting to Admin",
    subs: [
      { title: "Who sees this",           id: "sub-admin-who" },
      { title: "Opening the Admin panel", id: "sub-admin-open" },
    ],
  },
  {
    id: "pagetexts", num: 2, title: "Hub Settings — Page Texts (Wording Across the App)",
    subs: [
      { title: "Happenings Home — the Main & Sub Notices", id: "sub-pt-home" },
      { title: "Show Time, Social Hive & Library wording", id: "sub-pt-other" },
      { title: "Shown to residents — hiding text without deleting it", id: "sub-pt-toggle" },
      { title: "Loan caps — what happens at the limit", id: "sub-pt-loancap" },
      { title: "Adding books — when the search can't find one", id: "sub-pt-addbook" },
    ],
  },
  {
    id: "showtime", num: 3, title: "Show Time Admin",
    subs: [
      { title: "Suggested — read-only, no actions here", id: "sub-st-suggested" },
      { title: "Suggestions list — tabs, Others, retiring, vote spread", id: "sub-st-suggestions-list" },
      { title: "Ownership — what adding a record actually changes", id: "sub-st-ownership" },
      { title: "Streaming — what the service list controls", id: "sub-st-streaming" },
    ],
  },
  {
    id: "bookclub", num: 4, title: "Book Club — Outstanding Books (Book Club › Manage)",
    subs: [
      { title: "Where it lives now, and who can use it", id: "sub-bc-scope" },
      { title: 'What “Mark returned” actually does', id: "sub-bc-tracking" },
    ],
  },
  {
    id: "clubs", num: 5, title: "Groups & Clubs Admin",
    subs: [
      { title: "Creating and editing a club", id: "sub-clubs-create" },
      { title: "Archiving a club",             id: "sub-clubs-archive" },
      { title: "The 8 per-club behaviour toggles, one by one", id: "sub-clubs-flags" },
      { title: "Club Notices live on the club's own page — not here", id: "sub-clubs-notices" },
    ],
  },
  {
    id: "owners", num: 6, title: "Hub Settings — Owners (Who Gets Each Hub's Questions)",
    subs: [
      { title: "What assigning an Owner actually routes", id: "sub-owners-how" },
      { title: "The fallback chain when nobody's assigned", id: "sub-owners-fallback" },
      { title: "Hive Funds ledger — who can see it", id: "sub-owners-hivefunds" },
    ],
  },
  {
    id: "locations", num: 7, title: "Locations",
    subs: [
      { title: "Capacity is advisory only — it never blocks", id: "sub-loc-capacity" },
      { title: "Closed — exactly what it blocks and for whom", id: "sub-loc-closed" },
      { title: "Request Only — corrected: it is NOT an approval queue", id: "sub-loc-requestonly" },
      { title: "Bookings — the combined venue view",             id: "sub-loc-bookings" },
    ],
  },
  {
    id: "tools", num: 8, title: "Show Time — Pick a Film & DVD Library Enrichment",
    subs: [
      { title: "Pick a Film — the Fair Pick ranking", id: "sub-tools-fairpick" },
      { title: "Pick a Film settings", id: "sub-tools-fairpick-settings" },
      { title: "Running enrichment",   id: "sub-tools-run" },
      { title: "Failure catalogue",    id: "sub-tools-fail" },
    ],
  },
  {
    id: "accounts", num: 9, title: "Resident Accounts — Info › Contacts",
    subs: [
      { title: "Every field you can edit, and what it affects", id: "sub-acc-edit" },
      { title: "Deactivate vs. Delete — not interchangeable", id: "sub-acc-remove" },
      { title: "Adding a resident — Add Resident", id: "sub-acc-create" },
      { title: "Reset PIN — what it forces on next login", id: "sub-acc-pin" },
      { title: "Residents › Sign-in Help — welcome cards and packs", id: "sub-acc-welcome" },
      { title: "Exporting the list — Export button", id: "sub-acc-export" },
      { title: "Admin badge — seeing who is Admin at a glance", id: "sub-acc-adminbadge" },
      { title: "Info › Documents — editing a document", id: "sub-acc-docedit" },
      { title: "Recommend a Trade — switch, trade types, removing a trade", id: "sub-acc-trades" },
    ],
  },
  {
    id: "hidename", num: 10, title: "Private / Hide Name — Where It Actually Applies",
    subs: [
      { title: "What toggling it on does, and doesn't, hide", id: "sub-hide-name" },
      { title: "Weekly digest and invites", id: "sub-hide-digest" },
    ],
  },
  {
    id: "occasional", num: 11, title: "Occasional Activities — Voting & Special Events",
    subs: [
      { title: "Why this tile exists", id: "sub-occ-why" },
      { title: "Turning a hub on or off", id: "sub-occ-toggle" },
      { title: "Show Time: residents add showings", id: "sub-occ-showtime" },
      { title: "Transport Needs — switch and helpers", id: "sub-occ-transport" },
    ],
  },
  {
    id: "notices-ref", num: 12, title: "Quick Reference — the Two Real Notice Systems",
    subs: [
      { title: "Home banner vs. Club notices", id: "sub-notices-ref" },
    ],
  },
  {
    id: "interests", num: 13, title: "Interests & Skills (Admin › Interests & Skills)",
    subs: [
      { title: "Interests vs Skills", id: "sub-int-skills" },
      { title: "What residents see", id: "sub-int-what" },
      { title: "Reviewing suggestions — Approve, Merge, Reject", id: "sub-int-review" },
      { title: "Managing the list — Add, Rename, Retire", id: "sub-int-list" },
    ],
  },
  {
    id: "streets", num: 14, title: "Streets — House Numbers & Street Names (Admin › Locations › Streets)",
    subs: [
      { title: "Why there's a street list", id: "sub-streets-why" },
      { title: "Adding, renaming and deleting streets", id: "sub-streets-manage" },
      { title: "House numbers — numbers only", id: "sub-streets-numbers" },
    ],
  },
  {
    id: "newfeatures", num: 15, title: "New Features — Announcing What's New (Admin › New Features)",
    subs: [
      { title: "How an announcement gets made", id: "sub-nf-how" },
      { title: "Approving, editing and rejecting", id: "sub-nf-approve" },
      { title: "The on/off switch and who gets it", id: "sub-nf-switch" },
      { title: "Where it ends up — Documents › New Features", id: "sub-nf-folder" },
    ],
  },
  {
    id: "proposals", num: 16, title: "Group Proposals — New Groups Suggested by Residents (Admin › Groups & Clubs › Proposals)",
    subs: [
      { title: "How a proposal becomes a club", id: "sub-gp-flow" },
      { title: "Approving, editing and declining", id: "sub-gp-review" },
      { title: "Creating the club", id: "sub-gp-create" },
      { title: "The threshold and the 60-day limit", id: "sub-gp-threshold" },
    ],
  },
  {
    id: "swap", num: 17, title: "Swap & Sell (Admin › Occasional Activities › Swap & Sell)",
    subs: [
      { title: "Turning it on", id: "sub-swap-on" },
      { title: "The listing cap", id: "sub-swap-cap" },
      { title: "Reports, hiding and blocking", id: "sub-swap-reports" },
      { title: "What admins can and can't see", id: "sub-swap-privacy" },
    ],
  },
]

const SECTIONS = (() => {
  let n = 0
  return RAW_SECTIONS
    .filter(s => BAR_ENABLED || s.id !== "bar")
    .map(s => (s.num === "—" ? s : { ...s, num: ++n }))
})()

function Section({ id, num, title, children }) {
  return (
    <section id={id} style={{ marginBottom: "3rem" }}>
      <h2 style={{
        fontSize: "1.1rem", fontWeight: 800, color: amber, margin: "0 0 1rem",
        paddingBottom: "0.5rem", borderBottom: `3px solid ${amber}`,
        display: "flex", alignItems: "center", gap: "0.6rem",
      }}>
        {num !== "—" && (
          <span style={{
            display: "inline-flex", alignItems: "center", justifyContent: "center",
            width: 28, height: 28, borderRadius: "50%", background: amber, color: "#fff",
            fontSize: "0.8rem", fontWeight: 800, flexShrink: 0,
          }}>{num}</span>
        )}
        {title}
      </h2>
      {children}
    </section>
  )
}

function Subsection({ id, title, children }) {
  return (
    <div id={id} style={{ marginBottom: "1.75rem", paddingLeft: "0.5rem", borderLeft: `3px solid ${border}`, scrollMarginTop: "1rem" }}>
      <h3 style={{ fontSize: "0.9rem", fontWeight: 700, color: text, margin: "0 0 0.75rem" }}>{title}</h3>
      {children}
    </div>
  )
}

function Step({ children }) {
  return (
    <div style={{ marginBottom: "1rem" }}>
      <p style={{ fontSize: "0.88rem", color: "#444", lineHeight: 1.7, margin: 0 }}>{children}</p>
    </div>
  )
}

// One setting/toggle + its resulting behaviour, laid out as a small card so
// "what it's called" and "what happens when it's on" are visually distinct.
function FlagCard({ name, children }) {
  return (
    <div style={{ background: "#fff", border: `1px solid ${border}`, borderRadius: 10, padding: "0.85rem 1rem", marginBottom: "0.75rem" }}>
      <div style={{ fontSize: "0.82rem", fontWeight: 800, color: amber, marginBottom: "0.4rem" }}>{name}</div>
      <div style={{ fontSize: "0.86rem", color: "#444", lineHeight: 1.65 }}>{children}</div>
    </div>
  )
}

function InfoBox({ children }) {
  return (
    <div style={{
      background: "#fdf3e7", border: `1px solid ${amber}`, borderRadius: 10,
      padding: "0.75rem 1rem", marginBottom: "1rem", fontSize: "0.85rem", color: "#7a4a0e", lineHeight: 1.65,
    }}>{children}</div>
  )
}

function WarnBox({ children }) {
  return (
    <div style={{
      background: "#fdecea", border: "1px solid #e53e3e", borderRadius: 10,
      padding: "0.75rem 1rem", marginBottom: "1rem", fontSize: "0.85rem", color: "#8a2a22", lineHeight: 1.65,
    }}>{children}</div>
  )
}

// Same searchable-DOM approach as /help-guide -- no separate content copy to
// keep in sync, built once after mount from what's actually rendered.
function buildSearchIndex(sections) {
  const index = []
  for (const sec of sections) {
    const secEl = typeof document !== "undefined" ? document.getElementById(sec.id) : null
    if (secEl) {
      const clone = secEl.cloneNode(true)
      clone.querySelectorAll('[id^="sub-"]').forEach(n => n.remove())
      const t = (clone.textContent || "").replace(/\s+/g, " ").trim()
      if (t) index.push({ id: sec.id, title: sec.title, sectionTitle: sec.title, text: t })
    }
    for (const sub of sec.subs || []) {
      const el = typeof document !== "undefined" ? document.getElementById(sub.id) : null
      if (!el) continue
      const t = (el.textContent || "").replace(/\s+/g, " ").trim()
      index.push({ id: sub.id, title: sub.title, sectionTitle: sec.title, text: t })
    }
  }
  return index
}

function searchIndex(index, query) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const results = []
  for (const entry of index) {
    const titleLc = entry.title.toLowerCase()
    const textLc = entry.text.toLowerCase()
    const inTitle = words.every(w => titleLc.includes(w))
    const inBody = words.every(w => titleLc.includes(w) || textLc.includes(w))
    if (!inBody) continue
    results.push({ ...entry, score: inTitle ? 2 : 1 })
  }
  results.sort((a, b) => b.score - a.score)
  return results.slice(0, 8)
}

function snippetFor(entry, query) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  const textLc = entry.text.toLowerCase()
  let hitAt = -1
  for (const w of words) {
    const i = textLc.indexOf(w)
    if (i !== -1 && (hitAt === -1 || i < hitAt)) hitAt = i
  }
  const WINDOW = 70
  let start = hitAt === -1 ? 0 : Math.max(0, hitAt - WINDOW)
  let snippet = entry.text.slice(start, start + WINDOW * 2)
  if (start > 0) snippet = "…" + snippet
  if (start + WINDOW * 2 < entry.text.length) snippet = snippet + "…"
  const re = new RegExp(`(${words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "ig")
  const parts = snippet.split(re)
  return parts.map((part, i) =>
    words.some(w => part.toLowerCase() === w)
      ? <mark key={i} style={{ background: "#f6dcae", color: text, borderRadius: 3, padding: "0 2px" }}>{part}</mark>
      : <span key={i}>{part}</span>
  )
}

export default function AdminGuidePage() {
  const { member, loading } = useUser()
  const router = useRouter()

  useEffect(() => {
    if (!loading && member && !member.is_admin) router.replace('/home')
  }, [member, loading, router])

  const [tocOpen, setTocOpen] = useState(true)
  const [query, setQuery] = useState("")
  const [searchReady, setSearchReady] = useState(false)
  const indexRef = useRef([])

  useEffect(() => {
    if (loading || !member?.is_admin) return
    indexRef.current = buildSearchIndex(SECTIONS)
    setSearchReady(true)
  }, [loading, member])

  const results = useMemo(() => {
    if (!searchReady || query.trim().length < 2) return []
    return searchIndex(indexRef.current, query)
  }, [query, searchReady])

  const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })
  const goToResult = (id) => { scrollTo(id); setQuery("") }

  const tocBtnStyle = { background: "none", border: "none", cursor: "pointer", fontFamily: "inherit", padding: 0, textAlign: "left", textDecoration: "underline" }

  // Auth gate is inherited from app/(app)/layout.js (redirects to /login with
  // no session); this is the admin-only gate on top of that, same pattern as
  // AdminPage itself.
  if (loading || !member) return null
  if (!member.is_admin) return null

  return (
    <>
      <style>{PRINT_STYLE}</style>
      <div style={{ minHeight: "100vh", background: bg, fontFamily: "'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif", color: text }}>

        <header style={{ background: `linear-gradient(135deg, ${amber} 0%, #a35f10 100%)`, color: "#fff", padding: "2rem 1.5rem 1.75rem", position: "relative" }}>
          <button className="no-print" onClick={() => window.print()} style={{
            position: "absolute", top: "1rem", right: "1rem", padding: "0.45rem 1rem",
            background: "rgba(255,255,255,0.2)", color: "#fff", border: "1px solid rgba(255,255,255,0.4)",
            borderRadius: 20, fontSize: "0.78rem", fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
          }}>↓ Save as PDF</button>

          <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1rem" }}>
            <img src="/logo_hex_bee.png" alt="" style={{ width: 52, height: 52, filter: "brightness(0) invert(1) opacity(0.9)" }} />
            <div>
              <div style={{ fontSize: "0.65rem", fontWeight: 700, letterSpacing: "0.18em", opacity: 0.8, textTransform: "uppercase", marginBottom: 2 }}>Element Happenings</div>
              <div style={{ fontSize: "1.6rem", fontWeight: 900, lineHeight: 1.1 }}>Administration Manual</div>
            </div>
          </div>

          <p style={{ fontSize: "0.9rem", lineHeight: 1.65, opacity: 0.92, margin: 0, maxWidth: 560 }}>
            Every option in Admin, and the exact behaviour it triggers — not just what it's called.
            Checked against the live app, not written from memory. Visible only to accounts with admin
            rights.
          </p>
        </header>

        <div className="no-print" style={{ background: "#fff", borderBottom: `1px solid ${border}`, padding: "0.85rem 1.25rem", position: "relative" }}>
          <input
            type="text" value={query} onChange={e => setQuery(e.target.value)}
            placeholder="🔍 Search the manual… (e.g. “loan cap”, “request only”, “deactivate”)"
            style={{ width: "100%", padding: "0.65rem 0.9rem", borderRadius: 10, border: `1px solid ${border}`, background: bg, color: text, fontSize: "0.88rem", fontFamily: "inherit", boxSizing: "border-box" }}
          />
          {query.trim().length >= 2 && (
            <div style={{ position: "absolute", left: "1.25rem", right: "1.25rem", top: "calc(100% - 0.4rem)", background: "#fff", border: `1px solid ${border}`, borderRadius: 10, boxShadow: "0 8px 24px rgba(0,0,0,0.12)", zIndex: 20, maxHeight: "60vh", overflowY: "auto" }}>
              {results.length === 0 ? (
                <div style={{ padding: "1rem", fontSize: "0.85rem", color: muted }}>No matches for "{query}". Try a different word, or browse the sections below.</div>
              ) : results.map(r => (
                <button key={r.id} onClick={() => goToResult(r.id)} style={{ display: "block", width: "100%", textAlign: "left", padding: "0.7rem 0.9rem", background: "none", border: "none", borderBottom: `1px solid ${border}`, cursor: "pointer", fontFamily: "inherit" }}>
                  <div style={{ fontSize: "0.7rem", color: muted, textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 2 }}>
                    {r.sectionTitle}{r.title !== r.sectionTitle ? ` › ${r.title}` : ""}
                  </div>
                  <div style={{ fontSize: "0.82rem", color: "#444", lineHeight: 1.5 }}>{snippetFor(r, query)}</div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div style={{ background: "#fff", borderBottom: `1px solid ${border}` }}>
          <button className="no-print" onClick={() => setTocOpen(v => !v)} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0.85rem 1.25rem", background: "none", border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: "0.85rem", fontWeight: 700, color: text, borderBottom: tocOpen ? `1px solid ${border}` : "none" }}>
            <span>📋 Contents</span>
            <span style={{ fontSize: "0.75rem", color: muted }}>{tocOpen ? "▲ hide" : "▼ show"}</span>
          </button>
          <div style={{ display: tocOpen ? "block" : "none" }}>
            <ol style={{ margin: 0, padding: "0.75rem 1.25rem 1rem 2.5rem", listStyle: "none" }}>
              {SECTIONS.map(s => (
                <li key={s.id} style={{ marginBottom: "0.6rem" }}>
                  <button className="no-print" onClick={() => scrollTo(s.id)} style={{ ...tocBtnStyle, fontSize: "0.88rem", color: amber, fontWeight: 700, textDecorationColor: "rgba(200,121,26,0.3)" }}>
                    {s.num !== "—" ? `${s.num}. ` : ""}{s.title}
                  </button>
                  {s.subs && s.subs.length > 0 && (
                    <ul style={{ margin: "0.3rem 0 0 1rem", padding: 0, listStyle: "none" }}>
                      {s.subs.map(sub => (
                        <li key={sub.id} style={{ marginBottom: "0.15rem" }}>
                          <button className="no-print" onClick={() => scrollTo(sub.id)} style={{ ...tocBtnStyle, fontSize: "0.79rem", color: "#a35f10", fontWeight: 500, textDecorationColor: "rgba(200,121,26,0.2)" }}>
                            › {sub.title}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div style={{ maxWidth: 640, margin: "0 auto", padding: "2rem 1.25rem 4rem" }}>

          <Section id="getting-in" num={1} title="Getting to Admin">
            <Subsection id="sub-admin-who" title="Who sees this">
              <Step>
                Admin rights are set per account (the <strong>is_admin</strong> flag on your member
                record) — this manual, the Admin panel, and every screen it covers are only visible if
                your account has that flag set. Everyone else who opens this page is redirected straight
                back to Home; there is no partial/read-only admin access.
              </Step>
            </Subsection>
            <Subsection id="sub-admin-open" title="Opening the Admin panel">
              <Step>
                Tap your account pill in the top-right of the header, then <strong>Administration
                Manual</strong> (this page) or use the <strong>Admin</strong> footer/nav icon to open the
                Admin panel itself. The panel opens as a card grid of eight: <strong>Hub Settings, Show
                Time, Groups &amp; Clubs, Locations</strong>{BAR_ENABLED ? ", Bar" : ""}<strong>, Occasional
                Activities, Residents, Interests &amp; Skills, New Features</strong>. Tap any card to open
                that section; some open with a row of buttons across the top (for example Show Time's{" "}
                <strong>Suggested / Ownership / Streaming / Enrich</strong>) to switch between their
                parts. The <strong>← Admin</strong> link at the top takes you back to the grid.
              </Step>
              <Step>
                Where the old cards went (October 2026): Page Texts and Owners are both in{" "}
                <strong>Hub Settings</strong>, one row per area; Tools is <strong>Show Time › Enrich</strong>;
                Group Proposals is <strong>Groups &amp; Clubs › Proposals</strong>; Streets is{" "}
                <strong>Locations › Streets</strong>; Uptake and Sign-in Help are both in{" "}
                <strong>Residents</strong>; Book Club&apos;s outstanding books list is on Book Club&apos;s own{" "}
                <strong>Manage</strong> screen (Section 4). Old links to the retired cards still land in the right place.
              </Step>
              <Step>
                Resident account editing (adding a login, changing a resident's details) is <strong>not</strong>{" "}
                in this grid — it lives at <strong>Info → Contacts</strong>, covered in Section 9.
              </Step>
            </Subsection>
          </Section>

          <Section id="pagetexts" num={2} title="Hub Settings — Page Texts (Wording Across the App)">
            <Subsection id="sub-pt-home" title="Happenings Home — the Main & Sub Notices">
              <Step>
                This is the actual, working way to change what residents see on the <strong>Home</strong>{" "}
                screen banner. Open <strong>Admin → Hub Settings → Happenings Home</strong>. The main text box is
                the <strong>Main Notice</strong> shown at the top of Home; below it you can add, edit, or
                remove any number of <strong>Sub Notices</strong> — each one its own rich-text box with a{" "}
                <strong>×</strong> to remove it. Saving here writes straight to what every resident sees on
                their next Home load — there's no draft/publish step.
              </Step>
              <InfoBox>
                💡 If you're looking for "where do I post a notice", this Happenings Home section is it for the
                whole-community Home banner. See Section 11 for how this differs from a Group/Club notice.
              </InfoBox>
              <Step>
                Added 2026-08-28 after resident feedback that the Main Notice was hard to read: the text box
                toolbar now has three <strong>A</strong> buttons (small/medium/large) alongside Bold/Italic/
                Underline — select some text in the box, then tap the size you want. The Main Notice's banner
                itself was also softened (a light tint with a coloured accent stripe, replacing the old solid
                orange fill) for better readability without losing the Happenings Home colour identity.
              </Step>
            </Subsection>
            <Subsection id="sub-pt-other" title="Show Time, Social Hive & Library wording">
              <Step>
                The same Page Texts screen has a section for every other editable area of wording:{" "}
                <strong>Show Time Home</strong> (welcome message), <strong>Show Time — Suggestions</strong>,{" "}
                <strong>Show Time — DVD Library</strong>, <strong>Social Hive</strong>, <strong>Library
                Home</strong>, and <strong>Library — Books</strong>. Each is an independent block with its
                own Save button — editing and saving one has zero effect on the others.
              </Step>
              <Step>
                The standalone Library Home page was removed 2026-09-10 — <strong>Library — Books</strong>
                (the search/browse screen) is now the only Library page. The <strong>Library Home</strong>
                welcome text still shows there, as a dismissible banner at the top of the page (same pattern
                as Show Time/Social Home). <strong>Library — Books</strong>' own text field no longer
                displays anywhere on that page — only its loan cap (below) is still live — since the info
                box it used to fill was removed at the same time.
              </Step>
              <InfoBox>
                💡 Two text fields on this screen have no on-screen display anywhere in the app right now:{" "}
                <strong>Library — Books</strong> (see above) and <strong>Show Time — Suggestions</strong> —
                the Suggestions page has never rendered it. Both still save and show/hide normally; there's
                just nothing for a resident to see until a page is built to show them.
              </InfoBox>
            </Subsection>
            <Subsection id="sub-pt-toggle" title="Shown to residents — hiding text without deleting it">
              <Step>
                Added 2026-09-22. Every section on this screen except <strong>Voting</strong> and{" "}
                <strong>Committee</strong> now has a <strong>Shown to residents / Hidden from
                residents</strong> switch above its text box. Turning it off hides that section's saved
                text from the resident-facing page the moment you hit Save — the text itself stays exactly
                as typed, ready to switch back on later, nothing is deleted.
              </Step>
              <Step>
                On <strong>Happenings Home</strong>, switching it off also affects the Home screen's empty
                state: with the Main Notice hidden (or nothing saved), Home shows a single plain line —
                "Welcome, &lt;your name&gt;," — instead of the notice banner. Sub Notices are hidden along
                with the Main Notice when this switch is off.
              </Step>
              <InfoBox>
                💡 <strong>Voting</strong> and <strong>Committee</strong> don't get this switch here, because
                the same underlying field already means <em>something else</em> for both: it's what hides the{" "}
                <em>entire hub</em>'s tile from Home, not just its welcome text. Voting has its own switch for
                that at Admin → Voting → Manage ("Show this Hub to residents"). Committee's tile is gated by
                the same field too, but as of this writing there is no admin screen that sets it — that's a
                pre-existing gap, separate from this change, worth a look if Committee ever needs to come off
                Home. Either way, adding a second switch here that quietly wrote the same field would have let
                an admin take a whole hub off Home while only meaning to hide its welcome message, so it was
                left out for both.
              </InfoBox>
            </Subsection>
            <Subsection id="sub-pt-loancap" title="Loan caps — what happens at the limit">
              <Step>
                Two sections — <strong>Show Time — DVD Library</strong> and <strong>Library —
                Books</strong> — also carry a numeric <strong>loan cap</strong>: the maximum number of
                DVDs or books a resident can have checked out at the same time. Set and saved alongside
                that section's welcome text.
              </Step>
              <Step>
                <strong>This is a hard block, not a warning.</strong> Once a resident's active-loan count
                reaches the cap, the Borrow button on that item is replaced with a message — "You have{" "}
                <em>N</em> DVDs on loan — return one first" — and they cannot borrow anything else until an
                existing loan is marked returned, freeing up a slot. If you don't set a cap, the app falls
                back to <strong>3</strong>.
              </Step>
            </Subsection>
            <Subsection id="sub-pt-addbook" title="Adding books — when the search can't find one">
              <Step>
                In <strong>Library</strong>, Owners and admins tap <strong>Add Book</strong> and either scan or
                type the barcode, or use <strong>Search by Title</strong>. Title search runs when you tap{" "}
                <strong>Search</strong> (or press Enter), not while you type, and you can add the author to
                narrow it — for example <em>High Wire Candice Fox</em>.
              </Step>
              <Step>
                Lookups use Google Books first, then Open Library. Google allows the app 1,000 lookups a day;
                once that is used up, only Open Library answers until it resets (about 6pm Sydney time).
                Some books — often recent Australian editions — are on neither. For those, tap{" "}
                <strong>Can&apos;t find it? Add the details yourself</strong>, enter the title (required),
                author and barcode, and tap <strong>Add to Book Library</strong>. The book is added without a
                cover or summary; a duplicate barcode, or the same title and author, is refused.
              </Step>
            </Subsection>
          </Section>

          <Section id="showtime" num={3} title="Show Time Admin">
            <Subsection id="sub-st-suggested" title="Suggested — read-only, no actions here">
              <Step>
                A read-only list of every movie residents have suggested for viewing (not titles already
                in the DVD library), cross-checked against three things at once: whether it's already in
                the DVD library, whether it's on one of the services listed under Streaming, and whether
                any resident has a private-ownership record for it under Ownership. There's nothing to
                click to change data here — it's a FREE-vs-COST reference before you schedule a screening,
                fed entirely by what you set in the two sub-tabs below.
              </Step>
            </Subsection>
            <Subsection id="sub-st-suggestions-list" title="Suggestions list — tabs, Others, retiring, vote spread">
              <Step>
                On <strong>Show Time › Suggestions</strong>, admins and Show Time Owners get extra tools in
                each film&apos;s detail sheet, under <strong>Admin &amp; Owner</strong>:
                <strong> Votes</strong> shows the spread of scores (e.g. &quot;7 votes: 3 × 8, 2 × 5, 2 ×
                1&quot;), never who voted; <strong>Shown under</strong> puts the film under{" "}
                <strong>Sunday Night</strong>, <strong>Action Night</strong> or <strong>Both</strong>{" "}
                (it can be changed any time, and counts in both tabs&apos; totals when set to Both); and{" "}
                <strong>Retire from the list</strong> / <strong>Bring back to the list</strong>.
              </Step>
              <Step>
                Which tab a film is in: whatever an admin/Owner chose, otherwise Action Night if its genres
                include Action or Thriller, else Sunday Night. New films get 14 days in the main list with a
                NEW badge. After that, under 3 votes puts a film in <strong>Others</strong> (collapsed).
                Over 60 days with under 3 votes retires it automatically. Over 60 days with 3&ndash;4 votes
                where its voters rated it below their own usual scores, weighted by
                attendance as in Pick a Film (Section 8), shows <strong>⚑ Consider retiring</strong>{" "}
                &mdash; the choice is yours. So a film sunk only by habitual low scorers or non-attenders
                isn&apos;t flagged. A film booked for an upcoming showing is never retired, flagged or put in Others.
              </Step>
              <Step>
                Retired films are in the <strong>Retired</strong> section at the bottom, visible only to
                admins and Owners. Bringing one back keeps its votes and restarts its 60-day clock.
              </Step>
            </Subsection>
            <Subsection id="sub-st-ownership" title="Ownership — what adding a record actually changes">
              <Step>
                Search for a suggested title, search for a resident, choose <strong>DVD</strong> or{" "}
                <strong>Digital</strong>, and add — that's a standalone record: "this resident privately
                owns a copy of this movie." It doesn't touch the DVD library or borrowing at all; its only
                effect elsewhere is feeding the Suggested view's FREE-vs-COST check above. There's no
                approval or verification step — anything typed in here is taken as fact.
              </Step>
            </Subsection>
            <Subsection id="sub-st-streaming" title="Streaming — what the service list controls">
              <Step>
                A plain list of service names the community currently subscribes to (e.g. "Netflix",
                "Stan") — add or remove names freely. This list is the only thing the Suggested view's
                streaming check compares against; the match is a fuzzy substring match (so "Netflix" also
                matches "Netflix Standard with Ads"), not an exact name.
              </Step>
              <Step>
                Adding or removing a service here does <strong>not</strong> retroactively re-flag every
                suggested title — existing FREE/COST flags were set the last time the enrichment/streaming
                check ran against a title. Use the <strong>Refresh streaming</strong> runner on this same
                screen after changing the list, so every suggested title gets re-checked against the
                updated list rather than showing stale flags.
              </Step>
            </Subsection>
          </Section>

          <Section id="bookclub" num={4} title="Book Club — Outstanding Books (Book Club › Manage)">
            <Subsection id="sub-bc-scope" title="Where it lives now, and who can use it">
              <Step>
                The list of book-club copies still out with residents used to be its own Admin card. Since
                October 2026 it is at the top of <strong>Book Club › ⚙ Manage</strong>, so the Book Club
                Owner can use it as well as admins. It shows on any club that lends copies — a books catalogue, or Book/Kit return dates turned on (Section 5) — listing only that club&apos;s loans.
              </Step>
              <Step>
                It lists every booking on that club&apos;s events that still holds a copy, oldest first —
                including bookings that were later cancelled (marked <strong>Cancelled</strong>), since
                the book still needs to come back.
              </Step>
            </Subsection>
            <Subsection id="sub-bc-tracking" title={'What “Mark returned” actually does'}>
              <Step>
                Each row shows who has a copy out, which title, and how many days it's been out. Tapping{" "}
                <strong>Mark Returned</strong> flips that one booking's loan flag off — the exact same
                underlying flag as the "Has Book / Returned / No Book" toggle on that club's own attendee
                list. There's no separate "confirm return" step and no notification sent — it's a single
                immediate write.
              </Step>
            </Subsection>
          </Section>

          <Section id="clubs" num={5} title="Groups & Clubs Admin">
            <Subsection id="sub-clubs-create" title="Creating and editing a club">
              <Step>
                Add a new Group/Club (name, colour, description, welcome text) or edit an existing one from
                the same list. Each club gets its own accent colour, distinct from other hubs and clubs —
                the picker won't offer a colour already in use. Creating a new club is admin-only; editing
                an existing one can also be done by that club's own assigned Owner from their "Manage this
                club" screen — same form, same effect either way.
              </Step>
            </Subsection>
            <Subsection id="sub-clubs-archive" title="Archiving a club">
              <Step>
                Archiving hides a club from <strong>Groups & Clubs</strong> without deleting anything —
                its past events, bookings, and history all stay intact in the database, just no longer
                reachable through the club list. Use this instead of deleting when a club is winding down.
                There is no "unarchive" button visible in the admin UI — restoring one requires a direct
                database change.
              </Step>
            </Subsection>
            <Subsection id="sub-clubs-flags" title="The 8 per-club behaviour toggles, one by one">
              <Step>
                These live on the same Create/Edit form as the name and colour. Every one of them changes
                what the event-creation form and the booking screen actually do for that club — they
                aren't cosmetic labels.
              </Step>

              <FlagCard name="Book return dates (has_book_return)">
                ON: every event for this club gets a "Book return date" field when creating it, and each
                attendee on the attendee list gets a Has Book / Returned toggle plus a 🔔 reminder button.
                Outstanding loans also show on that club&apos;s own Manage screen (Section 4).
              </FlagCard>

              <FlagCard name="Kit return dates (has_kit_return)">
                Same mechanism as Book return dates, but for a "Kit return date" field instead — for clubs
                that lend out equipment rather than books. The two are independent; a club can have either,
                both, or neither on.
              </FlagCard>

              <FlagCard name="Theme name on events (has_theme)">
                ON: event creation gets a free-text "Theme" field (e.g. a dinner club's theme for the
                night), shown on the event's detail screen. OFF: the field doesn't appear at all — it isn't
                just hidden, no theme_name value is saved even if one was set before the flag was turned off
                on a future edit.
              </FlagCard>

              <p style={{ margin: "0 0 0.75rem", fontSize: "0.85rem", color: "var(--text-dim)" }}>
                "Paid event" is <strong>not</strong> a club-level flag (removed 2026-09-08) — every club
                event's create/edit form always has a "Paid event" toggle and cost field, exactly like
                Social Hive and Special Events. The event creator/editor decides per event; no admin
                setup step is needed first. Turn that per-event toggle on and a booking for that event
                starts life as <strong>payment pending</strong> instead of not-required — which is what
                switches on the whole payment-tracking flow (Booked → Confirmed wording, self-report,
                EC mark-as-paid, refund ledger).
              </p>

              <FlagCard name="Attendees bring something (bring_enabled)">
                ON: event creation gets a "bring categories" picker (e.g. Mains / Sides / Dessert) and a
                "Required" checkbox. Turning the club flag on doesn't force anything by itself — each
                individual event still needs its own categories chosen, and only if that event's own{" "}
                <strong>Required</strong> box is also ticked does a resident get blocked from confirming
                their booking until they pick what they're bringing. Club flag off: the whole bring-a-dish
                picker never appears on this club's event form.
              </FlagCard>

              <FlagCard name="Sign-up only — one seat per person (single_signup)">
                ON: booking an event for this club skips the seat picker entirely — no "how many seats",
                no capacity bar shown, no "Modify Seats" after booking. One tap books exactly one seat for
                the person doing it. This is Book Club's own booking style (each resident either has a seat
                or doesn't). OFF: the normal seat-picker booking flow applies, with a visible capacity bar
                and the ability to book multiple seats per booking (subject to the event's own "max seats
                per booking" setting).
              </FlagCard>

              <FlagCard name="One event at a time — block scheduling ahead (one_event_at_a_time)">
                This is the one you specifically asked about. <strong>ON:</strong> the club can have at
                most one <em>upcoming</em> (not-yet-past) event scheduled at any moment. The{" "}
                <strong>+ Add</strong> control for a new activity is only available when there is currently{" "}
                <strong>zero</strong> upcoming events for that club — the instant the current one is
                created, Add disappears again until that event's date passes (it moves into the closed/past
                list) or it's cancelled. It also changes how recurrence is offered when creating an event:
                instead of the normal multi-date "series" picker, you get a content-defined "pattern" that
                only pre-fills the next date — the same mechanism Book Club uses for its book cycle, because
                Book Club has this flag on. <strong>OFF (the default for most clubs):</strong> no such
                limit — schedule as many upcoming activities as you like, and the normal series/recurrence
                picker is offered when creating one.
              </FlagCard>

              <FlagCard name="Catalogue module (catalogue_module: none / books)">
                Not a toggle — a dropdown with one real option today. Set to <strong>books</strong>: the
                club gets its own <strong>Suggest</strong> tab (Google Books search + community voting on
                what to read next) at <code>/clubs/[slug]/suggestions</code> — this is the only way that
                tab appears; there's no separate on/off switch for it. Set to <strong>none</strong>: that
                route bounces straight back to the club's own page if anyone lands on it directly (e.g. an
                old bookmark) — there is no Suggest tab shown anywhere for the club.
              </FlagCard>
            </Subsection>
            <Subsection id="sub-clubs-notices" title="Club Notices live on the club's own page — not here">
              <WarnBox>
                ⚠ There is no "post a club notice" control inside this Admin panel. Each club's{" "}
                <strong>📣 Post notice</strong> button is on that club's own page (Groups & Clubs → the
                club → Post notice), usable by that club's assigned Owner or an app admin. Posting there
                fires a notification to everyone who has joined that specific club — nobody else. Show Time
                has the same <strong>📣 Post notice</strong> button on its own home page (Show Time Owner or
                admin), notifying everyone who has Joined Show Time. Social Hive has it too (Social Owner or
                admin) — Social has no Join list, so a Social notice alerts every resident. Special Events
                has no notices. Every notice (club, Show Time or Social) has{" "}
                <strong>Edit</strong> and <strong>Remove</strong> under it for the same Owner/admin —
                editing saves quietly and does not notify members a second time. See Section 11 for how this differs from the
                Home banner in Section 2.
              </WarnBox>
            </Subsection>
          </Section>

          <Section id="owners" num={6} title="Hub Settings — Owners (Who Gets Each Hub's Questions)">
            <Subsection id="sub-owners-how" title="What assigning an Owner actually routes">
              <Step>
                <strong>Admin › Hub Settings</strong> shows one row per area — open a row to see that
                area&apos;s page texts and, below them, its Owners. Owners are assigned separately for{" "}
                <strong>Show Time</strong>, <strong>Social Hive</strong>, <strong>Library</strong>,{" "}
                <strong>Voting</strong> and <strong>Committee</strong> (Happenings Home has none; Groups & Clubs owners are assigned per-club on each club's own
                edit form instead, in Section 5). Every resident listed as an Owner for a hub receives{" "}
                <strong>every question asked on that hub's page</strong>, and is shown as its contact. You
                can list more than one Owner per hub — all of them get every question, there's no
                round-robin or split routing.
              </Step>
              <Step>
                Assigning an Owner to a hub also grants that resident admin-equivalent create/edit/manage
                powers scoped to that one area only (create and edit events, see the area-wide Event
                Coordinator view) — it is not just a notification address. A club Owner gets the same
                scoped powers over their one club.
              </Step>
            </Subsection>
            <Subsection id="sub-owners-fallback" title="The fallback chain when nobody's assigned">
              <Step>
                Questions never go unrouted — if a hub or club has zero Owners assigned, its questions fall
                through to <strong>every admin account</strong> instead. A question asked on a specific{" "}
                <strong>event</strong> goes first to that event's assigned Coordinators, if it has any;
                only if it has none does it fall back to the event's parent hub/club Owners, and only if
                that's also empty does it fall back to admins. A question asked via a Contacts category
                goes to members of that category who have an app login — a contact-only resident with no
                login (see Section 9) can be tagged in a category but will never receive or be able to
                answer a question that way.
              </Step>
              <Step>
                <strong>If nobody answers.</strong> After 5 days, a question asked on an event is passed up
                to that event&apos;s club or hub Owner(s) — if they weren&apos;t the ones asked in the first
                place. If it&apos;s still unanswered 5 days after that, every admin is told and it appears in
                every admin&apos;s Questions list. Questions with no Owner above them (hub, club, Contacts
                category, general) go to the admins after the first 5 days. Test accounts never receive these.
              </Step>
              <InfoBox>
                💡 App admins always receive general/Home questions regardless of this screen — that's why
                admins don't need to be listed as an Owner anywhere just to keep the fallback working.
              </InfoBox>
            </Subsection>
            <Subsection id="sub-owners-hivefunds" title="Hive Funds ledger — who can see it">
              <Step>
                Open <strong>Admin › Hub Settings › Social Hive</strong>. Under the page text is the{" "}
                <strong>Hive Funds ledger</strong> switch with three settings: <strong>Hidden from
                everyone</strong>, <strong>Admins, Owners and Event Coordinators</strong> (anyone coordinating
                a Social event), or <strong>Every resident</strong>. Hidden means nobody sees the tile,
                the funds page or the Finances strip on event cards — admins included.
              </Step>
              <Step>
                To set it up: switch to Admins, Owners and Event Coordinators, open <strong>Hive Funds</strong>{" "}
                from Social Hive's home page and press <strong>Declare starting balance</strong>. Use{" "}
                <strong>I've counted the cash</strong>: enter the total in the tin and the app takes off
                money already paid for events on or after that date and any refunds still owed, because
                those are counted from the booking records. Events dated before the starting balance
                date are left out. Declaring again replaces it; the old one stays on record.
              </Step>
              <Step>
                Who can do what: Event Coordinators add outgoings and the adjustment on their own events.
                Admins and Social Owners can do that on any Social event, enter money between events, and
                finalise an event. Only admins declare the starting balance, change this switch, or reopen
                a finalised event (with a reason, kept on record).
              </Step>
            </Subsection>
          </Section>

          <Section id="locations" num={7} title="Locations">
            <Subsection id="sub-loc-capacity" title="Capacity is advisory only — it never blocks">
              <Step>
                The capacity number you set on a venue does exactly one thing: it becomes the pre-filled
                default for "Max seats" the next time someone creates an event in that room (falling back
                to <strong>20</strong> if no capacity is set). Once an event's max seats is chosen, capacity
                plays no further role — you can freely set an event's own max seats higher than the room's
                capacity, and the only thing that happens is a one-line advisory ("This space seats about{" "}
                <em>N</em>. You've set <em>higher</em> — that's fine if you know it fits.") that never
                blocks saving.
              </Step>
            </Subsection>
            <Subsection id="sub-loc-closed" title="Closed — exactly what it blocks and for whom">
              <Step>
                Setting a venue to <strong>Closed</strong> blocks any <em>new</em> event or personal space
                booking from being made against it on the affected dates — for every resident, admins
                included; there is no override. It does <strong>not</strong> touch bookings that already
                exist on those dates — closing a room after something's already booked into it doesn't
                cancel that booking.
              </Step>
              <Step>
                <strong>Until further notice</strong> (no end date set) blocks every date from the start
                date onward, indefinitely, until you either reopen the venue or set an end date.{" "}
                <strong>From / to</strong> blocks only that inclusive date range — the venue is bookable
                again automatically the day after the "to" date, no action needed to reopen it.
              </Step>
            </Subsection>
            <Subsection id="sub-loc-requestonly" title="Request Only — corrected: it is NOT an approval queue">
              <WarnBox>
                ⚠ Correcting something this manual got wrong in an earlier version: <strong>Request Only
                never makes a booking wait for anyone's approval.</strong> There is no pending/approve/deny
                state anywhere in the code for it. What it actually changes depends on who's booking and
                why:
              </WarnBox>
              <Step>
                <strong>A resident booking the venue for personal use</strong> (Community Calendar → book a
                space) — every booker, admin or not, must tick a checkbox self-declaring they've already
                confirmed with Ingenia, and type who confirmed it. The booking cannot be submitted at all
                until that's filled in. This is a hard block at submit time, but it's a self-declaration,
                not a request sent anywhere for someone else to act on.
              </Step>
              <Step>
                <strong>An admin, EC, or club Owner creating a community event</strong> (Show Time, Social Hive,
                or a club) in a Request Only venue — no checkbox, no block. The event is created
                immediately, and the creator gets a reminder notification afterward to go confirm with
                Ingenia. They're trusted to have already sorted it or to sort it promptly.
              </Step>
              <InfoBox>
                💡 The venue picker shows a small "Request Only" badge on any flagged venue so bookers know
                which self-declaration rule applies before they pick it.
              </InfoBox>
            </Subsection>
            <Subsection id="sub-loc-bookings" title="Bookings — the combined venue view">
              <Step>
                A combined, read-only list of every personal space booking and every event booked against
                the community's venues, sortable by date or by space. There's nothing to approve or action
                from here — it exists so you can eyeball what's on where, e.g. before creating a new event
                in a venue that might already be busy that day.
              </Step>
              <WarnBox>
                ⚠ This list is not authoritative for real-world room availability — it only shows what's
                booked through this app. Ingenia's own resident-facing app can book the same physical rooms
                independently, and the Hive has no visibility into those bookings. "Nothing shown here on
                that date" means "no Hive booking clashes," not "the room is definitely free."
              </WarnBox>
            </Subsection>
          </Section>

          <Section id="tools" num={8} title="Show Time — Pick a Film & DVD Library Enrichment">
            <Subsection id="sub-tools-fairpick" title="Pick a Film — the Fair Pick ranking">
              <Step>
                Open <strong>Show Time › ⚙ Manage</strong>. <strong>Pick a Film</strong> is at the top,
                for admins and Show Time Owners only. Choose <strong>Sunday Night</strong> or{" "}
                <strong>Action Night</strong> (same tabs as Suggestions). Each film shows its rank, a label
                (<strong>Strong pick</strong>, <strong>Good pick</strong> or <strong>Lukewarm</strong>),
                the vote count and plain average, and <strong>Split opinion</strong> when voters
                strongly disagree.
              </Step>
              <Step>
                <strong>How the rank is worked out.</strong> Each vote is compared with how that person
                usually scores, so a 1 from someone who often gives 1s counts for less than a 1 from
                someone who usually gives 8s. A low score can only pull a film down a little, so no one
                can veto a film. Votes count by film screenings attended in the last year (their own
                booking, or named as a seat on someone else&apos;s booking, not cancelled; sport,
                demos and other non-film Show Time events don&apos;t count). The starting settings: none 25%,
                one 50%, two 75%, three or more in full; no one voter can carry more than 33% of a
                film&apos;s score; films with fewer than 3 votes sit under <strong>Needs more votes</strong>,
                unranked. All of these can be changed (see Pick a Film settings below).
              </Step>
              <Step>
                Left out: films booked for an upcoming showing, films shown recently (the last year to
                start with), and retired suggestions. <strong>On DVD only</strong> narrows to films we own;{" "}
                <strong>Include films shown before</strong> adds older repeats back in.
              </Step>
              <Step>
                Each film tile shows a small poster. Tap a film to open its details: poster, year,
                running time and classification, the community score, IMDb and Rotten Tomatoes (tap
                either to open that site), genres, director, cast and plot. Below that,{" "}
                <strong>Who voted</strong> lists every voter&apos;s score from highest to lowest, with
                their film screenings attended and why a vote counted less. Voter names load only when you
                open a film and aren&apos;t on the list itself. Residents&apos; own Suggestions scores are
                unchanged.
              </Step>
            </Subsection>
            <Subsection id="sub-tools-fairpick-settings" title="Pick a Film settings">
              <Step>
                Open <strong>Admin › Hub Settings › Show Time</strong>. <strong>Pick a Film settings</strong>{" "}
                sits under the page texts. Admins can change it; Show Time Owners see the effect in
                Pick a Film but can&apos;t edit the settings.
              </Step>
              <Step>
                <strong>Attendance weighting</strong> is a list of buckets: &ldquo;From N screenings, counts
                W%&rdquo;. The highest bucket covers that many or more. Tap <strong>+ Add bucket</strong> to
                add one, ✕ to remove one, or edit the numbers. One bucket must start at 0 so every voter is
                covered. The line under the buckets shows the result, e.g. &ldquo;0: 25% · 1: 50% · 2: 75%
                · 3+: 100%&rdquo;.
              </Step>
              <Step>
                Also editable: the attendance period, how recently shown films are left out (0 leaves none
                out), votes needed to be ranked, and the most one voter can carry. Under{" "}
                <strong>Scoring details</strong>: the low- and high-score limits, the scoring-habit floor,
                and the levels for Strong pick, Good pick and Split opinion. Each field shows its allowed
                range.
              </Step>
              <Step>
                Tap <strong>Save</strong>. Pick a Film and the Suggestions <strong>Consider retiring</strong>{" "}
                flag use the new settings straight away. <strong>Undo changes</strong> drops unsaved edits;{" "}
                <strong>Reset to starting settings</strong> fills in the originals for you to save.
              </Step>
            </Subsection>
            <Subsection id="sub-tools-run" title="Running enrichment">
              <Step>
                Admins run this from <strong>Admin › Show Time › Enrich</strong>. Show Time&apos;s Owners
                can run the same thing from <strong>Show Time › ⚙ Manage</strong>, below the page texts.
              </Step>
              <Step>
                Runs in batches of 50, pulling poster art and metadata for DVD library titles that don't
                have it yet from TMDB/OMDb, and skips anything already marked "not found" from a previous
                run so it doesn't keep re-trying dead ends every time. Keep the tab open while it runs —
                you'll see a live count of titles enriched, skipped (no match), and failed (API/network
                error), with a <strong>Stop</strong> button if you need to pause partway through; resuming
                later continues rather than restarting from zero.
              </Step>
              <Step>
                <strong>How a title is matched.</strong> If the DVD already has an IMDb link, enrichment
                uses that exact film. Otherwise it searches by title and only accepts a film with the
                same title (and, when the DVD has a year, released within a year of it), never one that
                hasn't come out yet, and picks the best-known one if several fit. If nothing fits
                confidently it marks the title "not found" rather than guessing — those appear in the
                Failure catalogue below and need sorting out by hand.
              </Step>
            </Subsection>
            <Subsection id="sub-tools-fail" title="Failure catalogue">
              <Step>
                A persistent, database-backed list of every title that's ever come back "not found" or
                "API error" across all previous enrichment runs, split into those two groups. It's not
                fetched automatically when you open Enrich — tap <strong>Load from DB</strong> to see it,
                <strong>Refresh</strong> to update it after a new run.
              </Step>
            </Subsection>
          </Section>

          <Section id="accounts" num={9} title="Resident Accounts — Info › Contacts">
            <Subsection id="sub-acc-edit" title="Every field you can edit, and what it affects">
              <Step>
                Admin-only edit controls appear directly on each resident's entry at{" "}
                <strong>Info → Contacts</strong> — not inside the Admin panel itself. Fields you can change
                from here: real <strong>Name</strong>, <strong>Display Name</strong> (what shows to other
                residents everywhere else in the app — the two can differ, e.g. to fix a typo or an
                unhelpful display name without touching the legal/real name), <strong>title</strong>,{" "}
                <strong>email</strong>, <strong>house number</strong> and <strong>street</strong> (see Section 14), <strong>phone</strong>, which{" "}
                <strong>Contacts categories</strong> they're tagged under, and — the two fields that change
                behaviour elsewhere in the app rather than just display — <strong>Admin rights</strong>{" "}
                (grants or revokes <code>is_admin</code>; you cannot change this on your own account from
                here) and <strong>Private/Hide Name</strong> (see Section 10).
              </Step>
              <Step>
                <strong>Username is the one field that stays resident-self-service only</strong> — it's not
                editable from here at all, because renaming it here would orphan the login (Auth) record
                it's tied to.
              </Step>
            </Subsection>
            <Subsection id="sub-acc-remove" title="Deactivate vs. Delete — not interchangeable">
              <Step>
                <strong>Deactivate</strong> is the safe, reversible default: it blocks that resident from
                logging in and drops them off the Contacts list, but touches nothing else — every booking,
                coordinator credit, and history row stays intact, and it can be reversed.
              </Step>
              <Step>
                <strong>Delete</strong> is genuinely irreversible, and the server actively refuses it if the
                resident has any real history — a booking, a coordinator assignment, a vote, anything. In
                practice this means Delete only succeeds for a duplicate or never-used account; for a real
                resident who's moved out or stopped participating, Deactivate is the one to use.
              </Step>
            </Subsection>
            <Subsection id="sub-acc-create" title="Adding a resident — Add Resident (one step, updated 2026-11-16)">
              <Step>
                Tap <strong>👤 Add Resident</strong> on Info › Contacts or on Sign-in Help. One form takes the
                resident&apos;s Contacts details and their login together: <strong>Full name</strong> (required),{" "}
                <strong>Display name</strong>, <strong>House #</strong> and <strong>Street</strong>,{" "}
                <strong>Phone</strong>, <strong>Email</strong>, extra <strong>Category</strong> tags (Residents is
                always included), <strong>Title / Role</strong>, and a <strong>Username</strong> (suggested from
                the name, editable; 3 or more letters, numbers or underscores, must be unique).
              </Step>
              <Step>
                There is no PIN to type. Tap <strong>Add resident and make welcome pack</strong>: the login is
                made and their welcome pack opens straight away (Share PDF, Download PDF, Text, Email). The pack
                gives them a one-time password that must be changed at first sign-in. If the pack can&apos;t be
                made, the resident is still added: make the pack from Sign-in Help (they are under{" "}
                <strong>Never signed in</strong>).
              </Step>
              <Step>
                As you type the name and house number, anyone already on file with that name or at that house
                is shown. If the person is already in Contacts with no login, tap <strong>Use this entry</strong>{" "}
                to give that entry the login instead of making a second one. If they already have a login, send
                them a new welcome pack from Sign-in Help instead.
              </Step>
              <Step>
                <strong>+ Add</strong> on Contacts is now for people who aren&apos;t residents (trades, staff,
                services); it no longer offers the Residents category. A new resident always gets a login.
                Admin and Private are set afterwards from Edit Resident.
              </Step>
              <Step>
                An older Contacts-only resident entry can still be given a login from its own Edit Contact
                screen (<strong>Give this person a login</strong>), or from Sign-in Help ›{" "}
                <strong>No login yet</strong>.
              </Step>
            </Subsection>
            <Subsection id="sub-acc-pin" title="Reset PIN — what it forces on next login">
              <Step>
                Resetting a resident's PIN from here needs no old PIN (that's the point — it's for when
                they've forgotten it). It immediately sets the new PIN you type, <strong>and</strong> forces{" "}
                <code>must_change_pin</code> on — the same flag set when a login is first created by an
                admin — so the resident is required to set their own new PIN the next time they sign in,
                rather than continuing to use the one you just handed them indefinitely.
              </Step>
              <Step>
                PINs are stored scrambled (hashed), so <strong>nobody can look up a resident's
                existing PIN</strong> — not admins, not the database. If a resident forgets theirs,
                reset it. The new PIN is shown to you once, when you set it.
              </Step>
              <Step>
                <strong>Login lockout:</strong> 5 wrong PINs in a row locks that account for 15
                minutes, and the resident is told so on the sign-in screen. Resetting their PIN here
                clears the lock straight away.
              </Step>
            </Subsection>
            <Subsection id="sub-acc-welcome" title="Sign-in Help — welcome cards (added 2026-10-09)">
              <Step>
                <strong>Admin › Residents › Sign-in Help</strong> lists residents who have never signed in, in
                house-number order so you can walk round. Each row shows their username, when a card was
                last printed and by whom, and <strong>Signed in</strong> once they have made it in
                (<strong>Not yet</strong> if a card went out and they haven't). A resident you have only just
                created a login for stays on this list until they actually sign in.
              </Step>
              <Step>
                The line at the top also counts <strong>houses</strong>, out of every home in the village:
                how many have residents, how many are empty (no resident on file), and how many houses
                with residents have nobody signed in yet. Tap <strong>Houses with no sign-in</strong> to
                list just the residents of those houses. A house counts as signed in once any one resident
                there has signed in. Residents with no house number are left out.
              </Step>
              <Step>
                <strong>No login yet</strong> lists residents who are in Contacts but have never been given a
                login, so they can&apos;t sign in at all. Tap <strong>Create login</strong>, choose a username
                and starting PIN, and they move to <strong>Never signed in</strong>, ready to be ticked for a
                card. Their house number, street, phone and email come across from Contacts. These residents
                count as living in their house, so the house is not shown as empty.
              </Step>
              <Step>
                Use the <strong>Find by name or house number</strong> box to go straight to someone. A house
                number finds that house only (7 doesn't bring up 17 or 77); anything else matches the name
                or username. Ticks stay put while you search, so you can find and tick several people in turn.
              </Step>
              <Step>
                Tick residents (or <strong>Select all</strong>, which ticks everyone the search is showing).
                A bar fixes itself just above the bottom menu showing how many are ticked, with
                <strong> Print N cards</strong> — no need to scroll to the bottom of the list.
              </Step>
              <Step>
                The cards open as <strong>one PDF</strong>: four to an A4 page, cut along the dashed lines.
                Use <strong>Download</strong> or <strong>Open in browser</strong> in the viewer to print it.
                Each card shows the website, their username, a <strong>starting password</strong>, a QR
                code that opens the sign-in page with their username already filled in, and three steps.
              </Step>
              <Step>
                <strong>Printing resets the password</strong> — exactly like Reset PIN, including forcing
                them to choose their own at first sign-in. Old passwords can't be shown (they're stored
                scrambled), so every printed card carries a new one. Reprinting replaces the previous card.
              </Step>
              <Step>
                <strong>Everyone</strong> lists all residents, for reprinting a card for someone who has
                forgotten their password. You're warned before printing if any of them already sign in,
                because their current password stops working.
              </Step>
              <Step>
                The <strong>“Need help?”</strong> line at the top sets one line printed on every card (a
                name and phone, say). Leave it empty and cards have no help line.
              </Step>
              <Step>
                A card is a password. Hand it to the resident or put it in their letterbox — never leave it
                in a common area. Cards are admins only.
              </Step>
              <Step>
                <strong>Welcome pack (added 2026-11-16).</strong> Tick residents and tap{" "}
                <strong>Welcome pack</strong> instead of Print. A pack is a letter with the resident&apos;s
                card inside it and the steps for putting the app on their Home Screen. Residents of the
                same house share <strong>one letter with a card each</strong>; a resident with no house
                number gets their own. Making a pack resets the password, exactly like printing a card.
                At most 12 residents at a time.
              </Step>
              <Step>
                When the packs are ready each house has its own row. <strong>Share PDF</strong> opens your
                phone&apos;s share sheet with the letter attached (Messages, Mail, WhatsApp).{" "}
                <strong>Download PDF</strong> saves the finished letter to print or attach.{" "}
                <strong>Preview</strong> shows it on the page. Under that, each resident has{" "}
                <strong>Text</strong> (if a mobile is on file) and <strong>Email</strong> (if an email is on
                file): these open a message already written with their sign-in link, username and one-time
                password. A message opened this way can&apos;t carry the PDF, only Share and Download do.
                Share is offered on phones and tablets; on a computer use Download.
              </Step>
              <Step>
                <strong>Adding or correcting a mobile or email (added 2026-11-19).</strong> Each resident in the
                pack has a <strong>Mobile</strong> and an <strong>Email</strong> box, filled in with what is on
                file. Type a new or corrected one and tap <strong>Save</strong>: it is saved to the
                resident&apos;s profile and <strong>Text</strong> / <strong>Email</strong> then use it. Only a
                mobile can receive a text. These boxes add or correct; to remove a number or email, edit the
                resident in Info › Contacts. Committee can do this for the residents they can make packs for.
              </Step>
              <Step>
                The passwords are shown only on that screen. Send or download before you tap{" "}
                <strong>Done</strong> or leave the page; after that the only way to get a pack is to make it
                again, which sets a new password.
              </Step>
              <Step>
                <strong>Welcome pack opening paragraph</strong> at the top is the paragraph printed under
                “Welcome” on every pack. Leave it empty to use the standard wording shown in grey.
              </Step>
              <Step>
                <strong>Committee.</strong> Owners of the Committee hub also have <strong>Sign-in Help</strong>{" "}
                on the Committee page. There they see only residents who have <strong>never signed in</strong>{" "}
                (not admins, not Private residents) and can make welcome packs for them. They can&apos;t print
                cards, change the help line or opening paragraph, or make a pack for anyone who already signs
                in. They can add a new resident with <strong>👤 Add Resident</strong> (on the Committee page and
                on their Sign-in Help) with the same fields as an admin, and send that resident&apos;s welcome
                pack straight away. They can&apos;t make anyone an Admin or Private.
              </Step>
            </Subsection>
            <Subsection id="sub-acc-export" title="Exporting the list — Export button (added 2026-08-30)">
              <Step>
                An <strong>⬇ Export</strong> button sits next to the search bar on Info → Contacts,
                admin-only. It downloads a CSV of exactly the list you're currently looking at —{" "}
                <strong>House #, Street, Name, Phone, Email</strong> — respecting whichever category chip and search
                text are active at the time. Filter to a category first (or leave "All Categories" selected)
                and the export matches it exactly; there's no separate "export everything" option.
              </Step>
              <Step>
                This is a plain file download, not a push to Google Drive or anywhere else — it opens
                straight into Excel, Numbers, or Google Sheets once downloaded, the same as any other CSV.
              </Step>
              <Step>
                The export also follows whichever <strong>Sort</strong> order (House #, Street or Name) is
                currently selected on screen — a resident-facing control above the search box, added
                2026-08-30, not admin-only — so the downloaded file's row order always matches what
                you were just looking at.
              </Step>
            </Subsection>
            <Subsection id="sub-acc-adminbadge" title="Admin badge — seeing who is Admin at a glance (added 2026-08-31)">
              <Step>
                Every resident with <strong>Admin rights</strong> now shows a small <strong>Admin</strong>{" "}
                badge next to their name on Info → Contacts — admin view only, same place the existing{" "}
                <strong>Private</strong> and <strong>Hidden</strong> badges appear. A resident who is both
                Admin and Private shows both badges together.
              </Step>
              <Step>
                This is computed live from each member's <code>is_admin</code> flag — there's no separate
                "Admins" category, group, or list to keep in sync, and it never appears as a filter chip.
                Iain: "I have no way of seeing who is Admin. Lets have a fixed Contact Group called Admins
                and add anyone set as Admin to it (but not have it as a category)" — the badge satisfies
                this without adding a manually-maintained group anywhere.
              </Step>
            </Subsection>
            <Subsection id="sub-acc-trades" title="Recommend a Trade — switch, trade types, removing a trade (added 2026-11-03)">
              <Step>
                <strong>The switch</strong> is in Admin → <strong>Occasional Activities</strong> →{" "}
                <strong>Recommend a Trade</strong>: <strong>Off</strong> (Trades list works as before, no
                recommendations shown), <strong>Admins</strong> (only admins see and use it — for a trial),
                or <strong>Everyone</strong>. It starts Off.
              </Step>
              <Step>
                Residents add a trade from Info → Contacts → Trades → <strong>+ Recommend a trade</strong>.
                It goes live straight away, in the Trades category, and every admin gets a{" "}
                <strong>New trade recommended</strong> notification so a bad entry is spotted quickly.
                Private residents can&apos;t add or recommend — the app tells them why, and the server
                refuses it too. A recommendation from someone who later turns Private stops showing.
              </Step>
              <Step>
                <strong>Trade types:</strong> with the Trades chip selected, tap{" "}
                <strong>🛠️ Trade types</strong>. Add a type, <strong>Rename</strong> it (every trade of
                that type moves with it) or <strong>Hide</strong> it from the list residents pick from.
                Anything residents typed under &quot;Something else&quot; shows under{" "}
                <strong>Typed in by residents</strong>, with <strong>Add to list</strong>.
              </Step>
              <Step>
                <strong>Changing a trade:</strong> tap <strong>Edit</strong> on the trade&apos;s card. It
                opens the trade editor (type, name, business, phone, email), so the grouping stays right.
                The resident who added the trade sees the same <strong>Edit</strong>. Admins also get{" "}
                <strong>Hide from residents</strong> and <strong>Delete trade</strong> at the bottom of the
                editor; deleting removes every recommendation on it. The person who added a trade
                can&apos;t withdraw their recommendation or delete the trade. If Recommend a Trade is
                switched Off, <strong>Edit</strong> opens the normal contact form instead.
              </Step>
            </Subsection>

            <Subsection id="sub-acc-docedit" title="Info › Documents — editing a document (added 2026-09-29)">
              <Step>
                On Info → Documents, every document card shows an <strong>Edit</strong> button (admin
                only) next to <strong>Active/Hidden</strong> and <strong>Delete</strong>. It opens an{" "}
                <strong>Edit Document</strong> sheet where you can change the <strong>Title</strong>{" "}
                (required), <strong>Description</strong> and <strong>Categories</strong>, then tap{" "}
                <strong>Save Changes</strong>.
              </Step>
              <Step>
                A document can sit in <strong>more than one category</strong> (added 2026-09-29) — pick
                as many as apply, on Add or Edit. It then shows under each of those filter chips, and
                the card lists its categories next to <strong>Open ↗</strong>. New categories are still
                created under <strong>Manage Categories</strong>, and a category can't be deleted while
                any document is in it.
              </Step>
              <Step>
                The file itself can't be swapped from here — to replace it, delete the document and
                upload the new file. Committee Owners can still upload to Committee Meetings (with that
                as its only category), but only admins can edit, hide or delete a document once it's up.
                Committee → Documents lists anything that has Committee Meetings among its categories.
              </Step>
              <Step>
                <strong>Archive</strong> (admin only, added 2026-12-31) moves a document into the{" "}
                <strong>📁 Archived</strong> folder, here and in Committee → Documents. It leaves the everyday
                lists, but residents can still open it, search for it, and use links and pins to it.{" "}
                <strong>Move back</strong>, on the document inside the folder, returns it with its categories
                unchanged. To take a document away from residents altogether, use <strong>Hidden</strong>{" "}
                instead. The folder only shows when something is in it.
              </Step>
              <Step>
                Every document has a <strong>🔗 Copy Link</strong> button (added 2026-12-31) for sending it to
                residents. A link keeps working when you edit the title, description or categories. It stops
                working if the document is <strong>Hidden</strong> or deleted, so a replacement you upload needs
                a new link sent out. Hidden documents have no Copy Link button.
              </Step>
            </Subsection>
          </Section>

          <Section id="hidename" num={10} title="Private / Hide Name — Where It Actually Applies">
            <Subsection id="sub-hide-name" title="What toggling it on does, and doesn't, hide">
              <Step>
                Turning this on for a resident (from their Contacts edit sheet, Section 9) makes them show
                as <strong>"Resident"</strong> instead of their name on any attendee list, to any viewer who
                is neither an admin nor that specific event's assigned Coordinator. Admins and that event's
                EC still see the real name, with a small <strong>(P)</strong> marker next to it so it's
                clear the name is normally hidden. The resident's own view of their own row always reads{" "}
                <strong>"You"</strong>, regardless of this setting.
              </Step>
              <Step>
                It only affects attendee-list display — it does not remove them from search, from Contacts
                (admins still see and can manage a "Private" entry there), or from any admin-facing list
                anywhere else in the app.
              </Step>
              <Step>
                It also keeps a Private resident out of the <strong>Invite a neighbour</strong> picker
                for everyone except admins — to anyone else they'd only appear as "Resident", which is
                no use for picking someone.
              </Step>
            </Subsection>
            <Subsection id="sub-hide-digest" title="Weekly digest and invites (added 2026-10-02)">
              <Step>
                <strong>Master switch:</strong> the digest only sends while it's turned on in{" "}
                <strong>Admin → Occasional Activities → Weekly Digest</strong>. It starts{" "}
                <strong>off</strong> — nothing goes to anyone until an admin switches it on. Turning it
                off stops the next Sunday's send and hides each resident's own Weekly digest switch in
                Profile; their personal choice is kept for when it's turned back on.
              </Step>
              <Step>
                <strong>Who gets it:</strong> on the same card, choose <strong>Admins only</strong>{" "}
                (the starting setting — a trial run kept in-house) or <strong>Community wide</strong>{" "}
                (every resident). While it's Admins only, residents don't see the Weekly digest switch
                in their Profile at all.
              </Step>
              <Step>
                Once switched on, the <strong>weekly digest</strong> goes out every Sunday afternoon (about 4pm in
                daylight saving, 3pm otherwise) to every active resident who has logged in at least
                once, unless they've turned <strong>Weekly digest</strong> off in their own Profile.
                It's on by default for every account, existing and new. There's no admin switch per
                resident — it's the resident's own choice.
              </Step>
              <Step>
                It only includes areas that are switched on: Committee, Voting, Surveys and
                Happenings News each drop out of the digest while that area is hidden. A quiet week
                with nothing on sends nothing. It can never send twice on the same day.
              </Step>
              <Step>
                <strong>Invite a neighbour</strong> limits: a resident can only be invited once per
                event (by anyone), and each person can send up to 10 invites per event. Test
                accounts and residents who have never logged in can't be invited.
              </Step>
            </Subsection>
          </Section>

          <Section id="occasional" num={11} title="Occasional Activities — Voting & Special Events">
            <Subsection id="sub-occ-why" title="Why this tile exists">
              <Step>
                Voting and Special Events are both designed to sit off Home <strong>most of the
                time</strong> — an election or vote isn't a routine tile, and a one-off gathering
                doesn't fit an existing hub. Each has its own on/off switch
                (<code>hub_settings.&lt;hub&gt;.enabled</code>), hidden by default.
              </Step>
              <Step>
                Because both start hidden with no other link anywhere in the app, this one Admin
                tile is the only way to find either of them the first time — it can't itself be
                gated behind the flags it exists to control. It replaces what used to be a
                standalone "Voting" tile; Special Events was folded in alongside it rather than
                getting a second cluttering tile of its own, and any future feature of the same
                shape belongs here too.
              </Step>
            </Subsection>
            <Subsection id="sub-occ-toggle" title="Turning a hub on or off">
              <Step>
                <strong>Admin → Occasional Activities</strong> shows both areas with their current
                on/off state at a glance. Tap either one to open its own Manage screen and flip the
                switch — the toggle itself lives there, not on this landing page.
              </Step>
              <Step>
                Voting's Manage screen also has its own Welcome Text editor (used to introduce a
                vote to residents); Special Events' does not — by design, per the standing rule
                that no hub gets a Page Texts editor unless it actually needs one.
              </Step>
              <InfoBox>
                💡 Turning a hub off doesn't touch its data — any votes already cast, or Special
                Events already created, are untouched. It only controls whether the Home tile and
                hub pages are reachable by residents right now.
              </InfoBox>
            </Subsection>
            <Subsection id="sub-occ-showtime" title="Show Time: residents add showings">
              <Step>
                The <strong>Show Time: residents add showings</strong> switch on this page controls
                whether any resident can add a showing from <strong>Show Time › Scheduled › + Add</strong>.
                While it&apos;s <strong>Off</strong>, only admins and Show Time Owners see + Add, so you
                can trial it first. Everyone, admins included, adds showings through the same
                five-question wizard, then uses <strong>Edit</strong> for anything else.
              </Step>
              <Step>
                Every new showing is set to: the Cinema, its capacity from <strong>Admin › Locations</strong>{" "}
                (20 if none is set), up to 4 seats per booking, bookable by anyone, no booking close
                time, no notes, and the creator as coordinator. The seats the creator keeps are a
                normal confirmed booking in their name. The creator must answer Yes to having booked
                the Cinema in the Ingenia app, and it can&apos;t clash with anything else already
                holding the Cinema.
              </Step>
              <Step>
                Show Time Owners get a notification every time someone adds a showing, whoever the
                creator chose to tell. Owners and admins can edit or cancel any showing; a showing&apos;s
                coordinators can edit or cancel their own, and add more coordinators. A coordinator
                who isn&apos;t an admin or Owner can&apos;t leave a showing with no coordinator.
              </Step>
            </Subsection>
            <Subsection id="sub-occ-transport" title="Transport Needs — switch and helpers (added 2026-12-10)">
              <Step>
                <strong>The switch</strong> is in Admin → <strong>Occasional Activities</strong> →{" "}
                <strong>Transport Needs</strong>: <strong>Off</strong> (hidden from everyone),{" "}
                <strong>Admins</strong> (only admins see the Home tile and pages — for a trial) or{" "}
                <strong>Everyone</strong>. It starts Off. While it&apos;s on Admins, only admin helpers are told about
                requests, and &quot;send to everyone&quot; only reaches admins.
              </Step>
              <Step>
                <strong>Helpers</strong> join on the Transport Needs page with <strong>Happy to drive sometimes</strong>.
                Residents only see how many helpers there are; admins can tap the member count next to that button to
                see who. Helpers can pause their alerts until a date.
              </Step>
              <Step>
                Requests, offers and contact details are only visible to the people in the trip — the requester and the
                driver they accepted see each other&apos;s phone and email, even if either is Private. Admins don&apos;t
                get a list of everyone&apos;s trips. Trips close on their own the day after; the automatic
                &quot;send to everyone&quot; runs whenever someone opens the app and once a day.
              </Step>
            </Subsection>
          </Section>

          <Section id="notices-ref" num={12} title="Quick Reference — the Two Real Notice Systems">
            <Subsection id="sub-notices-ref" title="Home banner vs. Club notices">
              <Step>
                Element Happenings has exactly two working ways to post a notice — if a resident asks
                "where's my notice gone" or "how do I post one", check which of these they mean:
              </Step>
              <Step>
                <strong>1. Home banner (Main + Sub Notices)</strong> — community-wide, shown to every
                resident on the Home screen. Set at <strong>Admin → Hub Settings → Happenings Home</strong>{" "}
                (Section 2). Admin-only.
              </Step>
              <Step>
                <strong>2. Group/Club notices</strong> — scoped to one Group/Club, posted from{" "}
                <strong>that club's own page</strong> (not from Admin), notifying everyone who's joined
                it. Usable by that club's Owner or an app admin. No equivalent exists for Social Hive.
              </Step>
              <InfoBox>
                💡 There is no third, general-purpose "notices" screen anywhere in Admin — if you spot one
                that looks unfinished or doesn't seem to do anything, it isn't one of the two systems
                above; flag it rather than assuming it's how to post something.
              </InfoBox>
            </Subsection>
          </Section>

          <Section id="interests" num={13} title="Interests & Skills (Admin › Interests & Skills)">
            <Subsection id="sub-int-skills" title="Interests vs Skills (added 2026-10-03)">
              <Step>
                Two separate lists on the same screen — use the <strong>Interests</strong> /{" "}
                <strong>Skills</strong> switch at the top. An interest (&quot;Ask me about&quot;) connects like-minded residents. A skill (&quot;I can help with&quot;,
                each with an optional short note) is an offer to help the community. Everything below —
                the review queue, Add, Rename, Retire — works the same for both.
              </Step>
              <Step>
                <strong>Make it a skill</strong> / <strong>Make it an interest</strong> moves a chip to the
                other list; residents who chose it keep it. It&apos;s refused if the other list already has
                that wording (merge instead) or if it would take anyone over that list&apos;s limit.
              </Step>
              <Step>
                Keep licensed trades — electrical, plumbing, gas — off the Skills list, and reject them
                if suggested: in NSW that work needs a licence, and listing it would advertise unlicensed
                work. Skills are favours between neighbours: no payment, and residents see a line saying
                they aren&apos;t checked or endorsed by the committee or Ingenia.
              </Step>
            </Subsection>
            <Subsection id="sub-int-what" title="What residents see (added 2026-10-02)">
              <Step>
                Residents tick interests on their Profile under <strong>Ask me about</strong> (as many as they like).
                Approved interests show in Info › Contacts, in the contact&apos;s expanded (More) view, as{" "}
                <em>Ask me about: …</em>, and skills as <em>Can help with: …</em>. Both are found by
                Contacts search, and both appear under Info › Interests &amp; Skills (Search Skills / Search Interests).
              </Step>
              <Step>
                A resident with <strong>Hide my name</strong> on has their interests locked and hidden
                from everyone, admins included. Their picks are kept and reappear if they turn it off.
                This is enforced on the server, not just on screen.
              </Step>
            </Subsection>
            <Subsection id="sub-int-review" title="Reviewing suggestions — Approve, Merge, Reject">
              <Step>
                A resident can type an interest that isn&apos;t on the list. It goes to{" "}
                <strong>Admin › Interests &amp; Skills</strong> under <strong>Waiting for review</strong> (on whichever list it was suggested for), showing who
                suggested it and how many residents chose it. Until it&apos;s approved it shows in
                orange on the Info › Interests &amp; Skills page (so neighbours can already find each other) but not on
                Contacts cards or in Contacts search. A red number on the Admin button and the Interests tile shows how
                many are waiting, and admins get one notification each morning (around 8am) when new
                ones have arrived.
              </Step>
              <Step>
                <strong>Approve</strong> adds it to the list as is. <strong>Merge into…</strong> moves
                everyone who chose it onto an existing interest you pick (use this for near-duplicates
                like &quot;Veggies&quot; → Gardening). <strong>Reject</strong> removes it from everyone
                who chose it. In each case those residents get an in-app notice (no phone alert).
              </Step>
            </Subsection>
            <Subsection id="sub-int-list" title="Managing the list — Add, Rename, Retire">
              <Step>
                <strong>Add</strong> puts a new interest straight on the list. <strong>Rename</strong>{" "}
                changes the wording everywhere at once — residents keep their tick.{" "}
                <strong>Retire</strong> hides an interest from Profile, Contacts and search but keeps
                residents&apos; picks; <strong>Restore</strong> (under Retired) brings it back with
                those picks intact.
              </Step>
            </Subsection>
          </Section>

          <Section id="streets" num={14} title="Streets — House Numbers & Street Names (Admin › Streets)">
            <Subsection id="sub-streets-why" title="Why there's a street list (added 2026-10-03)">
              <Step>
                House numbers around the village don&apos;t run in any order, so residents give directions
                by street. <strong>Admin › Locations › Streets</strong> holds the community&apos;s street names. Residents
                pick theirs from this list on their Profile, next to their house number — they can&apos;t
                type a street of their own, so every address reads the same way.
              </Step>
              <Step>
                Until at least one street is added, residents don&apos;t see a Street option at all. Once
                streets exist, addresses show as e.g. <strong>92 Mosaic Street</strong> on Contacts cards,
                Info › Interests &amp; Skills, the resident pickers (walk-up booking, Invite a Neighbour) and the Contacts
                export, which gains a <strong>Street</strong> column. Contacts also gets a{" "}
                <strong>Street</strong> sort (street A–Z, then house number).
              </Step>
              <Step>
                A Private (Hide my name) resident&apos;s street is hidden exactly like their house number.
              </Step>
            </Subsection>
            <Subsection id="sub-streets-manage" title="Adding, renaming and deleting streets">
              <Step>
                <strong>Add</strong> types a new name onto the list (duplicates are refused, ignoring
                capitals and extra spaces). <strong>Rename</strong> fixes a name for everyone on that street
                in one go. Each street shows how many people are on it.
              </Step>
              <Step>
                <strong>Delete</strong> only works for a street nobody is on — otherwise you&apos;re told how
                many people are still there, so nobody&apos;s address quietly disappears. Rename it instead,
                or move those residents first (from their card in Info › Contacts).
              </Step>
              <Step>
                Admins can set a resident&apos;s street from their card in <strong>Info › Contacts</strong>,
                same as the house number — whichever was saved last wins.
              </Step>
            </Subsection>
            <Subsection id="sub-streets-numbers" title="House numbers — numbers only">
              <Step>
                House numbers are whole numbers only (no letters or street names), with no upper limit so
                the app works for other communities too. The box only accepts digits, the server checks it
                again, and the database itself refuses anything else. A leading zero is dropped
                (007 becomes 7).
              </Step>
            </Subsection>
          </Section>

          <Section id="newfeatures" num={15} title="New Features — Announcing What's New (Admin › New Features)">
            <Subsection id="sub-nf-how" title="How an announcement gets made (added 2026-10-03)">
              <Step>
                When something new for residents is delivered, a short write-up is drafted: the feature&apos;s
                name, a one-line summary, what it does, up to six &quot;how to use it&quot; steps and where to
                find it. Drafts are usually written at the end of each development session; an admin can also
                add one with <strong>+ New</strong>. Admin-only tools and bug fixes aren&apos;t announced.
              </Step>
              <Step>
                Nothing reaches residents until an admin taps <strong>Approve</strong>. Everything approved
                goes out together the next morning at <strong>8:30am</strong>: one PDF covering that day&apos;s
                features, filed in Documents › New Features, and one notification (also pushed to phones)
                that opens it.
              </Step>
            </Subsection>
            <Subsection id="sub-nf-approve" title="Approving, editing and rejecting">
              <Step>
                Under <strong>Waiting</strong>, each item has <strong>Preview PDF</strong> (exactly how it
                will look), <strong>Edit</strong>, <strong>Approve</strong> and <strong>Reject</strong>. An
                approved item shows when it goes out and can be put <strong>Back to draft</strong> any time
                before then. Rejected items are never announced.
              </Step>
              <Step>
                <strong>Approve — don&apos;t post</strong> is for small changes that aren&apos;t worth announcing:
                the write-up is accepted but never goes into a PDF or a notification. It shows in{" "}
                <strong>History</strong> as &quot;Not posted&quot;, and can be put <strong>Back to draft</strong>{" "}
                if you change your mind.
              </Step>
              <Step>
                The <strong>History</strong> list shows past announcements with a link to each PDF, plus anything
                approved but not posted. Once sent, an item can&apos;t be changed.
              </Step>
            </Subsection>
            <Subsection id="sub-nf-switch" title="The on/off switch and who gets it">
              <Step>
                <strong>Daily announcement</strong> must be On for anything to go out — while Off, approved
                items simply wait. <strong>Who gets it</strong> is <strong>Admins only</strong> to start (a
                trial run) or <strong>Community wide</strong> (every resident with a login). Both start Off and
                Admins only.
              </Step>
            </Subsection>
            <Subsection id="sub-nf-folder" title="Where it ends up — Documents › New Features">
              <Step>
                The PDFs live in a built-in <strong>New Features</strong> category in Info › Documents. They
                don&apos;t clutter the main list: they sit in a folder row at the bottom and under the{" "}
                <strong>✨ New Features</strong> pill (always last). Search still finds them. The category is
                built in, so it can&apos;t be deleted from Manage Categories.
              </Step>
            </Subsection>
          </Section>

          <Section id="proposals" num={16} title="Group Proposals — New Groups Suggested by Residents (Admin › Group Proposals)">
            <Subsection id="sub-gp-flow" title="How a proposal becomes a club (added 2026-10-04)">
              <Step>
                Any resident can tap <strong>+ Propose a group</strong> on the Groups &amp; Clubs page and give
                it a name and a short description. Every admin is notified (also pushed to phones). The proposal
                stays hidden from everyone except the person who proposed it until an admin approves it.
              </Step>
              <Step>
                Once approved, every resident is notified (also pushed to phones) and it appears under <strong>Proposed groups</strong> on the Groups &amp; Clubs page,
                where any resident can tap <strong>I&apos;d join</strong> (once each, and they can take it back).
                The proposer counts as the first person. When the number reaches the threshold, admins get a
                second notification: it&apos;s ready to become a club.
              </Step>
            </Subsection>
            <Subsection id="sub-gp-review" title="Approving, editing and declining">
              <Step>
                Under <strong>Waiting for approval</strong>, tap <strong>Approve</strong> to show it to everyone,
                <strong> Edit wording</strong> to tidy the name or description first, or <strong>Decline…</strong>
                with an optional reason. The proposer is told the outcome in their notifications. A live
                proposal can be taken down with <strong>Close…</strong>; the proposer can also withdraw their own.
                A name that matches an existing club or another open proposal is refused.
              </Step>
            </Subsection>
            <Subsection id="sub-gp-create" title="Creating the club">
              <Step>
                Proposals that have enough support sit under <strong>Ready to create</strong>. Tap{" "}
                <strong>Create club…</strong> then <strong>Create club</strong>. The new club takes the
                proposal&apos;s name and description and the next free colour. The proposer becomes its Owner,
                and everyone who tapped I&apos;d join is added as a member and notified.
              </Step>
              <Step>
                From there the Owner runs it with the usual <strong>⚙ Manage</strong> tools. Admins can change
                anything else (colour, event options, more Owners) in <strong>Admin › Groups &amp; Clubs</strong>.
              </Step>
            </Subsection>
            <Subsection id="sub-gp-threshold" title="The threshold and the 60-day limit">
              <Step>
                <strong>People needed before a club can be created</strong> sits at the top of the screen. It
                starts at 5 and can be set from 2 to 50. A live proposal that hasn&apos;t become a club 60 days
                after it was approved disappears from the Groups &amp; Clubs page and moves to{" "}
                <strong>Closed</strong> as Expired.
              </Step>
            </Subsection>
          </Section>

          <Section id="swap" num={17} title="Swap & Sell (Admin › Occasional Activities › Swap & Sell)">
            <Subsection id="sub-swap-on" title="Turning it on (added 2026-10-05)">
              <Step>
                Swap &amp; Sell lets residents list things For sale, Free or Wanted, and message each other privately about one
                listing at a time. It starts hidden. Open <strong>Admin › Occasional Activities › Swap &amp; Sell</strong>: Preview and
                Production are switched separately, so you can try it on Preview first. While it&apos;s hidden, admins can still
                use it from that page (tap <strong>Open Swap &amp; Sell →</strong>); residents see nothing. While it&apos;s hidden, Swap &amp; Sell shows in the bottom menu for admins only; once live, every resident gets it there (Home, Calendar, Bookings, Swap &amp; Sell, plus Admin for admins).
              </Step>
              <Step>
                Nothing is announced when something is listed. Residents who tap <strong>+ Join</strong> on the Swap &amp; Sell page get a
                notification for each new listing (never for their own). New-listing alerts are only sent while it&apos;s live.
              </Step>
              <Step>
                Any resident can tap <strong>🔗 Copy Link</strong> on a listing to post it in a chat group outside the app. Opening it
                needs a resident login. The link&apos;s preview in the chat shows the title, price and photo to everyone there, never the seller. Document
                links show the document&apos;s title, and event links the title, date, place and picture. A chat keeps the preview it first
                made, so later changes don&apos;t show on links already sent. Once the listing is sold, hidden or
                comes down, the link says it&apos;s no longer available.
              </Step>
            </Subsection>
            <Subsection id="sub-swap-cap" title="The listing cap">
              <Step>
                <strong>Active listings per resident</strong> sets how many listings each resident can have showing at once
                (starts at 2, between 1 and 20). Available and Reserved count; Sold, Given away, Found, expired and hidden ones don&apos;t.
                Listings come down by themselves after 30 days; the seller is reminded 3 days before and can tap Keep it listed.
              </Step>
            </Subsection>
            <Subsection id="sub-swap-reports" title="Reports, hiding and blocking">
              <Step>
                Any resident can report a listing, and either person in a conversation can report it. Every admin is notified.
                Reports appear on the Manage Swap &amp; Sell page with <strong>Read conversation</strong> (for a reported conversation),
                <strong> Hide listing</strong>, <strong>Block seller from listing</strong> and <strong>Mark dealt with</strong>.
              </Step>
              <Step>
                A hidden listing disappears from Browse straight away; put it back from <strong>Hidden listings</strong>. A block stops
                that resident creating new listings but leaves their existing ones (hide those separately) and they can still message
                about other people&apos;s listings. Unblock from <strong>Blocked from listing</strong>. Admins can also hide any listing
                from its own detail sheet.
              </Step>
            </Subsection>
            <Subsection id="sub-swap-privacy" title="What admins can and can't see">
              <Step>
                Admins cannot read conversations unless one has been reported. Once reported, it&apos;s readable from the report.
              </Step>
              <Step>
                Private (hide_name) does not apply in Swap &amp; Sell: display names are always shown so people know who they&apos;re
                dealing with. A Private resident sees a one-time note about this, and must tap OK, before their first listing or message.
              </Step>
            </Subsection>
          </Section>

          <div style={{ marginTop: "2rem", paddingTop: "1.5rem", borderTop: `1px solid ${border}`, textAlign: "center" }}>
            <img src="/logo_hex_bee.png" alt="" style={{ width: 36, height: 36, opacity: 0.4, marginBottom: "0.5rem" }} />
            <p style={{ fontSize: "0.8rem", color: muted, margin: 0, lineHeight: 1.6 }}>
              Element Happenings — Administration Manual<br />
              Reflects the live app as of 2026-08-18. If a screen has changed since, trust the app over this page and flag the drift.
            </p>
          </div>

        </div>
      </div>
    </>
  )
}
