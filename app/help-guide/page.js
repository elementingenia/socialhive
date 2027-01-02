"use client"
import { useState, useEffect, useMemo, useRef } from "react"
import { HOME_SCREEN_LEAD, IPHONE_STEPS, ANDROID_STEPS, GOOD_TO_KNOW } from "@/lib/welcomePack"
import { BAR_ENABLED } from "@/lib/features"

const BASE = "https://tzzxwvbqszzrruxjrpcs.supabase.co/storage/v1/object/public/help-screenshots"
const IMG = (name) => `${BASE}/${name}`

const PRINT_STYLE = `
  @media print {
    .no-print { display: none !important; }
    .print-break { page-break-before: always; break-before: page; }
    body { background: #fff !important; }
    img { max-width: 260px !important; break-inside: avoid; }
    section { break-inside: avoid; page-break-inside: avoid; }
    h2 { page-break-after: avoid; break-after: avoid; }
    a { color: inherit !important; text-decoration: none !important; }
  }
`

const teal   = "#2a9d8f"
const text   = "#2d2d2d"
const muted  = "#666"
const border = "#e2e8f0"
const bg     = "#faf8f5"

const EC_BADGE = (
  <span style={{
    display: "inline-block",
    background: teal,
    color: "#fff",
    fontSize: "0.6rem",
    fontWeight: 700,
    letterSpacing: "0.05em",
    padding: "2px 8px",
    borderRadius: 20,
    marginLeft: 8,
    verticalAlign: "middle",
    textTransform: "uppercase",
  }}>EC only</span>
)

const RAW_SECTIONS = [
  {
    id: "header", num: "—", title: "Getting Around — The App Header",
    subs: [
      { title: "The header bar",                    id: "sub-header-bar" },
      { title: "Your account menu (avatar pill)",   id: "sub-header-account" },
    ],
  },
  {
    id: "access", num: 1, title: "Signing In, Registering & Changing Your Password",
    subs: [
      { title: "Sign In",                    id: "sub-signin" },
      { title: "Putting the app on your Home Screen", id: "sub-home-screen" },
      { title: "Register — first time users", id: "sub-register" },
      { title: "Change Password",             id: "sub-password" },
    ],
  },
  {
    id: "profile", num: 2, title: "Your Profile & PIN",
    subs: [
      { title: "Updating your profile", id: "sub-profile-update" },
      { title: "Changing your PIN",     id: "sub-profile-pin" },
      { title: "The weekly digest",     id: "sub-profile-digest" },
      { title: "Ask me about — your interests", id: "sub-profile-interests" },
      { title: "I can help with — your skills", id: "sub-profile-skills" },
    ],
  },
  {
    id: "movies", num: 3, title: "Show Time — Screenings, Booking & Library",
    subs: [
      { title: "Show Time Home layout",                       id: "sub-movies-home" },
      { title: "The Next Screening card",                    id: "sub-movies-nextcard" },
      { title: "IMDb & Rotten Tomatoes ratings",             id: "sub-movies-ratings" },
      { title: "Booking a seat",                             id: "sub-movies-booking" },
      { title: "After you have booked",                      id: "sub-movies-afterbook" },
      { title: "Rating films — the community voting panel",  id: "sub-movies-voting" },
      { title: "Scheduled screenings list",                  id: "sub-movies-scheduled" },
      { title: "Adding your own showing",                    id: "sub-movies-addshowing" },
      { title: "Repeating showings",                         id: "sub-movies-repeating" },
      { title: "Suggestions library",                        id: "sub-movies-library" },
      { title: "DVD library",                                id: "sub-movies-dvd" },
      { title: "Coordinator panel (EC only)",                id: "sub-movies-ec" },
    ],
  },
  {
    id: "social", num: 4, title: "Social Hive — Community Activities & Trips",
    subs: [
      { title: "Social Hive hub home",         id: "sub-social-home" },
      { title: "Viewing and booking events",   id: "sub-social-events" },
      { title: "Event detail & booking",       id: "sub-social-detail" },
      { title: "Riding the Community Bus",     id: "sub-social-bus" },
      { title: "Hive Funds — where the money goes", id: "sub-social-funds" },
      { title: "Coordinator panel (EC only)",  id: "sub-social-ec" },
    ],
  },
  {
    id: "clubs", num: 5, title: "Groups & Clubs — including Book Club",
    subs: [
      { title: "Groups & Clubs home",                     id: "sub-clubs-home" },
      { title: "Proposing a new group",                    id: "sub-clubs-propose" },
      { title: "A club's page — welcome, contact & Ask a Question", id: "sub-clubs-page" },
      { title: "Signing up for a meeting or activity",     id: "sub-clubs-signup" },
      { title: "Bringing something",                       id: "sub-clubs-bring" },
      { title: "Riding the Community Bus",                 id: "sub-clubs-bus" },
      { title: "Book Club — current pick, suggestions & voting", id: "sub-clubs-bookclub" },
      { title: "Coordinator & Owner panel (EC only)",       id: "sub-clubs-ec" },
    ],
  },
  {
    id: "info", num: 6, title: "Info — Contacts, Interests & Skills, Documents",
    subs: [
      { title: "Finding a contact",     id: "sub-info-contacts" },
      { title: "Recommending a tradesperson", id: "sub-info-trades" },
      { title: "Finding someone by skill or interest", id: "sub-info-interests" },
      { title: "Community documents",   id: "sub-info-documents" },
      { title: "My Stuff — your pinned people and documents", id: "sub-info-mystuff" },
    ],
  },
  {
    id: "questions", num: 7, title: "Ask a Question",
    subs: [
      { title: "Asking a question",           id: "sub-questions-ask" },
      { title: "Your questions & answering",  id: "sub-questions-mine" },
    ],
  },
  {
    id: "bar", num: 8, title: "My Bar — Honour Bar & Tab",
    subs: [
      { title: "The bar menu",              id: "sub-bar-menu" },
      { title: "Adding to your tab",        id: "sub-bar-add" },
      { title: "Your current tab",          id: "sub-bar-tab" },
      { title: "Reconciliation (EC only)",  id: "sub-bar-ec" },
    ],
  },
  {
    id: "calendar", num: 9, title: "Community Calendar & Booking a Space",
    subs: [
      { title: "Finding an event",                           id: "sub-calendar-find" },
      { title: "Inviting a neighbour",                       id: "sub-calendar-invite" },
      { title: "Opening an event link someone sent you",     id: "sub-calendar-sharedlink" },
      { title: "Booking a common space from the Calendar",  id: "sub-calendar-space" },
      { title: "The Space Bookings hub",                     id: "sub-calendar-spacehub" },
      { title: "Allow others to join",                       id: "sub-calendar-spacepromote" },
    ],
  },
  {
    id: "bookings", num: 10, title: "My Bookings",
    subs: [
      { title: "Understanding booking status", id: "sub-bookings-status" },
      { title: "My Space Bookings — editing and cancelling", id: "sub-bookings-space" },
      { title: "Reminders for events you're booked on", id: "sub-bookings-reminders" },
      { title: "Notices about an event you're booked on", id: "sub-bookings-notices" },
      { title: "Sending a notice to your attendees", id: "sub-bookings-notices-ec" },
    ],
  },
  {
    id: "voting", num: 11, title: "Voting",
    subs: [
      { title: "Casting your vote",                id: "sub-voting-cast" },
      { title: "Results and turnout",               id: "sub-voting-results" },
      { title: "Running a vote (Owner/admin/coordinator)",  id: "sub-voting-ec" },
    ],
  },
  {
    id: "surveys", num: 12, title: "Surveys",
    subs: [
      { title: "Answering a survey",                    id: "sub-surveys-answer" },
      { title: "Surveys for your group",                id: "sub-surveys-groups" },
      { title: "Running a survey (Owner/admin only)",   id: "sub-surveys-ec" },
    ],
  },
  {
    id: "special", num: 12, title: "Special Events",
    subs: [
      { title: "Special Events hub home",       id: "sub-special-home" },
      { title: "Viewing and booking events",    id: "sub-special-events" },
      { title: "Coordinator panel (EC only)",   id: "sub-special-ec" },
    ],
  },
  {
    id: "news", num: 13, title: "Happenings News",
    subs: [
      { title: "Reading recaps and leaving a heart", id: "sub-news-hearts" },
      { title: "Posting a recap (coordinators)", id: "sub-news-post" },
    ],
  },
  {
    id: "swap", num: 14, title: "Swap & Sell",
    subs: [
      { title: "Browsing and joining",               id: "sub-swap-browse" },
      { title: "Sharing a listing in a chat group",  id: "sub-swap-link" },
      { title: "Listing something",                  id: "sub-swap-list" },
      { title: "Messaging about a listing",          id: "sub-swap-messages" },
      { title: "My Listings — editing, Reserved, Sold and keeping it listed", id: "sub-swap-mine" },
      { title: "Your name, reporting, and payment",  id: "sub-swap-safety" },
    ],
  },
  {
    id: "transport", num: 15, title: "Transport Needs",
    subs: [
      { title: "Asking for a lift",                        id: "sub-transport-ask" },
      { title: "Offers, choosing a driver, and contact",   id: "sub-transport-accept" },
      { title: "Offering to drive",                        id: "sub-transport-offer" },
      { title: "Changing or cancelling a trip",            id: "sub-transport-change" },
      { title: "Trips in your Calendar and My Stuff",      id: "sub-transport-calendar" },
    ],
  },
]

// Bar section parked (feature not in scope) — see lib/features.js. Filtered
// out and the remaining sections renumbered so the guide has no gaps; flip
// BAR_ENABLED back on to restore it with correct numbering automatically.
const SECTIONS = (() => {
  let n = 0
  return RAW_SECTIONS
    .filter(s => BAR_ENABLED || s.id !== "bar")
    .map(s => (s.num === "—" ? s : { ...s, num: ++n }))
})()
const secNum = (id) => SECTIONS.find(s => s.id === id)?.num

function Section({ id, num, title, children }) {
  return (
    <section id={id} style={{ marginBottom: "3rem" }}>
      <h2 style={{
        fontSize: "1.1rem",
        fontWeight: 800,
        color: teal,
        margin: "0 0 1rem",
        paddingBottom: "0.5rem",
        borderBottom: `3px solid ${teal}`,
        display: "flex",
        alignItems: "center",
        gap: "0.6rem",
      }}>
        {num !== "—" && (
          <span style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: 28,
            height: 28,
            borderRadius: "50%",
            background: teal,
            color: "#fff",
            fontSize: "0.8rem",
            fontWeight: 800,
            flexShrink: 0,
          }}>{num}</span>
        )}
        {title}
      </h2>
      {children}
    </section>
  )
}

function Subsection({ id, title, ecOnly, children }) {
  return (
    <div id={id} style={{ marginBottom: "1.75rem", paddingLeft: "0.5rem", borderLeft: `3px solid ${border}`, scrollMarginTop: "1rem" }}>
      <h3 style={{
        fontSize: "0.9rem",
        fontWeight: 700,
        color: text,
        margin: "0 0 0.75rem",
        display: "flex",
        alignItems: "center",
      }}>
        {title}{ecOnly && EC_BADGE}
      </h3>
      {children}
    </div>
  )
}

function Step({ img, alt, children }) {
  return (
    <div style={{ marginBottom: "1rem" }}>
      {img && (
        <img
          src={img}
          alt={alt || ""}
          style={{
            width: "100%",
            maxWidth: 280,
            display: "block",
            margin: "0 auto 0.85rem",
            borderRadius: 12,
            border: `1px solid ${border}`,
            boxShadow: "0 2px 12px rgba(0,0,0,0.09)",
          }}
        />
      )}
      <p style={{ fontSize: "0.88rem", color: "#444", lineHeight: 1.7, margin: 0 }}>{children}</p>
    </div>
  )
}

function InfoBox({ children }) {
  return (
    <div style={{
      background: "#f0faf9",
      border: `1px solid ${teal}`,
      borderRadius: 10,
      padding: "0.75rem 1rem",
      marginBottom: "1rem",
      fontSize: "0.85rem",
      color: "#1a5c55",
      lineHeight: 1.65,
    }}>
      {children}
    </div>
  )
}

// Builds a searchable index of every Section/Subsection's real rendered text,
// straight from the DOM -- no separate content duplicated to keep in sync.
// Each Section's own entry excludes its Subsections' text (cloned + stripped)
// so a match inside a subsection doesn't also surface its whole parent
// section as a second, redundant result.
function buildSearchIndex(sections) {
  const index = []
  for (const sec of sections) {
    const secEl = typeof document !== "undefined" ? document.getElementById(sec.id) : null
    if (secEl) {
      const clone = secEl.cloneNode(true)
      clone.querySelectorAll('[id^="sub-"]').forEach(n => n.remove())
      const text = (clone.textContent || "").replace(/\s+/g, " ").trim()
      if (text) index.push({ id: sec.id, title: sec.title, sectionTitle: sec.title, text })
    }
    for (const sub of sec.subs || []) {
      const el = typeof document !== "undefined" ? document.getElementById(sub.id) : null
      if (!el) continue
      const text = (el.textContent || "").replace(/\s+/g, " ").trim()
      index.push({ id: sub.id, title: sub.title, sectionTitle: sec.title, text })
    }
  }
  return index
}

// Every query word must appear as a substring somewhere in the title or body
// -- simple, forgiving of word order, and doesn't need an exact phrase match.
// Title hits are ranked above body-only hits.
function searchIndex(index, query) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const results = []
  for (const entry of index) {
    const titleLc = entry.title.toLowerCase()
    const textLc = entry.text.toLowerCase()
    const inTitle = words.every(w => titleLc.includes(w))
    const inBody  = words.every(w => titleLc.includes(w) || textLc.includes(w))
    if (!inBody) continue
    results.push({ ...entry, score: inTitle ? 2 : 1 })
  }
  results.sort((a, b) => b.score - a.score)
  return results.slice(0, 8)
}

// A short preview centred on the first matched word, so the result shows WHY
// it matched rather than just the start of the subsection.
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
      ? <mark key={i} style={{ background: "#cdeee9", color: text, borderRadius: 3, padding: "0 2px" }}>{part}</mark>
      : <span key={i}>{part}</span>
  )
}

export default function HelpGuidePage() {
  const [tocOpen, setTocOpen] = useState(true)
  const [query, setQuery] = useState("")
  const [searchReady, setSearchReady] = useState(false)
  const indexRef = useRef([])

  // Build once after the guide's full content has actually mounted -- every
  // Section/Subsection needs to exist in the DOM first for textContent to be
  // real. Content is static (no async data), so a one-off build on mount is
  // enough; nothing here ever changes after first paint.
  useEffect(() => {
    indexRef.current = buildSearchIndex(SECTIONS)
    setSearchReady(true)
  }, [])

  // 2-char minimum before showing results, matching the live-search convention
  // used elsewhere in the app (Admin pickers) -- avoids a noisy result list
  // while someone's still typing the first letter or two.
  const results = useMemo(() => {
    if (!searchReady || query.trim().length < 2) return []
    return searchIndex(indexRef.current, query)
  }, [query, searchReady])

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const goToResult = (id) => {
    scrollTo(id)
    setQuery("")
  }

  const tocBtnStyle = {
    background: "none", border: "none", cursor: "pointer",
    fontFamily: "inherit", padding: 0, textAlign: "left",
    textDecoration: "underline",
  }

  return (
    <>
      <style>{PRINT_STYLE}</style>
      <div style={{ minHeight: "100vh", background: bg, fontFamily: "'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif", color: text }}>

        {/* ── Pinned action bar ── stays on screen however far the reader scrolls,
             so there is always a way back to the app (BUG-111). */}
        <div className="no-print" style={{
          position: "sticky", top: 0, zIndex: 30,
          background: "#fff", borderBottom: `1px solid ${border}`,
          boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
          padding: "0.6rem 1rem",
          display: "flex", alignItems: "center", justifyContent: "space-between",
          gap: "0.5rem", flexWrap: "wrap",
        }}>
          <a
            href="/home"
            style={{
              display: "inline-flex", alignItems: "center", minHeight: 44,
              padding: "0.55rem 1.1rem",
              background: "#1a7a6e", color: "#fff",
              borderRadius: 22, fontSize: "0.95rem", fontWeight: 700,
              fontFamily: "inherit", textDecoration: "none", whiteSpace: "nowrap",
            }}
          >← Back to the app</a>
          <button
            onClick={() => window.print()}
            style={{
              minHeight: 44, padding: "0.55rem 1rem",
              background: "#fff", color: "#1a7a6e",
              border: "1px solid #1a7a6e", borderRadius: 22,
              fontSize: "0.85rem", fontWeight: 600, cursor: "pointer",
              fontFamily: "inherit", whiteSpace: "nowrap",
            }}
          >↓ Save as PDF</button>
        </div>

        {/* ── Document header ── */}
        <header style={{
          background: `linear-gradient(135deg, ${teal} 0%, #1a7a6e 100%)`,
          color: "#fff",
          padding: "2rem 1.5rem 1.75rem",
          position: "relative",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1rem" }}>
            <img src="/logo_hex_bee.png" alt="" style={{ width: 52, height: 52, filter: "brightness(0) invert(1) opacity(0.9)" }} />
            <div>
              <div style={{ fontSize: "0.65rem", fontWeight: 700, letterSpacing: "0.18em", opacity: 0.8, textTransform: "uppercase", marginBottom: 2 }}>Element Happenings</div>
              <div style={{ fontSize: "1.6rem", fontWeight: 900, lineHeight: 1.1 }}>User Guide</div>
            </div>
          </div>

          <p style={{ fontSize: "0.9rem", lineHeight: 1.65, opacity: 0.92, margin: 0, maxWidth: 560 }}>
            Welcome to Element Happenings — the community app for Fullerton Cove residents. This guide
            covers everything from signing in for the first time, to booking screenings and social
            events, joining Groups & Clubs, finding a contact or document, asking a question,
            {BAR_ENABLED ? " tracking your bar tab," : ""} and booking a common space for your own use.
            Sections marked <strong>EC only</strong> are for Element Communities coordinators and each
            area's assigned Owner.
          </p>
        </header>

        {/* ── Search ── */}
        <div className="no-print" style={{ background: "#fff", borderBottom: `1px solid ${border}`, padding: "0.85rem 1.25rem", position: "relative" }}>
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="🔍 Search the guide… (e.g. “bring a dish”, “PIN”, “Ingenia”)"
            style={{
              width: "100%",
              padding: "0.65rem 0.9rem",
              borderRadius: 10,
              border: `1px solid ${border}`,
              background: bg,
              color: text,
              fontSize: "0.88rem",
              fontFamily: "inherit",
              boxSizing: "border-box",
            }}
          />
          {query.trim().length >= 2 && (
            <div style={{
              position: "absolute", left: "1.25rem", right: "1.25rem", top: "calc(100% - 0.4rem)",
              background: "#fff", border: `1px solid ${border}`, borderRadius: 10,
              boxShadow: "0 8px 24px rgba(0,0,0,0.12)", zIndex: 20, maxHeight: "60vh", overflowY: "auto",
            }}>
              {results.length === 0 ? (
                <div style={{ padding: "1rem", fontSize: "0.85rem", color: muted }}>
                  No matches for “{query}”. Try a different word, or browse the sections below.
                </div>
              ) : results.map(r => (
                <button
                  key={r.id}
                  onClick={() => goToResult(r.id)}
                  style={{
                    display: "block", width: "100%", textAlign: "left",
                    padding: "0.7rem 0.9rem", background: "none", border: "none",
                    borderBottom: `1px solid ${border}`, cursor: "pointer", fontFamily: "inherit",
                  }}
                >
                  <div style={{ fontSize: "0.7rem", color: muted, textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 2 }}>
                    {r.sectionTitle}{r.title !== r.sectionTitle ? ` › ${r.title}` : ""}
                  </div>
                  <div style={{ fontSize: "0.82rem", color: "#444", lineHeight: 1.5 }}>
                    {snippetFor(r, query)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ── Table of Contents ── */}
        <div style={{ background: "#fff", borderBottom: `1px solid ${border}` }}>
          <button
            className="no-print"
            onClick={() => setTocOpen(v => !v)}
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "0.85rem 1.25rem",
              background: "none",
              border: "none",
              cursor: "pointer",
              fontFamily: "inherit",
              fontSize: "0.85rem",
              fontWeight: 700,
              color: text,
              borderBottom: tocOpen ? `1px solid ${border}` : "none",
            }}
          >
            <span>📋 Contents</span>
            <span style={{ fontSize: "0.75rem", color: muted }}>{tocOpen ? "▲ hide" : "▼ show"}</span>
          </button>

          <div style={{ display: tocOpen ? "block" : "none" }}>
            <ol style={{ margin: 0, padding: "0.75rem 1.25rem 1rem 2.5rem", listStyle: "none" }}>
              {SECTIONS.map(s => (
                <li key={s.id} style={{ marginBottom: "0.6rem" }}>
                  <button
                    className="no-print"
                    onClick={() => scrollTo(s.id)}
                    style={{
                      ...tocBtnStyle,
                      fontSize: "0.88rem",
                      color: teal,
                      fontWeight: 700,
                      textDecorationColor: "rgba(42,157,143,0.3)",
                    }}
                  >
                    {s.num !== "—" ? `${s.num}. ` : ""}{s.title}
                  </button>
                  {s.subs && s.subs.length > 0 && (
                    <ul style={{ margin: "0.3rem 0 0 1rem", padding: 0, listStyle: "none" }}>
                      {s.subs.map(sub => (
                        <li key={sub.id} style={{ marginBottom: "0.15rem" }}>
                          <button
                            className="no-print"
                            onClick={() => scrollTo(sub.id)}
                            style={{
                              ...tocBtnStyle,
                              fontSize: "0.79rem",
                              color: "#2a7a72",
                              fontWeight: 500,
                              textDecorationColor: "rgba(42,157,143,0.2)",
                            }}
                          >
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

        {/* ── Main content ── */}
        <div style={{ maxWidth: 640, margin: "0 auto", padding: "2rem 1.25rem 4rem" }}>

          {/* ── HEADER (no number) ── */}
          <Section id="header" num="—" title="Getting Around — The App Header">
            <Subsection id="sub-header-bar" title="The header bar">
              <Step img={IMG("06-movies.png")} alt="App header bar">
                Every page in Element Happenings has a header bar at the top of the screen. It has three
                parts:
              </Step>
              <Step>
                <strong>Left — Element Happenings logo.</strong> Tapping the logo takes you directly back
                to the Home page from anywhere in the app.
              </Step>
              <Step>
                <strong>Centre — Current page name.</strong> This tells you which section of the app you
                are in — for example "Show Time", "Social Hive", "Calendar", or "My Bookings". It updates
                automatically as you move around the app.
              </Step>
              <Step>
                <strong>Right — Your account controls.</strong> On the right-hand side you will see up
                to three items: a bell icon for notifications, a <strong>?</strong> button that opens this help guide in a new tab, and
                your <strong>account pill</strong> showing your name (and your photo if you have uploaded
                one).
              </Step>
            </Subsection>

            <Subsection id="sub-header-account" title="Your account menu (avatar pill)">
              <Step>
                Tap your name or profile photo on the right-hand side of the header to open the account
                menu. This menu has three options — four if your account has admin rights:
              </Step>
              <Step>
                <strong>Administration Manual</strong> — admin accounts only. Opens a separate guide
                covering the Admin panel and admin-only screens (Hub Settings, Locations, Residents, and more).
              </Step>
              <Step>
                <strong>Update Profile</strong> — change your display name, email address, and house
                number. If you upload a profile photo, it will appear in the header pill instead of your
                name.
              </Step>
              <Step>
                <strong>Change PIN</strong> — set or update your 4-digit PIN, used to sign in and
                confirm account actions.
              </Step>
              <Step>
                <strong>Sign Out</strong> — signs you out on this device only. You stay signed in on your other devices. Tap <strong>Sign
                In</strong> on the login screen to get back in.
              </Step>
              <InfoBox>
                💡 If you see a red dot or number on the bell icon, you have unread notifications. Tap
                the bell to open the notifications panel and see what's new. Tap the ✓ next to one to
                mark it as read, or tap <strong>✓ Mark all as read</strong> to clear them all at once.
              </InfoBox>
            </Subsection>
          </Section>

          {/* ── 1. SIGN IN & REGISTER ── */}
          <Section id="access" num={secNum("access")} title="Signing In, Registering & Changing Your Password">
            <Subsection id="sub-signin" title="Sign In">
              <Step img={IMG("01-login.png")} alt="Sign In screen">
                When you open Element Happenings you will see the sign-in screen. Enter your{" "}
                <strong>username</strong> and <strong>password</strong>, then tap{" "}
                <strong>Sign In</strong>. If you have previously signed in on this device, the app
                may remember your username.
              </Step>
              <Step>
                <strong>Got a welcome card or welcome pack?</strong> Scan the square code with your phone camera, tap
                the card if you are reading the pack on your phone, or type the website on the card. Your username is filled in for you: enter the password from the card
                and tap <strong>Sign In</strong>. You will then be asked to choose your own new password.
              </Step>
            </Subsection>

            {/* Linked from the welcome pack's Text / Email message
                (lib/welcomePack.js homeScreenGuideUrl) -- keep this id. The
                steps are the same ones printed in the pack. */}
            <Subsection id="sub-home-screen" title="Putting the app on your Home Screen">
              <Step>{HOME_SCREEN_LEAD}</Step>
              <Step>
                <strong>iPhone and iPad (Safari)</strong>
                <ol style={{ margin: "0.4rem 0 0", paddingLeft: "1.2rem" }}>
                  {IPHONE_STEPS.map((st, i) => <li key={i} style={{ marginBottom: "0.3rem" }}>{st.text}</li>)}
                </ol>
              </Step>
              <Step>
                <strong>Android phones and tablets (Chrome)</strong>
                <ol style={{ margin: "0.4rem 0 0", paddingLeft: "1.2rem" }}>
                  {ANDROID_STEPS.map((st, i) => <li key={i} style={{ marginBottom: "0.3rem" }}>{st.text}</li>)}
                </ol>
              </Step>
              <Step>
                <strong>Then sign in from the new icon.</strong> On an iPhone the Home Screen app keeps its own
                sign-in, separate from Safari, so add the icon first and sign in there.
              </Step>
              <Step>
                <strong>Good to know</strong>
                <ul style={{ margin: "0.4rem 0 0", paddingLeft: "1.2rem" }}>
                  {GOOD_TO_KNOW.map((t, i) => <li key={i} style={{ marginBottom: "0.3rem" }}>{t}</li>)}
                </ul>
              </Step>
            </Subsection>

            <Subsection id="sub-register" title="Register — first time users">
              <Step img={IMG("02-register.png")} alt="Register screen">
                If this is your first time, tap <strong>Register</strong> at the top of the sign-in
                screen. You will need the <strong>invite code</strong> provided by your Element
                Communities coordinator — without it you cannot register. Enter the invite code, choose
                a username (something easy for you to remember), set a password, then tap{" "}
                <strong>Register</strong>. You can sign in immediately after.
              </Step>
            </Subsection>

            <Subsection id="sub-password" title="Change Password">
              <Step img={IMG("03-change-password.png")} alt="Change Password screen">
                Tap <strong>Change Password</strong> at the top of the sign-in screen. Enter your
                username, your current password, then your new password. Tap{" "}
                <strong>Change Password</strong> to save. You can sign in straight away using your
                new password.
              </Step>
            </Subsection>
          </Section>

          {/* ── 2. PROFILE ── */}
          <Section id="profile" num={secNum("profile")} title="Your Profile & PIN">
            <Subsection id="sub-profile-update" title="Updating your profile">
              <Step img={IMG("05-profile.png")} alt="Profile screen">
                Tap your name or photo in the top-right corner of any page to open the account menu,
                then tap <strong>Update Profile</strong>. From here you can update your display name,
                email address, and house number.
              </Step>
              <Step>
                <strong>Your picture:</strong> at the top of the profile screen, tap{" "}
                <strong>Add a photo</strong> to use a photo of yourself, or pick one of the drawn
                avatars underneath. A photo saves straight away; tap <strong>Change photo</strong> to
                replace it or <strong>Remove photo</strong> to go back to a drawn avatar. Your picture
                shows next to your name in <strong>Info › Contacts</strong>. If your profile is set to
                Private (<strong>Hide my name</strong>), you can&apos;t add a photo, and turning Private on
                removes any photo you already have.
              </Step>
              <Step>
                Your <strong>House number</strong> is numbers only (e.g. 92). Next to it, choose your{" "}
                <strong>Street</strong> from the list — it helps neighbours find your home, since house
                numbers around the village aren&apos;t in order. If your street isn&apos;t on the list, ask
                an admin to add it.
              </Step>
            </Subsection>

            <Subsection id="sub-profile-pin" title="Changing your PIN">
              <Step>
                From the same account menu (top-right), tap <strong>Change PIN</strong>. Enter your
                current 4-digit PIN, then enter and confirm your new PIN.
              </Step>
              <InfoBox>
                💡 If you forget your PIN, contact your coordinator — they can reset it for you.
                Nobody can look up your existing PIN, only set a new one.
              </InfoBox>
              <InfoBox>
                🔒 If you enter the wrong PIN 5 times in a row, your account is locked for 15
                minutes. Wait and try again, or ask an admin to reset your PIN.
              </InfoBox>
            </Subsection>

            <Subsection id="sub-profile-digest" title="The weekly digest">
              <Step>
                Every Sunday afternoon you'll get a notification called <strong>This week at Element
                Happenings</strong>. Tap it to see everything on in the coming week in one place:
                events in every section, any new groups or clubs, Happenings News, Committee
                updates, and any votes or surveys that are open. Any invites you've been sent show
                at the top.
              </Step>
              <Step>
                When the digest is running, it's switched on for everyone. If you'd rather not get it, open{" "}
                <strong>Update Profile</strong> and turn off <strong>Weekly digest</strong>, then
                tap Save. In a quiet week with nothing on, it isn't sent at all.
              </Step>
            </Subsection>

            <Subsection id="sub-profile-interests" title="Ask me about — your interests">
              <Step>
                Open <strong>Update Profile</strong> and find <strong>Ask me about</strong>. Tap any
                interest you&apos;re happy for neighbours to ask you about — for example Gardening,
                Bridge or Computers and phones — then tap <strong>Save Profile</strong>. Tap it again
                to untick it. Choose as many as you like.
              </Step>
              <Step>
                Your interests show on your card in <strong>Info › Contacts</strong> when someone taps{" "}
                <strong>More</strong>, and anyone searching Contacts for that word will find you.
              </Step>
              <Step>
                Not listed? Type it in the <strong>Suggest another</strong> box and tap{" "}
                <strong>Suggest</strong>. It&apos;s sent to the admins straight away and shows on your
                profile as <em>awaiting approval</em> (in orange). It also appears in orange on the{" "}
                <strong>Info › Interests &amp; Skills</strong> page (under <strong>Search Interests</strong>) straight away, but isn&apos;t shown on Contacts cards
                until it&apos;s approved.
                You&apos;ll get a notice when it&apos;s been added, combined with an existing interest,
                or not added.
              </Step>
              <InfoBox>
                💡 With <strong>Hide my name</strong> on, other residents can&apos;t add you to their
                bookings — you book yourself in (an event&apos;s coordinator can still book you at the
                door).
              </InfoBox>
              <InfoBox>
                💡 If <strong>Hide my name</strong> is on, your interests are locked and not shown to
                anyone. Anything you&apos;ve already chosen is kept and appears again if you turn
                Hide my name off.
              </InfoBox>
            </Subsection>

            <Subsection id="sub-profile-skills" title="I can help with — your skills">
              <Step>
                Skills are different from interests: an interest is something you enjoy talking about; a
                skill is something you&apos;re happy to <em>help</em> a neighbour with. In{" "}
                <strong>Update Profile</strong>, find <strong>I can help with</strong> and tap any skill
                you can offer — for example Computer and phone help, Small handyman jobs or Pet minding.
                Choose as many as you like.
              </Step>
              <Step>
                Each skill you tick gets an optional <strong>note</strong> box — say how you can help, for
                example &quot;Small jobs only, happy to visit&quot;. Then tap <strong>Save Profile</strong>.
              </Step>
              <Step>
                Not listed? Type it in the box under the skills and tap <strong>Suggest</strong>. It goes
                to the admins for approval, the same way as a new interest.
              </Step>
              <InfoBox>
                💡 Skills are neighbours offering a hand. They aren&apos;t checked or endorsed by the
                committee or Ingenia, and there&apos;s no payment involved — arrange things directly with
                each other. Hide my name locks and hides your skills, the same as your interests.
              </InfoBox>
            </Subsection>
          </Section>

          {/* ── 3. MOVIES ── */}
          <Section id="movies" num={secNum("movies")} title="Show Time — Screenings, Booking & Library">
            <Subsection id="sub-movies-home" title="Show Time Home layout">
              <Step img={IMG("06-movies.png")} alt="Show Time Home screen">
                The Show Time Home screen is your central hub for everything related to community
                screenings. It is divided into several panels stacked vertically on the page:
              </Step>
              <Step>
                <strong>Welcome message</strong> — if your coordinator has posted a message, it
                appears as a banner at the top in a warm amber and teal gradient. Tap the{" "}
                <strong>✕</strong> to dismiss it.
              </Step>
              <Step>
                <strong>Next Screening card</strong> — a teal-headed card showing the very next
                upcoming movie event. This is the most important panel on the page and is described
                in detail below.
              </Step>
              <Step>
                <strong>My Bookings card</strong> — an amber-headed card showing your next upcoming
                movie bookings (up to three). Tap <strong>View all ›</strong> to go to the full
                My Bookings page.
              </Step>
              <Step>
                <strong>Rate a Film panel</strong> — if there are suggested movies you have not yet
                rated, a voting panel appears here, one movie at a time. Each movie shows the same
                scores as on the Suggestions page: the <strong>community score</strong> (average of
                residents&apos; votes, with the number of votes underneath, or &quot;Not yet
                rated&quot;), plus the <strong>★ IMDb</strong> and <strong>🍅 Rotten Tomatoes</strong>{" "}
                scores. See "Rating films" below.
              </Step>
            </Subsection>

            <Subsection id="sub-movies-nextcard" title="The Next Screening card">
              <Step>
                The teal header strip shows the event name, how many days away it is, and a prompt to
                tap and book. Inside the card you will see the movie <strong>poster</strong>, title and{" "}
                <strong>date/time</strong> highlighted in teal, <strong>IMDb and Rotten Tomatoes score
                chips</strong> (tap either to read reviews), the <strong>coordinator's name</strong>,
                and a short two-line <strong>plot summary</strong>.
              </Step>
              <Step>
                At the bottom you will see either a <strong>seat count chip</strong> with a "Tap to
                book →" prompt, or a green confirmation if you have already booked.
                <strong> Tap anywhere on the card</strong> to open the full booking panel.
              </Step>
            </Subsection>

            <Subsection id="sub-movies-ratings" title="IMDb & Rotten Tomatoes ratings">
              <Step>
                You will see two rating chips on movie cards — a gold <strong>⭐ IMDb</strong> score
                and a red <strong>🍅 Rotten Tomatoes</strong> score. <strong>Tap the IMDb chip</strong>{" "}
                to open the film's full page on IMDb in a new browser tab — cast list, synopsis, and
                reviews. <strong>Tap the Rotten Tomatoes chip</strong> to search for the film on Rotten
                Tomatoes and read critic and audience reviews. Both links open safely in a new tab.
              </Step>
            </Subsection>

            <Subsection id="sub-movies-booking" title="Booking a seat">
              <Step img={IMG("10-screening-slideout.png")} alt="Booking panel">
                Tap any movie card to open the booking panel, which slides up from the bottom of the
                screen. It shows the full event details — title, poster, date, time, plot, ratings,
                coordinator name, and a real-time capacity bar (e.g. "8/20 seats taken").
              </Step>
              <Step>
                Select how many seats you need, then tap:
              </Step>
              <Step>
                <strong>Book Now</strong> — appears when seats are available. Confirms your booking
                immediately.
              </Step>
              <Step>
                <strong>Join Waitlist</strong> — appears when the screening is full. Joins the waitlist;
                you will be notified automatically if a seat opens up.
              </Step>
              <InfoBox>
                💡 Booking for more than one person? You can name the others when you book.
                Neighbours who have <strong>Hide my name</strong> turned on don&apos;t appear in that
                list and can&apos;t be added by someone else — they book themselves in, or the event&apos;s
                coordinator can book them at the door.
              </InfoBox>
              <InfoBox>
                🚗 On an event that allows car sharing, <strong>Getting there</strong> appears above{" "}
                <strong>Book Now</strong> / <strong>Sign Up</strong>: choose <strong>Own way</strong>,{" "}
                <strong>🚌 Bus</strong> (if there is one), <strong>🧍 In a car</strong> (then pick whose
                car) or <strong>🚗 Driving</strong> (then set your spare seats). It&apos;s saved with your
                booking and covers everyone in it. You can leave it blank and sort it out later.
                If you cancel your booking, your car arrangements go with it: if you were driving,
                your car is withdrawn and everyone in it is told to find another way; if you were
                riding, your seat is freed and the driver is told. The same happens for anyone you
                take off your booking, and when an Event Coordinator cancels a booking. Anyone still
                going another way keeps their car and their seat.
              </InfoBox>
            </Subsection>

            <Subsection id="sub-movies-afterbook" title="After you have booked">
              <Step>
                Once booked, the panel updates to show a green confirmation: <strong>✓ X seats
                confirmed</strong>. Two buttons appear:
              </Step>
              <Step>
                <strong>Modify Seats</strong> — change the number of seats in your booking. Once
                bookings for the event have closed, this can only reduce your seats, not add more —
                you'll see a note explaining this in the panel.
              </Step>
              <Step>
                <strong>Cancel Booking</strong> — cancel your reservation entirely (shown with a red
                border). Your seat is released immediately for other residents. Cancelling is always
                available, even after bookings have closed.
              </Step>
            </Subsection>

            <Subsection id="sub-movies-voting" title="Rating films — the community voting panel">
              <Step>
                The voting panel appears on Show Time Home when there are upcoming films waiting for your
                rating. It shows the film title, how many films are in your queue (e.g. "3 of 5 to
                rate"), and a grid of buttons numbered <strong>1 to 10</strong>, ranging from "Not
                interested" to "Can't wait!".
              </Step>
              <Step>
                Tap the number that matches your interest. Your rating is saved instantly and the next
                film appears. Tap <strong>Skip this one</strong> to pass, or <strong>Skip all</strong>{" "}
                to dismiss the queue. Your ratings contribute to the <strong>community score</strong>{" "}
                shown on movie cards.
              </Step>
            </Subsection>

            <Subsection id="sub-movies-scheduled" title="Scheduled screenings list">
              <Step img={IMG("07-screenings.png")} alt="Scheduled screenings">
                Tap <strong>Scheduled</strong> from the Show Time Home to see all upcoming screenings.
                Each card shows the title, date and time, IMDb and Rotten Tomatoes scores, seats
                available, and your booking status. Tap any card to open the booking panel.
              </Step>
              <Step>
                Tap <strong>Attendees</strong> on a card to expand a quick attendee list without
                leaving the page — confirmed seats first, then (for ECs and Owners only) the
                waitlist.
              </Step>
              <InfoBox>
                💡 <strong>EC only:</strong> waitlist names in this quick list are shown in queue
                order, not A-Z, with each resident's position — <strong>(1st)</strong>,{" "}
                <strong>(2nd)</strong>, and so on — to the left of their name, so you can see at a
                glance who's next in line for a seat.
              </InfoBox>
            </Subsection>

            <Subsection id="sub-movies-addshowing" title="Adding your own showing">
              <Step>
                Want to watch something in the Cinema and let others join you? First book the Cinema
                in the <strong>Ingenia app</strong>. Then go to <strong>Scheduled</strong> and tap{" "}
                <strong>+ Add</strong>. You&apos;ll be asked a few short questions, one at a time.
                The first is <strong>Is this a one-off, or does it repeat?</strong> For a one-off,
                choose <strong>Just this once</strong> (for one that repeats, see Repeating showings
                below). Then:
              </Step>
              <Step>
                <strong>Where is it?</strong> Choose <strong>In the Cinema</strong>, or{" "}
                <strong>Somewhere else in the village</strong> and type where, e.g. Outside 42
                Banksia St. A village showing doesn&apos;t need an Ingenia booking, so the question
                below is skipped. Instead you&apos;re asked <strong>Do people need to book?</strong>:{" "}
                <strong>Yes, with a seat limit</strong> (type how many), <strong>Yes, no limit</strong>,
                or <strong>No — let us know if you&apos;re coming</strong>.
              </Step>
              <Step>
                <strong>1. Have you booked the Cinema in the Ingenia app?</strong> If you choose{" "}
                <strong>No</strong> you can&apos;t carry on. The Cinema can&apos;t be used without an
                Ingenia booking.
              </Step>
              <Step>
                <strong>2. What are you showing?</strong> Choose <strong>A movie</strong> and type the
                title. Films already in Suggestions or our DVD Library show first. If yours isn&apos;t
                there, tap <strong>Search all films</strong> to find it (it&apos;s added to
                Suggestions too). Or choose <strong>Something else</strong> and type what it is, e.g.
                the AFL Grand Final.
              </Step>
              <Step>
                <strong>3. When are you showing it?</strong> Pick the date, start time and expected
                end time. If something else already has the Cinema then, you&apos;ll be told and can
                pick another time.
              </Step>
              <Step>
                <strong>4. How many seats are you keeping for yourself?</strong> Those seats are
                booked in your name. Everyone else can book the rest, up to 4 seats each.
              </Step>
              <Step>
                <strong>5. Who do you want to tell?</strong> <strong>All residents</strong>,{" "}
                <strong>Show Time members only</strong>, or <strong>Nobody</strong>. Show Time&apos;s
                Owners always get a note that you added it.
              </Step>
              <Step>
                Tap <strong>Add showing</strong>. It appears in Scheduled straight away with you as
                the coordinator. To add a picture, notes or another coordinator, or to change or
                cancel it, tap <strong>Edit</strong> on its card.
              </Step>
              <InfoBox>
                💡 If your profile is set to <strong>Private</strong>, you&apos;ll be told first that
                your name will be shown as the person who added the showing. People need to know who
                to ask about it.
              </InfoBox>
            </Subsection>

            <Subsection id="sub-movies-repeating" title="Repeating showings">
              <Step>
                For a regular night, such as a showing every second Sunday, tap <strong>+ Add</strong>{" "}
                in <strong>Scheduled</strong> and choose <strong>It repeats</strong>. You can give it a
                name, e.g. <strong>Friday Night Action Movies</strong>. The name shows on every date,
                with what&apos;s on underneath.
              </Step>
              <Step>
                <strong>Ingenia:</strong> book the Cinema in the Ingenia app for all the dates first.
              </Step>
              <Step>
                <strong>What&apos;s on the first date?</strong> Choose a movie, something else, or{" "}
                <strong>Decide later</strong>. Dates you haven&apos;t decided show as{" "}
                <strong>To be announced</strong>. Residents can still book them.
              </Step>
              <Step>
                <strong>When is the first date?</strong> Then <strong>How often?</strong> (every week,
                every fortnight, or the same day each month), <strong>How many dates to book ahead?</strong>{" "}
                (2 to 12), and <strong>Keep it rolling?</strong> With <strong>Yes, keep it going</strong>,
                a new date is added as each one passes, until you end it. Keep the Ingenia booking up
                to date for the new dates.
              </Step>
              <Step>
                The seats you keep for yourself are kept on every date. If the Cinema is already
                booked on any of the dates, you&apos;ll be told which ones.
              </Step>
              <Step>
                <strong>In Scheduled</strong>, a repeating showing appears once, at its next date, in full.
                Its later dates are under <strong>📅 Upcoming dates</strong> just below it, one row each
                with what&apos;s on. Tap the heading to open the list, then tap a date to see it and book.
              </Step>
              <Step>
                <strong>Choosing what&apos;s on:</strong> on a To be announced date, tap{" "}
                <strong>Choose what&apos;s showing</strong> (or <strong>Edit</strong>) and pick a movie or
                something else. Show Time members, and anyone already booked, are told at that moment.
                Nobody is told when the dates are first created. If a date is still To be announced
                3 days before, its coordinators get a reminder.
              </Step>
              <Step>
                <strong>Muting one repeating showing:</strong> if you&apos;ve joined Show Time but
                don&apos;t want alerts about one particular night, tap <strong>🔔 Alerts on</strong>{" "}
                on any of its dates so it reads <strong>🔕 Alerts muted</strong>. You still hear about
                every other Show Time showing, and about any date you&apos;ve booked.
              </Step>
              <Step>
                <strong>Ending it:</strong> its coordinators, Show Time&apos;s Owners or an admin can tap{" "}
                <strong>Edit</strong> on any date, then <strong>End these repeating showings</strong>.
                No more dates are added. Future dates nobody else has booked are removed; dates
                someone has booked stay.
              </Step>
            </Subsection>

            <Subsection id="sub-movies-library" title="Suggestions library">
              <Step img={IMG("08-library.png")} alt="Suggestions library">
                The Suggestions library is a collection of films proposed by residents for future
                screenings. Browse, search, or filter by genre. Tap any title for full details
                including plot, cast, IMDb rating, and the community voting score. You can rate the
                film from this detail view.
              </Step>
              <Step>
                Films are split into two tabs at the top: <strong>Sunday Night</strong> and{" "}
                <strong>Action Night</strong> (some films appear in both). The page remembers the tab you
                last used. Newly added films
                show a <strong>NEW</strong> badge for their first 14 days. After that, films with fewer
                than 3 votes move to the <strong>Others</strong> section at the bottom &mdash; tap it to open
                the list. A film moves back up as soon as it has 3 votes, so please rate the ones you&apos;d
                like to see. Films that stay on the list for more than 60 days with fewer than 3 votes
                are retired and no longer shown.
              </Step>
              <Step>
                <strong>Rate a Film</strong> shows the newest films first, then films that still need
                votes.
              </Step>
              <Step>
                Films we have in our DVD Library show a <strong>📀 On DVD</strong> tag. When you suggest
                a film we already own, the dialog shows <strong>📀 In our DVD Library</strong> and adding
                it suggests our DVD, so there&apos;s only ever one entry per film.
              </Step>
            </Subsection>

            <Subsection id="sub-movies-dvd" title="DVD library">
              <Step img={IMG("09-dvd.png")} alt="DVD library">
                The DVD Library shows the community's physical disc collection. Browse or search the
                collection. Tap any title to see details and — if you think it would make a great
                screening — tap <strong>Suggest for Screening</strong> to add it to the Suggestions
                list for coordinator review.
              </Step>
            </Subsection>

            <Subsection id="sub-movies-ec" title="Coordinator panel" ecOnly>
              <Step>
                ECs see an additional <strong>Coordinator View</strong> section at the bottom of every
                booking panel — a full attendee list with names, seat counts, and unpaid tallies. ECs
                can modify a resident's seat count, cancel individual bookings, and monitor waitlist
                numbers in real time.
              </Step>
              <Step>
                If a screening has a cost attached, each attendee also gets an{" "}
                <strong>Unpaid / Paid / Partial</strong> badge — tap it to record what's been received,
                same as Groups & Clubs (see <strong>§5 Coordinator & Owner panel</strong>). A{" "}
                <strong>🧾 Submitted</strong> tag shows if the resident has already flagged themselves
                as paid, and the same Expected/Collected/Outstanding reconciliation summary, Close
                Out, and Refunds Due/Issued tracking are all here too.
              </Step>
              <Step>
                Waitlisted residents are listed in queue order (not A-Z), each with their position —{" "}
                <strong>(1st)</strong>, <strong>(2nd)</strong>, and so on — shown to the left of their
                name, so it's clear who's next in line for a seat.
              </Step>
              <InfoBox>
                💡 If Show Time has an assigned <strong>Owner</strong>, they get this same Coordinator
                view on every screening — not just the ones they're personally listed as coordinator
                for.
              </InfoBox>
              <Step>
                Next to the <strong>+ Join</strong> button on the Show Time home page (which any
                resident can tap to get notified whenever a new screening is added), the Owner and
                admins see a <strong>👥 N members</strong> count. Tapping it expands to show every
                resident who's followed Show Time, A–Z — collapse it again the same way. Nobody else
                sees this count or list.
              </Step>
              <Step>
                The Owner and admins also see a <strong>📣 Post notice</strong> button on the Show Time
                home page. Write your message and tap <strong>Post notice</strong> — everyone who has
                tapped <strong>+ Join</strong> on Show Time gets an alert, and the notice appears on the
                Show Time home page for all residents to read. Tap <strong>Edit</strong> under a
                notice to correct it (members are not alerted again for an edit), or{" "}
                <strong>Remove</strong> to take it down. (Social Hive has the same button — see Social
                Hive hub home.)
              </Step>
              <Step>
                The Owner can also fill in missing DVD details. Tap <strong>⚙ Manage</strong> on the Show
                Time page and scroll to <strong>Enrich DVD Library</strong>, then tap{" "}
                <strong>Run enrichment →</strong>. It fetches posters and film details for DVDs that don&apos;t
                have them yet. Keep the page open while it runs. <strong>Load from DB</strong> under{" "}
                <strong>Failure Catalogue</strong> lists any titles it couldn&apos;t match.
              </Step>
              <Step>
                Adding a walk-up booking, using <strong>Modify Seats</strong> on someone's booking,
                or booking for your own party as this event's coordinator is not held to the
                resident-facing per-booking seat limit. You can book up to the number of seats still
                free (never fewer than the normal limit). Ask for more than are free and the extra
                seats go on the waitlist, the same as for everyone else. Residents booking for
                themselves still get the normal per-booking limit.
              </Step>
              <Step>
                The morning after an event you coordinated finishes, you'll get a{" "}
                <strong>📰 Share the highlights</strong> alert. Tap it to open the event, then tap{" "}
                <strong>📰 Write a Happenings News post about this event</strong> in the Coordinator
                panel to share a few photos and highlights with everyone. It's sent once per event,
                and not at all if a recap has already been posted. (An event with no End Time counts
                as finished at the end of its day.)
              </Step>
              <Step>
                Show Time Owners: <strong>Show Time › ⚙ Manage › Pick a Film</strong> ranks suggested
                films for Sunday Night and Action Night to help choose the next screening. It gives
                more weight to regular attenders and less to habitual low scores. Tap a film to see its
                full details, links to IMDb and Rotten Tomatoes, and who voted with which score.
              </Step>
            </Subsection>
          </Section>

          {/* ── 4. SOCIAL ── */}
          <Section id="social" num={secNum("social")} title="Social Hive — Community Activities & Trips">
            <Subsection id="sub-social-home" title="Social Hive hub home">
              <Step img={IMG("11-social.png")} alt="Social hub home">
                The Social Hive hub is your home for community activities — dinners, day trips, outings,
                themed evenings, and more. The layout mirrors the Show Time Home: a <strong>Next Social
                Hive Event</strong> card at the top (terracotta header) with the nearest upcoming event,
                followed by a <strong>My Bookings</strong> card for your social reservations.
              </Step>
              <Step>
                The Next Social Hive Event card shows title, date, time, location, description, coordinator
                name, seat availability, and a cost chip if the event has a per-person price. A bus
                icon and driver name appear if transport is available. <strong>Tap the card</strong> to
                open the full booking panel.
              </Step>
              <Step>
                Notices from the Social Hive Owner or admins appear near the top of this page under a{" "}
                <strong>📣 Notice</strong> heading. The Owner and admins see a{" "}
                <strong>📣 Post notice</strong> button: write the message and tap{" "}
                <strong>Post notice</strong> — every resident gets an alert. Tap{" "}
                <strong>Edit</strong> under a notice to correct it (nobody is alerted again), or{" "}
                <strong>Remove</strong> to take it down.
              </Step>
            </Subsection>

            <Subsection id="sub-social-events" title="Viewing and booking events">
              <Step img={IMG("12-social-events.png")} alt="Social events list">
                Tap <strong>Scheduled</strong> from the Social Hive hub to see all upcoming social events.
                Each card shows the event title, date and time, location, cost, and seat availability.
                Tap any card to open the event detail panel.
              </Step>
              <Step>
                If an event has a menu or extra details, tap <strong>📋 Menu/View Details</strong> on
                the event card (next to Invite a neighbour), or the same link when you open the event.
              </Step>
            </Subsection>

            <Subsection id="sub-social-detail" title="Event detail & booking">
              <Step img={IMG("13-social-slideout.png")} alt="Event detail panel">
                The event detail panel slides up from the bottom and shows the full event description,
                date, time, location (including an offsite address if applicable), coordinator name, bus
                details, cost per person, and the seat capacity bar.
              </Step>
              <Step>
                Select the number of seats you need, then tap <strong>Book Now</strong> (seats
                available) or <strong>Join Waitlist</strong> (event full). After booking, the panel
                shows your confirmation with <strong>Modify Seats</strong> and{" "}
                <strong>Cancel Booking</strong> options — the same as movie screenings.
              </Step>
            </Subsection>

            <Subsection id="sub-social-bus" title="Riding the Community Bus">
              <Step>
                Some offsite events offer a <strong>Community Bus</strong>. If one's running, an{" "}
                <strong>I need a seat on the bus</strong> checkbox appears on the booking panel — tick
                it to reserve a bus seat alongside your event booking. Bus seats are counted
                separately from event seats, so you can book the event without the bus, or book both
                together.
              </Step>
              <Step>
                If you're booking for more than one person, each named attendee has their own{" "}
                <strong>Riding the bus</strong> checkbox — the driver needs a name for every seat on
                the bus, so a bus seat can't be left unnamed.
              </Step>
              <InfoBox>
                💡 The bus has its own seat limit, separate from the event's. Once it's full, the bus
                checkbox disables and shows <strong>Bus is full</strong> — you can still book the event
                itself, you just won't have a bus seat. There's no waitlist for the bus.
              </InfoBox>
              <Step>
                <strong>If you're the bus driver.</strong> When a resident is set as the bus driver, the
                app books them a seat at the event automatically (even if the event is already full),
                so they don't need to book. They don't take a bus seat, and the attendee list shows{" "}
                <strong>🚌 Bus driver</strong> against their name as how they're getting there. The
                driver can't cancel their own seat — the coordinator changes the bus driver first. If the
                driver is changed, the old driver keeps their seat and is asked to choose how they're
                getting there.
              </Step>
              <Step>
                <strong>Driver doesn't pay.</strong> On a paid event, once a resident is picked as the
                bus driver, coordinators can switch on <strong>Driver doesn't pay</strong>. The driver's
                own seat is then free and shows <strong>No charge</strong> in the attendee list. Anyone
                else the driver books for still pays.
              </Step>
            </Subsection>
            <Subsection id="sub-social-funds" title="Hive Funds — where the money goes">
              <Step>
                When it's switched on, Social Hive's home page shows a <strong>💰 Hive Funds</strong> tile:
                the money the Hive holds, what's been collected and spent for upcoming events, any
                refunds still owed back to residents, and the <strong>Balance as it stands</strong>. Tap
                it for the full detail — every event's breakdown and any money spent or received
                between events.
              </Step>
              <Step>
                Each event card also has a <strong>💰 Finances</strong> strip. Tap <strong>▼ Show</strong> to
                see the Hive funds before the event, each outgoing (with a receipt where one was
                added), the money collected from residents, any adjustment and its reason, the event
                result, and the amount carried forward. No resident names are shown against payments.
              </Step>
              <Step>
                <strong>Collected from residents</strong> comes straight from the Paid/Unpaid records, so
                it always matches the attendee list. Money the records don't cover — cash on the door,
                say — is entered separately as an <strong>Adjustment</strong> with a note explaining it.
              </Step>
              <InfoBox>
                💡 Event Coordinators can add outgoings (<strong>+ Add an outgoing</strong>) and the adjustment
                on their own events. Admins and Social Owners can do this on any event, enter money in or
                out between events, and press <strong>Finalise finances</strong> once an event is done —
                that fixes its figures and moves the result into Funds held. Only an admin can reopen a
                finalised event, and the reason is kept on record.
              </InfoBox>
            </Subsection>

            <Subsection id="sub-social-ec" title="Coordinator panel" ecOnly>
              <Step>
                ECs see the full attendee list inside the event detail panel, with each resident's
                name, seat count, and payment status. ECs can modify a resident's seat count, cancel
                individual bookings, or update event details directly from this view.
              </Step>
              <Step>
                <strong>Where is it?</strong> When you add or edit an event, pick one of three
                Location buttons. <strong>On-site</strong> books one of the village's rooms or
                common spaces. <strong>In the village</strong> is for anywhere else around the
                village that doesn't need booking — your street, outside your home, the lawn by
                the lake — just type a short description. <strong>Off-site</strong> is for events
                outside the village and is the only choice that offers the Community Bus and
                car-sharing.
              </Step>
              <Step>
                <strong>Does it need booking?</strong> Under <strong>Booking</strong>, choose{" "}
                <strong>Requires booking</strong> (a seat limit, with a waitlist when full) or{" "}
                <strong>Optional — let us know</strong>. Optional means nobody has to book and
                there&apos;s no seat limit, but residents can tap <strong>I&apos;m coming</strong> so
                you know numbers. They then show as <strong>You&apos;re coming</strong> in the
                attendee list, and paid events still ask them to pay. Anyone who just turns up can be
                added with a walk-up booking.
              </Step>
              <Step>
                Where a booking is waitlist-only, it's listed in queue order with the resident's
                position — <strong>(1st)</strong>, <strong>(2nd)</strong>, and so on — shown to the
                left of their name.
              </Step>
              <Step>
                The same <strong>Waitlist</strong> list, in queue order, also appears when you tap{" "}
                <strong>Attendees</strong> on an event card, and in the attendee PDF export — for
                admins, the event's coordinators, and the hub's Owner.
              </Step>
              <InfoBox>
                💡 If Social Hive has an assigned <strong>Owner</strong>, they get this same Coordinator
                view on every social event — not just the ones they're personally listed as
                coordinator for.
              </InfoBox>
              <Step>
                On a bus-enabled event, a 🚌 marker appears next to every resident's name (and each
                named attendee) who's riding the bus, plus a running <strong>Bus: X / Y seats
                taken</strong> count near the top of the panel — so the bus driver always has a full,
                current passenger list.
              </Step>
              <Step>
                <strong>Putting people on the bus or in a car.</strong> When adding a walk-up booking,
                pick <strong>Own way</strong>, <strong>🚌 Bus</strong>, <strong>🧍 In a car</strong>{" "}
                (then choose whose car) or <strong>🚗 Driving</strong> (then set their spare seats)
                under <strong>Getting there</strong>. For a booking that's already made, tap{" "}
                <strong>🚌🚗 Set transport</strong> under the resident's name, choose, and tap{" "}
                <strong>Save transport</strong>. Once transport is set the button reads{" "}
                <strong>🚌🚗 Edit transport</strong>, and a resident set to Own way shows{" "}
                <strong>🚶 Own way</strong> next to their name. The choice covers everyone in that
                booking, and every seat must be named first. If they were already on the bus or in
                another car they are moved, and residents with the app are told. Bus and car seat
                limits still apply.
              </Step>
              <Step>
                On a paid event, tap the <strong>Unpaid / Paid</strong> switch next to a resident's
                name to record their payment. Rather than just flipping a flag, this opens a small
                form asking for the <strong>amount received</strong> (pre-filled with the full amount
                owed, but editable) and an optional <strong>comment</strong>. If the amount doesn't
                match what's owed, a comment is required — e.g. "paid $30 cash, owes $20 by Friday",
                or "overpaid, rounding, no refund needed".
              </Step>
              <Step>
                If the amount recorded is less than what's owed, the booking shows as{" "}
                <strong style={{ color: "#075985" }}>Partial</strong> — the resident still owes the
                difference, and the seat is treated the same as fully unpaid (it isn't protected from
                the waitlist, and payment reminders still apply). If the amount is more than what's
                owed, the booking is marked <strong style={{ color: "#166534" }}>Confirmed</strong> and
                the extra automatically becomes a refund owed back to the resident — it never shows as
                its own "overpaid" state.
              </Step>
              <Step>
                Tap the <strong>Unpaid / Paid</strong> switch again on an already-paid or partially-paid
                booking to correct it back to unpaid — this is a plain one-tap undo with no form, for
                fixing a mistake.
              </Step>
              <Step>
                Above the attendee list, a <strong>reconciliation summary</strong> tracks{" "}
                <strong>Expected</strong>, <strong>Collected</strong>, and <strong>Outstanding</strong>{" "}
                totals for the whole event, and calls out anything worth a second look — Submitted
                payments awaiting confirmation, or partial payments still short. Tap{" "}
                <strong>Close Out</strong> once you've reviewed everything — it reminds every unpaid
                attendee and stamps a <strong>Last reviewed</strong> date, with an amber flag if
                anything's changed since the last time.
              </Step>
              <Step>
                Tap <strong>⬇ Export Reconciliation PDF</strong> any time, from the moment the event is
                set up until after it's over, for a state-of-play report: the totals at the top, then
                everyone grouped <strong>Paid</strong>, <strong>Unpaid</strong> and{" "}
                <strong>Partial</strong> with what each person is <strong>Due</strong>, has{" "}
                <strong>Paid</strong> and still <strong>Owing</strong>, a total under each group, any{" "}
                <strong>Refunds owed</strong> last, and each payment note (amount, date and who
                recorded it) under the person. Waitlisted residents aren't included, as nothing is
                due from them yet.
              </Step>
              <Step>
                A cancelled booking that had already been paid (in full or partially) automatically
                appears under <strong>⚠️ Refunds Due</strong> for the amount that was actually
                received. Once the money has genuinely been handed back to the resident, tap{" "}
                <strong>Mark Refunded</strong> to acknowledge it — this moves it to{" "}
                <strong>✓ Refunds Issued</strong> below. An overpayment refund (from the amount
                recorded above) appears in the same Refunds Due list, whether or not the booking was
                ever cancelled.
              </Step>
              <Step>
                Adding a walk-up booking, using <strong>Modify Seats</strong> on someone's booking,
                or booking for your own party as this event's coordinator is not held to the
                resident-facing per-booking seat limit. You can book up to the number of seats still
                free (never fewer than the normal limit). Ask for more than are free and the extra
                seats go on the waitlist, the same as for everyone else. Residents booking for
                themselves still get the normal per-booking limit.
              </Step>
              <Step>
                The morning after an event you coordinated finishes, you'll get a{" "}
                <strong>📰 Share the highlights</strong> alert. Tap it to open the event, then tap{" "}
                <strong>📰 Write a Happenings News post about this event</strong> in the Coordinator
                panel to share a few photos and highlights with everyone. It's sent once per event,
                and not at all if a recap has already been posted. (An event with no End Time counts
                as finished at the end of its day.)
              </Step>
            </Subsection>
          </Section>

          {/* ── 5. GROUPS & CLUBS (replaces the old standalone Book Club section —
              Book Club now runs on this same shared engine, see app/(app)/bookclub/page.js
              which just redirects to /clubs/book-club) ── */}
          <Section id="clubs" num={secNum("clubs")} title="Groups & Clubs — including Book Club">
            <Subsection id="sub-clubs-home" title="Groups & Clubs home">
              <Step>
                Tap <strong>Groups & Clubs</strong> from Home to see every club and interest group in
                the community — Book Club, Dinner Club, Cards, and any others that have been set up.
                Two tabs sit at the top: <strong>My Groups & Clubs</strong> (the ones you've joined —
                shown by default) and <strong>All Groups & Clubs</strong> (everything on offer). Tap a
                club's tile to open its page.
              </Step>
            </Subsection>

            <Subsection id="sub-clubs-propose" title="Proposing a new group">
              <Step>
                Want a group that doesn&apos;t exist yet? Tap <strong>+ Propose a group</strong> at the top of
                Groups &amp; Clubs, give it a name and say what it would do, then tap{" "}
                <strong>Send proposal</strong>. An admin checks it first.
              </Step>
              <Step>
                Once approved, every resident gets a notification about it, and it shows under <strong>Proposed groups</strong> at the bottom of the page.
                Neighbours tap <strong>I&apos;d join</strong> if they&apos;re keen (tap{" "}
                <strong>✓ You&apos;d join</strong> again to take your name off). When enough people would join,
                an admin creates the club: you become its Owner and everyone who tapped I&apos;d join is added
                as a member. A proposal stays up for 60 days. You can withdraw your own at any time.
              </Step>
            </Subsection>

            <Subsection id="sub-clubs-page" title="A club's page — welcome, contact & Ask a Question">
              <Step>
                Every club page opens with a welcome message from its organiser, then a{" "}
                <strong>Contact</strong> row. If the club has an assigned Owner or coordinator, their
                name appears here — tap it to <strong>Ask a Question</strong> that goes straight to
                them privately. If no one is assigned yet, there is no Contact row and no Ask option
                for the club — use the grey <strong>?</strong> button to ask the admins instead.
              </Step>
              <Step>
                Below that, upcoming meetings or activities are listed as cards — the next date first,
                with any further dates for a recurring club (like weekly Cards) tucked into an{" "}
                <strong>Upcoming dates</strong> accordion beneath. Tap a card to open the full event
                panel and book your place, exactly like Show Time or Social Hive.
              </Step>
              <Step>
                Tap <strong>Show attendees ▼</strong> on a card to expand a quick attendee list
                without leaving the page — same idea as Show Time's Attendees toggle. For ECs, the
                club's Owner, and admins, this is also where payment is managed on a paid event (see{" "}
                <strong>§5 Coordinator & Owner panel</strong> below).
              </Step>
            </Subsection>

            <Subsection id="sub-clubs-signup" title="Signing up for a meeting or activity">
              <Step>
                Tap a club's event card to open the booking panel, choose your seats, and confirm —
                the same booking flow as Social Hive. After booking, you'll see{" "}
                <strong>Modify Seats</strong> and <strong>Cancel Booking</strong> options.
              </Step>
              <Step>
                Each event card shows a seat bar — how many seats are booked (e.g.{" "}
                <strong>8/20 seats</strong>), how many are left, and how many are waiting — the same
                bar as Social Hive and Special Events.
              </Step>
              <InfoBox>
                💡 Some club events are marked <strong>Open — All Welcome</strong> instead. These don't
                need a booking at all — just come along, no sign-up or seat count required.
              </InfoBox>
              <Step>
                If an event has a menu or extra details, tap <strong>📋 Menu/View Details</strong> on
                the event card (next to Invite a neighbour), or the same link when you open the event.
              </Step>
            </Subsection>

            <Subsection id="sub-clubs-bring" title="Bringing something">
              <Step>
                Some club activities ask attendees to bring something — a dish for Dinner Club, a game
                for Games Night. If it applies to that event, a <strong>Bring Something</strong> picker
                appears on the booking panel showing what's needed. It's marked either{" "}
                <strong>Optional</strong> (choose one if you'd like) or{" "}
                <strong>Required</strong> (you must choose a category before you can confirm your
                booking).
              </Step>
            </Subsection>

            <Subsection id="sub-clubs-bus" title="Riding the Community Bus">
              <Step>
                Offsite club activities can also offer the <strong>Community Bus</strong>, the same way
                Social Hive does. Tick <strong>I need a seat on the bus</strong> on the booking panel to
                reserve one — independent of your event booking — and, for a multi-seat booking, tick
                the box for each named attendee who needs a seat.
              </Step>
              <InfoBox>
                💡 The bus has its own seat limit and no waitlist — once full, the checkbox disables and
                shows <strong>Bus is full</strong>, but your event booking still goes ahead.
              </InfoBox>
              <Step>
                <strong>Setting the bus driver (coordinators and admins).</strong> On the event form,
                under <strong>Bus Driver</strong>, choose <strong>Resident</strong> to pick a resident,
                or <strong>Other</strong> to type a name — for example the Community Manager. The
                driver's name shows next to the 🚌 on the event card. Social Hive and Special Events
                work the same way.
              </Step>
              <Step>
                <strong>If you're the bus driver.</strong> When a resident is set as the bus driver, the
                app books them a seat at the event automatically (even if the event is already full),
                so they don't need to book. They don't take a bus seat, and the attendee list shows{" "}
                <strong>🚌 Bus driver</strong> against their name as how they're getting there. The
                driver can't cancel their own seat — the coordinator changes the bus driver first. If the
                driver is changed, the old driver keeps their seat and is asked to choose how they're
                getting there.
              </Step>
              <Step>
                <strong>Driver doesn't pay.</strong> On a paid event, once a resident is picked as the
                bus driver, coordinators can switch on <strong>Driver doesn't pay</strong>. The driver's
                own seat is then free and shows <strong>No charge</strong> in the attendee list. Anyone
                else the driver books for still pays.
              </Step>
            </Subsection>

            <Subsection id="sub-clubs-bookclub" title="Book Club — current pick, suggestions & voting">
              <Step>
                Book Club works the same way as any other club, with a few extras on its page: the{" "}
                <strong>current book</strong> is shown with its cover, title and author, and if you've
                borrowed the club's copy, a reminder of when it's due back. Tap{" "}
                <strong>Suggestions</strong> to browse books other residents have put forward for a
                future pick — vote for ones you like, or add your own suggestion by searching for a
                title.
              </Step>
            </Subsection>

            <Subsection id="sub-clubs-ec" title="Coordinator & Owner panel" ecOnly>
              <Step>
                ECs and the club's assigned <strong>Owner</strong> see the full Coordinator view on
                every event in that club — attendee names, seat counts, payment status, and who's
                bringing what. They can modify a resident's seat count, cancel bookings, and
                create or edit the club's events and activities — the same options an admin has, just
                restricted to their own club. To change an event, tap <strong>Edit</strong> on the
                right of the event's title — the edit form opens right there,
                in place of that event's card.
              </Step>
              <Step>
                <strong>Where is it?</strong> When you add or edit an event, pick one of three
                Location buttons. <strong>On-site</strong> books one of the village's rooms or
                common spaces. <strong>In the village</strong> is for anywhere else around the
                village that doesn't need booking — your street, outside your home, the lawn by
                the lake — just type a short description. <strong>Off-site</strong> is for events
                outside the village and is the only choice that offers the Community Bus and
                car-sharing.
              </Step>
              <Step>
                <strong>Does it need booking?</strong> Under <strong>Booking</strong>, choose{" "}
                <strong>Requires booking</strong> (a seat limit, with a waitlist when full) or{" "}
                <strong>Optional — let us know</strong>. Optional means nobody has to book and
                there&apos;s no seat limit, but residents can tap <strong>I&apos;m coming</strong> so
                you know numbers. They then show as <strong>You&apos;re coming</strong> in the
                attendee list, and paid events still ask them to pay. Anyone who just turns up can be
                added with a walk-up booking.
              </Step>
              <Step>
                When creating or editing an event, a <strong>Booking</strong> choice at the top decides
                whether any of this applies at all: <strong>Requires booking</strong> is the normal
                flow above, while <strong>Open — All Welcome</strong> turns it off entirely — no seat
                count, no payment, no attendee list to manage, just an event residents can turn up to.
                Use it for a drop-in activity that doesn't need a headcount.
              </Step>
              <Step>
                Turn on <strong>Menu/Additional Info</strong> to give residents a menu, a flyer or any
                extra details — onsite or offsite. Choose <strong>Type it in</strong> to write it
                directly, or <strong>Upload Document</strong> to attach a PDF or image (save a new
                event first, then reopen it to upload). Residents see a{" "}
                <strong>Menu/View Details</strong> link when they open the event. For a new repeating
                event, add it to each date after the series is created.
              </Step>
              <Step>
                On a paid event, each attendee has an <strong>Unpaid / Paid / Partial</strong> badge —
                tap it to record what's been received. A <strong>🧾 Submitted</strong> tag appears
                alongside it if the resident has flagged themselves as paid from their own booking, so
                it's never invisible while you're still confirming it. Tap an already-recorded payment
                to adjust it, or use <strong>Reset to unpaid</strong> (with a confirm step) if it was
                entered in error.
              </Step>
              <Step>
                Above the attendee list, a <strong>reconciliation summary</strong> keeps a running
                total for the whole event — <strong>Expected</strong> (what everyone owes),{" "}
                <strong>Collected</strong> (what's actually been recorded), and{" "}
                <strong>Outstanding</strong> (the gap). It calls out anything that still needs a
                look — payments marked Submitted awaiting your confirmation, and partial payments
                still short of the full amount. Tap <strong>Close Out</strong> once you've checked
                everything for the period — it sends a payment reminder to everyone still unpaid and
                stamps a <strong>Last reviewed</strong> date so you (or the next coordinator) can see
                at a glance whether anything's changed since — an amber note appears if a booking has
                moved since the last close-out.
              </Step>
              <Step>
                Tap <strong>⬇ Export Reconciliation PDF</strong> any time, from the moment the event is
                set up until after it's over, for a state-of-play report: the totals at the top, then
                everyone grouped <strong>Paid</strong>, <strong>Unpaid</strong> and{" "}
                <strong>Partial</strong> with what each person is <strong>Due</strong>, has{" "}
                <strong>Paid</strong> and still <strong>Owing</strong>, a total under each group, any{" "}
                <strong>Refunds owed</strong> last, and each payment note (amount, date and who
                recorded it) under the person. Waitlisted residents aren't included, as nothing is
                due from them yet.
              </Step>
              <Step>
                A cancelled booking that had already been paid automatically appears under{" "}
                <strong>⚠️ Refunds Due</strong> for the amount received. Once the money's genuinely
                been handed back, tap <strong>Mark Refunded</strong> — it moves to{" "}
                <strong>✓ Refunds Issued</strong> below, so there's always a clear record of what's
                still owed versus what's already settled.
              </Step>
              <Step>
                A waitlist-only attendee is listed in queue order with their position —{" "}
                <strong>(1st)</strong>, <strong>(2nd)</strong>, and so on — shown to the left of
                their name. The same <strong>Waitlist</strong> list shows under{" "}
                <strong>Show attendees</strong> on the event card (and in the attendee PDF export)
                for admins, the event's coordinators and the club's Owner.
              </Step>
              <InfoBox>
                💡 An Owner doesn't need to be individually added as coordinator on every event to get
                this access — it applies automatically to everything in their club, or their hub if
                they own Show Time or Social Hive instead.
              </InfoBox>
              <Step>
                Next to the club's own <strong>Join</strong> button (which lets any resident opt in to
                that club's notices), the club's Owner and admins see a <strong>👥 N members</strong>{" "}
                count. Tapping it expands to show every member's name, A–Z — tap again to collapse.
                Nobody else sees this count or list.
              </Step>
              <Step>
                Book Club&apos;s Owner and admins can see every copy still out with residents: tap{" "}
                <strong>⚙ Manage</strong> on the Book Club page — <strong>Outstanding Books</strong> is at
                the top, oldest first, with how long each copy has been out. Tap{" "}
                <strong>Mark Returned</strong> when a copy comes back.
              </Step>
              <Step>
                On a bus-enabled event, a 🚌 marker and running seat count show exactly who's riding —
                the same passenger-list view Social Hive's Coordinator panel has.
              </Step>
              <Step>
                <strong>Putting people on the bus or in a car.</strong> When adding a walk-up booking,
                pick <strong>Own way</strong>, <strong>🚌 Bus</strong>, <strong>🧍 In a car</strong>{" "}
                (then choose whose car) or <strong>🚗 Driving</strong> (then set their spare seats)
                under <strong>Getting there</strong>. For a booking that's already made, tap{" "}
                <strong>🚌🚗 Set transport</strong> under the resident's name, choose, and tap{" "}
                <strong>Save transport</strong>. Once transport is set the button reads{" "}
                <strong>🚌🚗 Edit transport</strong>, and a resident set to Own way shows{" "}
                <strong>🚶 Own way</strong> next to their name. The choice covers everyone in that
                booking, and every seat must be named first. If they were already on the bus or in
                another car they are moved, and residents with the app are told. Bus and car seat
                limits still apply.
              </Step>
              <Step>
                Adding a walk-up booking, using <strong>Modify Seats</strong> on someone's booking,
                or booking for your own party as this event's coordinator is not held to the
                resident-facing per-booking seat limit. You can book up to the number of seats still
                free (never fewer than the normal limit). Ask for more than are free and the extra
                seats go on the waitlist, the same as for everyone else. Residents booking for
                themselves still get the normal per-booking limit.
              </Step>
              <Step>
                The morning after an event you coordinated finishes, you'll get a{" "}
                <strong>📰 Share the highlights</strong> alert. Tap it to open the event, then tap{" "}
                <strong>📰 Write a Happenings News post about this event</strong> in the Coordinator
                panel to share a few photos and highlights with everyone. It's sent once per event,
                and not at all if a recap has already been posted. (An event with no End Time counts
                as finished at the end of its day.)
              </Step>
            </Subsection>
          </Section>

          {/* ── 6. INFO ── */}
          <Section id="info" num={secNum("info")} title="Info — Contacts, Interests & Skills, Documents">
            <Subsection id="sub-info-contacts" title="Finding a contact">
              <Step>
                Tap <strong>Info</strong> from Home to browse community contacts — committee members,
                Element Communities staff, and other useful people, organised into categories. Use the
                category chips to filter, or the <strong>Search</strong> box to find someone by name.
                Tap a contact to see their details and, where available, an{" "}
                <strong>Ask a question</strong> option that routes your question to the right person or
                category.
              </Step>
              <Step>
                A <strong>Sort</strong> option above the search box lets you list the contacts by{" "}
                <strong>House #</strong> (lowest to highest — the default), by <strong>Street</strong>{" "}
                (street A to Z, then house number — shown once streets are set up) or by{" "}
                <strong>Name</strong> (A to Z), whichever is easier to scan for what you're looking for.
                Searching for a street name finds everyone on it.
              </Step>
              <Step>
                Each resident has a small picture next to their name: their photo, the drawn avatar
                they chose, or their initials if they haven&apos;t picked one. Tap a photo to see it
                bigger; tap outside it to close.
              </Step>
              <Step>
                Tap <strong>More</strong> on a card to see the phone number and email. Tap{" "}
                <strong>📞 Call</strong> to ring them, or <strong>💬 Message</strong> to send a text
                (Message only appears for mobile numbers). Tap the email address to write an email.
              </Step>
              <Step>
                Tapping <strong>More</strong> also shows what a resident can help with{" "}
                (<strong>Can help with</strong>) and is happy to talk about (<strong>Ask me about</strong>).
                Type a skill or interest into the Search box — for example &quot;bridge&quot; or
                &quot;handyman&quot; — to find everyone who listed it; their cards open to show why they
                matched. Or use the <strong>Interests &amp; Skills</strong> tab (below).
              </Step>
            </Subsection>

            <Subsection id="sub-info-trades" title="Recommending a tradesperson">
              <Step>
                Tap the <strong>Trades</strong> chip on Info › Contacts. Trades are grouped by type
                (Electrician, Plumber and so on), with the most recommended at the top of each group.
                Under a trade you&apos;ll see <strong>👍 Recommended by</strong> and the neighbours who
                recommend them. Tap <strong>Comments</strong> to read what they said.
              </Step>
              <Step>
                Used someone good? Tap <strong>👍 I recommend them too</strong>, add a short comment if you
                like (for example &quot;Fixed our hot water, fair price&quot;), then tap{" "}
                <strong>Recommend</strong>. Changed your mind? Tap <strong>Remove my recommendation</strong>.
              </Step>
              <Step>
                To add someone who isn&apos;t listed, tap <strong>+ Recommend a trade</strong> and answer
                one question at a time: what kind of trade, their name or business name, their phone
                number (and email if you have it), then your comment. If they&apos;re already on the list
                you&apos;ll be offered <strong>Recommend them instead</strong>. Tap{" "}
                <strong>Add to Trades</strong> and they appear straight away, with you as the person who
                recommended them.
              </Step>
              <Step>
                If you added a trade, you can fix their details later with <strong>Edit</strong> on the trade&apos;s card.
                Your recommendation on a trade you added stays — ask an admin if it needs removing.
              </Step>
              <InfoBox>
                💡 Recommendations come from residents. The committee and Ingenia don&apos;t vouch for any
                trade — check licences and insurance yourself. If your profile is set to{" "}
                <strong>Private</strong> you can see recommendations but can&apos;t add your own.
              </InfoBox>
            </Subsection>

            <Subsection id="sub-info-interests" title="Finding someone by skill or interest">
              <Step>
                Tap <strong>Interests &amp; Skills</strong> at the bottom of the Info screen, then{" "}
                <strong>Search Skills</strong> (neighbours who can help with something) or{" "}
                <strong>Search Interests</strong> (neighbours who share an interest). Each button is a
                skill or interest at least one neighbour has listed, with how many — for example{" "}
                <strong>Gardening (6)</strong>. Skills also show each person&apos;s note. Tap one to see who, with their house number and a phone
                number with <strong>Call</strong> and <strong>Message</strong> buttons. Tap it again to close. Orange buttons are new suggestions the
                admins haven&apos;t approved yet — they work the same way.
              </Step>
              <InfoBox>
                💡 Only neighbours who have added interests to their profile appear here. Anyone with{" "}
                <strong>Hide my name</strong> on is never shown.
              </InfoBox>
            </Subsection>

            <Subsection id="sub-info-documents" title="Community documents">
              <Step>
                Tap <strong>Documents</strong> (from the Info section) to browse shared community
                files — meeting minutes, policies, forms and more — organised into categories (a document can
                appear under more than one). The newest documents are always at the top.
              </Step>
              <Step>
                To find something, type at least two letters into the <strong>Search documents</strong> box at
                the top — it looks at document names, descriptions and categories. Or tap a category pill to see
                just that category. Tap a document to view or download it.
              </Step>
              <Step>
                <strong>Archived:</strong> older documents are moved to the <strong>📁 Archived</strong> folder at
                the bottom of the list, to keep things tidy. You can still open them, and searching finds them
                too. If you don&apos;t see the folder, nothing has been archived.
              </Step>
              <Step>
                <strong>Sending someone a document:</strong> tap <strong>🔗 Copy Link</strong> on the document
                (it changes to <strong>✓ Copied</strong>), then paste the link into a text, email or WhatsApp
                message. When they tap it, Documents opens at that document with an outline around it. If they
                aren&apos;t signed in, they sign in first and are taken straight to it.
              </Step>
              <Step>
                <strong>New Features:</strong> when something new is added to the app, a short guide to it is
                filed in the <strong>📁 New Features</strong> folder at the bottom of the list (or tap the{" "}
                <strong>✨ New Features</strong> pill). You&apos;ll also get a notification — tap it to open that
                guide straight away.
              </Step>
            </Subsection>

            <Subsection id="sub-info-mystuff" title="My Stuff — your pinned people and documents">
              <Step>
                <strong>My Stuff</strong> is a square tile on the Home page (next to Info) that keeps the things you use most in one
                place. It shows four groups: <strong>Repeating events</strong> you&apos;re booked on,{" "}
                <strong>Groups &amp; Clubs</strong> you&apos;ve joined, <strong>People</strong> and{" "}
                <strong>Documents</strong>.
              </Step>
              <Step>
                <strong>People:</strong> in Info › Contacts, tap <strong>📌 Pin</strong> on someone&apos;s card. They
                appear in My Stuff, and tap <strong>More</strong> there to see their details, just as on Contacts.
              </Step>
              <Step>
                <strong>Documents:</strong> tap <strong>📌 Pin</strong> on a document in Info › Documents or
                Committee › Documents. Tap it in My Stuff to open it.
              </Step>
              <Step>
                <strong>Groups &amp; Clubs</strong> and <strong>repeating events</strong> appear on their own —
                there&apos;s nothing to pin. A repeating event shows while you have a seat on at least one future
                date; tap it to open your next booked date.
              </Step>
              <Step>
                To remove a person or document, tap <strong>📌 Pinned</strong> (in My Stuff or where you pinned
                it). Your pins are private: nobody else, admins included, can see them, and nobody is told you
                pinned them.
              </Step>
            </Subsection>
          </Section>

          {/* ── 7. QUESTIONS ── */}
          <Section id="questions" num={secNum("questions")} title="Ask a Question">
            <Subsection id="sub-questions-ask" title="Asking a question">
              <Step>
                You'll find an <strong>Ask a question</strong> link on most hub, club and event pages —
                it goes privately to whoever is the right contact for that area (the Owner or
                coordinator). If an area or event has no Owner or coordinator, there is no Ask option
                there, because there is nobody to answer. Type your question and send it; the other
                side gets notified and can reply.
              </Step>
              <Step>
                To ask anyone at all, tap the small grey <strong>?</strong> button in the bottom-right
                corner of any page (just above the 🔍 search button) and choose who to ask.
              </Step>
              <Step>
                To show them something, tap <strong>📷 Add photos (up to 3)</strong> under your question
                and choose up to three photos. Tap the <strong>×</strong> on a photo to take it off before
                sending. Photos are shrunk automatically so they send quickly, and only you and the people
                answering can see them.
              </Step>
            </Subsection>

            <Subsection id="sub-questions-mine" title="Your questions & answering">
              <Step>
                Tap <strong>Questions</strong> from Home to see every question you've asked or been
                asked. Switch between <strong>Mine</strong> (questions you've sent) and questions routed
                to you. Open a question to read the conversation and reply — you'll be notified as soon
                as the other side answers or adds a follow-up. Replies can include up to three photos
                too — use <strong>📷 Add photos</strong> under the reply box. Tap any photo in the
                conversation to see it full size.
              </Step>
            </Subsection>
          </Section>

          {/* ── BAR (parked, feature not in scope — see lib/features.js) ── */}
          {BAR_ENABLED && (
          <Section id="bar" num={secNum("bar")} title="My Bar — Honour Bar & Tab">
            <Subsection id="sub-bar-menu" title="The bar menu">
              <Step img={IMG("16-bar.png")} alt="Bar home">
                The community bar operates on an honour system — you record what you take and settle
                your tab at the end of each period. The bar screen shows all available products
                organised by category, each with an icon, name, description, and price.
              </Step>
            </Subsection>

            <Subsection id="sub-bar-add" title="Adding to your tab">
              <Step>
                Tap <strong>+ Add to Tab</strong> on any product to record a purchase. You will be
                prompted to enter your <strong>4-digit PIN</strong> to approve the charge — this
                prevents accidental or unauthorised additions. Once confirmed, the product is added
                to your personal tab immediately.
              </Step>
              <InfoBox>
                💡 If you have not yet set a PIN, go to the account menu (top-right → Change PIN)
                and set one before using the bar.
              </InfoBox>
            </Subsection>

            <Subsection id="sub-bar-tab" title="Your current tab">
              <Step>
                Below the product menu, you can see your <strong>current open tab</strong> — a list of
                everything you have added since the last reconciliation, with quantities and a running
                total. Outstanding amounts from previous unreconciled periods are also shown so you
                have a clear picture of what you owe.
              </Step>
            </Subsection>

            <Subsection id="sub-bar-ec" title="Reconciliation" ecOnly>
              <Step>
                ECs can view all member tabs from the Bar administration panel, mark individual amounts
                as paid, and close reconciliation periods for the whole community. Once a period is
                reconciled, tabs reset to zero for the next period.
              </Step>
            </Subsection>
          </Section>
          )}

          {/* ── CALENDAR ── */}
          <Section id="calendar" num={secNum("calendar")} title="Community Calendar & Booking a Space">
            <Step img={IMG("17-calendar.png")} alt="Community calendar">
              The Calendar brings every upcoming community event together in one view — Show Time,
              Social Hive, and every Group & Club (including Book Club) all appear here without
              switching between sections.
            </Step>
            <Step>
              Use the filter buttons at the top to show or hide events by type. Switch between{" "}
              <strong>Month view</strong> and <strong>Week view</strong> using the view toggle. Tap
              any event to open its full detail panel and book your place directly from the calendar.
            </Step>

            <Subsection id="sub-calendar-find" title="Finding an event">
              <Step>
                If you know roughly when something is happening but aren't sure which section of the
                app it's in — Show Time, Social Hive, a Group or Club, or a Special Event — you don't
                need to be on the Calendar at all. A small <strong>🔍</strong> button floats in the
                bottom-right corner of the screen — tap it from wherever you are. (It&apos;s hidden on the
                Info pages, which have their own search.)
              </Step>
              <Step>
                Type any part of the event's name (for example "Melbourne Cup") and matching events
                appear straight away, across every section, with their date. Tap one to open it and
                book your place, exactly as you would from anywhere else in the app.
              </Step>
            </Subsection>

            <Subsection id="sub-calendar-invite" title="Inviting a neighbour">
              <Step>
                Think a neighbour would enjoy an event? On the event's tile, tap{" "}
                <strong>✉️ Invite a neighbour</strong> (next to Copy Link). Type part of their name
                or house number, tap their name, and tap <strong>Send invite</strong>. You can pick
                more than one person.
              </Step>
              <Step>
                They get a notification saying you think they'd enjoy it, with a link straight to
                the event. People already booked, or already invited by someone else, don't appear
                in the list. You can send up to 10 invites per event, and the button disappears
                once the event is no longer taking bookings.
              </Step>
              <Step>
                A name shown in grey with <strong>Not on the app yet</strong> belongs to a neighbour
                who hasn't signed in to Element Happenings yet. You can still invite them: the invite
                waits in their alerts for when they first sign in. It's worth mentioning it to them in
                person too, and helping them sign in if they'd like to.
              </Step>
            </Subsection>

            <Subsection id="sub-calendar-sharedlink" title="Opening an event link someone sent you">
              <Step>
                Tap the link. On an Android phone with Element Happenings installed, it opens
                straight in the app. On an iPhone it opens in Safari: Apple doesn't let links open
                home-screen apps.
              </Step>
              <Step>
                If you aren't signed in there, you'll still see the event. Tap{" "}
                <strong>Sign In</strong>, enter your username and password, and you'll be taken
                straight back to that event, ready to book.
              </Step>
            </Subsection>

            <Subsection id="sub-calendar-space" title="Booking a common space from the Calendar">
              <Step>
                At the top of the Calendar you'll find two buttons: <strong>+ Book by Date</strong> —
                pick the date and time first, then choose a free space — and{" "}
                <strong>📍 Book by Location</strong> — pick a room first and see what's already booked
                there over the next couple of weeks before choosing a free slot. Both end up at the
                same booking form and book the same way; use whichever order suits how you're thinking
                about it.
              </Step>
              <Step>
                Either way, the form checks for a clash against any other Hive booking or event using
                that space before letting you confirm.
              </Step>
              <InfoBox>
                💡 The Hive calendar only knows about Hive bookings. The Ingenia app manages the same
                spaces too, so always check and book there as well — a space showing free here isn't a
                guarantee it's free in the Ingenia app.
              </InfoBox>
              <Step>
                Some spaces are marked <strong>Request Only</strong> — these need the Ingenia Community
                Manager's sign-off before you use them. If you pick one, you'll be asked to tick a box
                confirming you've already spoken to Ingenia, and to note who you spoke to, before the
                booking can be submitted.
              </Step>
            </Subsection>

            <Subsection id="sub-calendar-spacehub" title="The Space Bookings hub">
              <Step>
                Every space booking you make — from the Calendar or from Home — also lives in its own
                dedicated <strong>Space Bookings</strong> hub, the same way Show Time and Social Hive have
                their own Home and Scheduled pages. Reach it via the <strong>Book a Space</strong> pill
                near the top of your Home page, which also shows your soonest upcoming shared space
                booking (<em>"Next: [event] — [date]"</em>) once you have one.
              </Step>
              <Step>
                The hub's own Home page has a <strong>Book a Space</strong> button (this is the
                Book by Location flow), a <strong>Next Scheduled Space</strong> preview of the soonest
                space booking open to any resident, with an <strong>Edit</strong> button for the organiser, and
                your <strong>My Space Bookings</strong> panel underneath — see "My Space Bookings —
                editing and cancelling" below for what that shows and how to manage a booking.
              </Step>
              <Step>
                Tap <strong>Scheduled</strong> to see every upcoming space booking you could join —
                bookings other residents have opened up via "Allow others to join" (see below), shown the full event-card format every other hub uses — date/time, location, coordinator, a bus row if relevant, and a capacity bar, plus a <strong>▼ Attendees</strong> toggle to see who's booked in. If you're the organiser, an <strong>Edit</strong> button sits next to the status pill. A
                booking still just for one person doesn't appear here (there's nothing to book into),
                the same way it wouldn't be visible on any other hub's Scheduled list until it's a
                real, joinable event.
              </Step>
            </Subsection>

            <Subsection id="sub-calendar-spacepromote" title="Allow others to join">
              <Step>
                Booked a space for something other residents might want to come along to? Open the
                booking from <strong>My Space Bookings</strong> and tap{" "}
                <strong>Allow others to join</strong>. This turns your personal booking into a shared
                event other residents can see and book into — give it a title, a total number of
                seats, and how many seats one person can book at once.
              </Step>
              <Step>
                Once shared, it behaves just like any other Hive event: it appears on the Calendar and
                in <strong>Scheduled</strong> for everyone, and residents book a seat the same way they
                would for a Show Time screening or Social Hive event.
              </Step>
            </Subsection>
          </Section>

          {/* ── 8. MY BOOKINGS ── */}
          <Section id="bookings" num={secNum("bookings")} title="My Bookings">
            <Step img={IMG("18-bookings.png")} alt="My Bookings screen">
              My Bookings shows all your current reservations across every section of the app —
              Show Time, Social Hive, and Book Club — in one place. Use the filter tabs at the top
              to narrow the list. Tap any card to open the event detail panel and manage your seat.
            </Step>

            <Subsection id="sub-bookings-status" title="Understanding booking status">
              <Step>
                <strong style={{ color: "#92400e" }}>Booked</strong> — your seat is reserved and held,
                but payment has not yet been recorded by the coordinator.
              </Step>
              <Step>
                <strong style={{ color: "#075985" }}>Partial</strong> — the coordinator has recorded
                some payment against your booking, but not the full amount yet. You'll get a
                notification saying how much is still owing. Your seat isn't any more secure than
                Booked until the balance is paid in full.
              </Step>
              <Step>
                <strong style={{ color: "#166534" }}>Confirmed</strong> — your seat is secured and
                paid. No further action needed unless you want to modify or cancel. If you happened to
                pay more than was owed, the extra shows up as a refund due back to you rather than
                changing this status.
              </Step>
              <Step>
                <strong style={{ color: "#64748b" }}>Waitlisted</strong> — the event was full when
                you registered. You will be notified automatically if a confirmed seat opens up.
                Wherever your booking appears — Show Time, Social, Special Events, Groups &amp; Clubs,
                Book a Space and My Bookings — it shows your place in the queue, e.g.{" "}
                <strong>#2 on waitlist</strong>. Seats are offered strictly in that order, first come,
                first served. If only some of your seats fitted, the confirmed seats and the waitlisted
                ones are shown together, e.g. <strong>2 seats booked · +1 #1 on waitlist</strong>.
              </Step>
            </Subsection>

            <Subsection id="sub-bookings-space" title="My Space Bookings — editing and cancelling">
              <Step>
                Every space you've booked appears in <strong>My Space Bookings</strong>, grouped by
                location with the soonest booking at each location listed first — this includes both
                bookings made just for yourself and any shared space events you're booked into,
                whether you started them yourself (see "Allow others to join") or joined one someone
                else opened up.
              </Step>
              <Step>
                Tap a private (not-yet-shared) booking to open its edit sheet. From there you can{" "}
                <strong>Allow others to join</strong> to turn it into a shared event,{" "}
                <strong>Save changes</strong> after adjusting its date, time, or location — this still
                runs the same clash-check and, if you switch to a Request Only space, still asks for
                Ingenia's sign-off — or tap <strong>Cancel this booking</strong> at the bottom to
                release it entirely.
              </Step>
              <Step>
                Tap a shared space event and it opens the same way any other Hive event does, with
                booking and seat details rather than the edit form above. If you're the organiser, an <strong>Edit</strong> button next to the status pill lets you change the title, total seats, or naming requirement — the date, time, and location stay fixed once a booking is shared.
              </Step>
              <InfoBox>
                💡 Editing a space booking checks the new date/time/location for clashes before
                saving — if it isn't free, you'll be asked to pick a different slot rather than
                losing your existing booking.
              </InfoBox>
            </Subsection>

            <Subsection id="sub-bookings-reminders" title="Reminders for events you're booked on">
              <Step>
                You get a reminder early in the morning the day before an event you have a seat at, and
                another on the morning of the event. You get them even if someone else booked your seat
                and put your name on it.
              </Step>
              <Step>
                The first time you open Element Happenings on the day, a box headed <strong>It's
                today!</strong> shows the event, time and place. Tap <strong>I'll be there</strong> to
                close it. This also marks the reminder as read under the bell.
              </Step>
              <Step>
                If your plans have changed, tap <strong>I can't make it</strong>. This takes you to your
                booking, where you tap <strong>Cancel Booking</strong> so someone else can have your
                seat. If someone else booked your seat, it tells you who to let know.
              </Step>
            </Subsection>

            <Subsection id="sub-bookings-notices" title="Notices about an event you're booked on">
              <Step>
                An event's coordinator can send a notice to everyone booked on it — for example a
                change of meeting point or a reminder of what to bring. You'll get it as an alert,
                and it also stays on the event's card under <strong>📣 Notice to attendees</strong>,
                so you can find it again later.
              </Step>
              <Step>
                Notices go to everyone booked, including people on the waitlist, and to anyone named
                in someone else's booking. Only the people booked on the event (and its coordinators)
                can see them.
              </Step>
            </Subsection>

            <Subsection id="sub-bookings-notices-ec" title="Sending a notice to your attendees" ecOnly>
              <Step>
                On the card for an event you coordinate, tap <strong>📣 Notice to attendees</strong>,
                write your message and tap <strong>Send notice</strong>. Everyone booked on the event
                — confirmed and waitlisted — gets an alert straight away. The event's area Owner and
                admins can do this too.
              </Step>
              <Step>
                The confirmation tells you how many people it went to. If anyone is booked without
                the app (a contact booked for them), it says so — tell those people another way.
              </Step>
              <Step>
                Each notice has <strong>Edit</strong> and <strong>Remove</strong>. Editing fixes the
                wording without sending another alert. <strong>Remove</strong> takes the notice off
                the event; alerts already sent stay on people's phones.
              </Step>
              <InfoBox>
                💡 &quot;Open, all welcome&quot; Groups &amp; Clubs events have no bookings, so they
                don&apos;t offer notices — use the club&apos;s own <strong>📣 Post notice</strong>
                instead.
              </InfoBox>
            </Subsection>
          </Section>

          {/* ── 9. VOTING ── */}
          <Section id="voting" num={secNum("voting")} title="Voting">
            <Step>
              Voting is used for occasional community decisions — like a committee election — and
              only appears on Home while an admin has it switched on. If you don't see a Voting
              tile, there's nothing currently active.
            </Step>

            <Subsection id="sub-voting-cast" title="Casting your vote">
              <Step>
                The Voting tile on Home shows the vote that is open now. When no vote is open, it
                shows the most recent vote instead, marked <strong>closed</strong> or
                <strong> results published</strong>, so you can still tap through to see it.
              </Step>
              <Step>
                Open the Voting tile and tap the vote you want to take part in. Depending on how it
                was set up, you'll either pick exactly one option or up to a stated number of
                options. Once you tap <strong>Cast my vote</strong>, that's final — you can't change
                it afterwards, and the app won't let you vote twice.
              </Step>
              <Step>
                Some options have a small picture next to them. Tap the picture to see it full
                size, then use the arrows to look through the other options' pictures. Tapping a
                picture doesn't choose that option — tick the circle or box to choose.
              </Step>
              <Step>
                Some votes are set up as <strong>one vote per household</strong> rather than one per
                resident. If someone else at your address has already voted, you won't be able to
                vote again — and if your unit's house number isn't registered against your account,
                contact the office to get it added before a household vote opens.
              </Step>
              <InfoBox>
                🔒 Your vote itself is always anonymous — the app can confirm that you voted, but
                never records which option you chose against your name. Nobody, including admins,
                can see how an individual voted.
              </InfoBox>
            </Subsection>

            <Subsection id="sub-voting-results" title="Results and turnout">
              <Step>
                Once a vote closes, results appear on the same screen — but only once an admin has
                reviewed and published them. Whether you can see the final count, and whether you
                can see how many people voted at all, depends on choices made when that particular
                vote was set up; some votes keep one or both of those private.
              </Step>
              <Step>
                Results are listed with the most votes at the top.
              </Step>
              <Step>
                If some residents voted on paper or by proxy, each option shows how many votes came
                from the app and how many from paper or proxy, with the total alongside.
              </Step>
            </Subsection>

            <Subsection id="sub-voting-ec" title="Running a vote (Owner/admin/coordinator)" ecOnly>
              <Step>
                An admin, or this hub's Owner, can start a new vote from the Voting page — set a
                title, the closing date/time, the choices, who's eligible (every resident, or one per
                household), how many choices someone can pick, whether a candidate can vote for
                themselves, and who gets to see the outcome and turnout. The closing date/time is
                required.
              </Step>
              <Step>
                Each choice can have a picture — tap <strong>+ Add image</strong> under the choice.
                Use <strong>Change image</strong> or <strong>Remove image</strong> to swap or drop it.
                Pictures, like the choices themselves, can only be changed while the vote is a
                Draft.
              </Step>
              <Step>
                Add one or more <strong>Coordinators</strong> — at least one is required. Every
                coordinator can edit, open, close and publish that vote, sees its results, and
                receives questions residents ask about it. Tap the × on a name to remove them.
              </Step>
              <Step>
                A new vote starts as a <strong>Draft</strong> — nothing is visible to residents until
                you tap <strong>Open this vote</strong> (you can adjust the closing date/time there
                first). It closes automatically once that date/time passes; nobody needs to do
                anything for that part.
              </Step>
              <Step>
                Tapping <strong>Open this vote</strong> sends every active resident a notification
                (and a phone alert, if they've enabled those) letting them know voting is open and
                when it closes — there's no separate "announce this" step. Nothing is sent while
                the vote is still a Draft.
              </Step>
              <Step>
                Once closed, review the vote before publishing — for a per-household vote, the app
                flags any household that recorded more than one vote so you can check it before
                results go out. Tap <strong>Publish results</strong> once you're satisfied. If results are
                shown to residents, every active resident gets a notification (and a phone alert, if
                they've enabled those) that the results are in.
              </Step>
              <Step>
                <strong>Paper and proxy votes.</strong> If anyone voted on paper or gave someone their
                proxy, add those votes after the vote closes and before you publish. Tap{" "}
                <strong>Add paper &amp; proxy votes</strong>, then add each resident whose vote it
                is (not the person holding the proxy) — anyone who already voted in the app is
                greyed out and can't be added. Under each name, tick their choices exactly as on
                their form, the same way residents vote in the app. Add a note if useful, e.g.
                where the forms are kept. Only the totals per option are saved, never who chose
                what. Tap <strong>Add or change paper &amp; proxy votes</strong> to add more later;
                to fix one already saved, tap <strong>Start again</strong> and re-enter them all.
                Once results are published they can't be changed. The paper forms
                stay the official record.
              </Step>
              <InfoBox>
                💡 The Voting tile itself can be switched on or off from{" "}
                <strong>Manage Voting</strong> (reached from the Voting page) — admins only. Turn it
                off between voting periods so it doesn't sit unused on Home.
              </InfoBox>
            </Subsection>
          </Section>
          <Section id="surveys" num={secNum("surveys")} title="Surveys">
            <Step>
              Surveys ask for your views on something. They only appear on Home while an admin has
              Surveys switched on. If you don't see a Surveys tile, there's nothing to answer.
            </Step>

            <Subsection id="sub-surveys-answer" title="Answering a survey">
              <Step>
                Open the Surveys tile and tap the survey. Answer the questions, then tap{" "}
                <strong>Submit</strong>. If you need to stop part way, tap{" "}
                <strong>Save for later</strong> and come back any time before it closes.
              </Step>
              <Step>
                Some surveys are <strong>one response per household</strong>. If someone else at
                your address has already answered, you won't be asked again.
              </Step>
            </Subsection>

            <Subsection id="sub-surveys-groups" title="Surveys for your group">
              <Step>
                A survey can be just for the members of one or more groups, such as Book Club or
                Show Time. The survey card shows who it's for, for example{" "}
                <strong>For: Book Club</strong>. You'll get a notification when it opens, and only
                members can answer it.
              </Step>
              <Step>
                If you join the group while the survey is open, you can still take part. On a{" "}
                <strong>one response per household</strong> survey, your household can answer if
                anyone at your address is a member.
              </Step>
              <InfoBox>
                💡 You won't normally see surveys for groups you haven't joined. The person running
                it can choose to let everyone see it, but only members can answer.
              </InfoBox>
            </Subsection>

            <Subsection id="sub-surveys-ec" title="Running a survey (Owner/admin only)" ecOnly>
              <Step>
                Admins, the Surveys Owner, and the Owner of Show Time or a Group &amp; Club can tap{" "}
                <strong>+ New Survey</strong>. Under <strong>Who is this for?</strong>, admins and
                the Surveys Owner choose <strong>Whole community</strong> or{" "}
                <strong>Members of selected groups</strong>. A group Owner can only pick the groups
                they own.
              </Step>
              <Step>
                Tick <strong>Let everyone see this survey</strong> if non-members should be able to
                see it and its results. Leave it off to keep it to members only.
              </Step>
              <Step>
                A new survey starts as a <strong>Draft</strong>. Use{" "}
                <strong>Edit who this is for</strong> to change the groups while it's still a
                Draft. Tapping <strong>Open this survey</strong> notifies only the people it's for
                (everyone, for a whole community survey).
              </Step>
            </Subsection>
          </Section>
          <Section id="special" num={secNum("special")} title="Special Events">
            <Step>
              Special Events is used for one-off occasions outside the usual hubs — like a fete or
              a fundraiser — and only appears on Home while an admin has it switched on. If you
              don't see a Special Events tile, there's nothing currently active.
            </Step>

            <Subsection id="sub-special-home" title="Special Events hub home">
              <Step>
                Works the same way as Social Hive's Home page: the next upcoming Special Event shows at
                the top with its date, time, location and coordinator, along with a seats-remaining
                bar. Tap it to see the full event and book your spot. Your own upcoming bookings
                across every Special Event appear below that.
              </Step>
            </Subsection>

            <Subsection id="sub-special-events" title="Viewing and booking events">
              <Step>
                Tap <strong>Scheduled</strong> from the hub home to see every upcoming Special
                Event. Booking works exactly like Social Hive — pick your seats, add anyone else coming
                with you if the event allows it, and confirm. If an event is full, you'll be offered
                a spot on the waitlist instead.
              </Step>
              <Step>
                If an event has a menu or extra details, tap <strong>📋 Menu/View Details</strong> on
                the event card (next to Invite a neighbour), or the same link when you open the event.
              </Step>
            </Subsection>

            <Subsection id="sub-special-ec" title="Coordinator panel" ecOnly>
              <Step>
                An admin, or the Event Coordinator(s) assigned to a Special Event, can create and
                edit that event and see who's booked, including the waitlist in queue order on the
                event card's Attendees list — the same panel Social Hive uses. There's no
                separate Owner role for this hub: only admins and that event's own coordinators can
                manage it.
              </Step>
              <Step>
                <strong>Where is it?</strong> When you add or edit an event, pick one of three
                Location buttons. <strong>On-site</strong> books one of the village's rooms or
                common spaces. <strong>In the village</strong> is for anywhere else around the
                village that doesn't need booking — your street, outside your home, the lawn by
                the lake — just type a short description. <strong>Off-site</strong> is for events
                outside the village and is the only choice that offers the Community Bus and
                car-sharing.
              </Step>
              <Step>
                <strong>Does it need booking?</strong> Under <strong>Booking</strong>, choose{" "}
                <strong>Requires booking</strong> (a seat limit, with a waitlist when full) or{" "}
                <strong>Optional — let us know</strong>. Optional means nobody has to book and
                there&apos;s no seat limit, but residents can tap <strong>I&apos;m coming</strong> so
                you know numbers. They then show as <strong>You&apos;re coming</strong> in the
                attendee list, and paid events still ask them to pay. Anyone who just turns up can be
                added with a walk-up booking.
              </Step>
              <Step>
                A Special Event can be set up to allow <strong>unassigned seats</strong> — a plain
                headcount an admin or coordinator adds for people who turned up without booking
                (walk-ins), rather than a named booking. Turn this on and set the number in the
                event's edit form; it counts against the event's Total Seats the same as any named
                booking does, but doesn't appear anywhere in the attendee list since it isn't tied
                to a resident or contact.
              </Step>
              <Step>
                Adding a walk-up booking, using <strong>Modify Seats</strong> on someone's booking,
                or booking for your own party as this event's coordinator is not held to the
                resident-facing per-booking seat limit. You can book up to the number of seats still
                free (never fewer than the normal limit). Ask for more than are free and the extra
                seats go on the waitlist, the same as for everyone else. Residents booking for
                themselves still get the normal per-booking limit.
              </Step>
              <Step>
                The morning after an event you coordinated finishes, you'll get a{" "}
                <strong>📰 Share the highlights</strong> alert. Tap it to open the event, then tap{" "}
                <strong>📰 Write a Happenings News post about this event</strong> in the Coordinator
                panel to share a few photos and highlights with everyone. It's sent once per event,
                and not at all if a recap has already been posted. (An event with no End Time counts
                as finished at the end of its day.)
              </Step>
            </Subsection>
          </Section>


          {/* ── HAPPENINGS NEWS ── */}
          <Section id="news" num={secNum("news")} title="Happenings News">
            <Step>
              Happenings News is where event coordinators share photos and highlights after an event.
              It only appears on Home while an admin has it switched on.
            </Step>
            <Subsection id="sub-news-hearts" title="Reading recaps and leaving a heart">
              <Step>
                Tap the <strong>Happenings News</strong> tile on Home to see every recap, newest first.
                Tap a recap to read it in full and see its photos.
              </Step>
              <Step>
                If you enjoyed a recap, tap the <strong>heart</strong>. It fills in to show you&apos;ve
                hearted it, and the number next to it goes up. Tap it again to take your heart back.
                You can heart a recap from the Happenings News tile on Home, from the list, or from inside the recap.
              </Step>
              <Step>
                Everyone can see how many hearts a recap has. Only the person who wrote it, admins,
                and the event&apos;s Owner or coordinator can tap <strong>See who hearted</strong> to
                see the names. Nobody gets a notification when you heart something.
              </Step>
            </Subsection>
            <Subsection id="sub-news-post" title="Posting a recap (coordinators)">
              <Step>
                Once your event has ended, open it and tap <strong>📰 Write a Happenings News post about this event</strong>.
                Write a few lines about how it went, then tap <strong>Continue — add photos →</strong>.
              </Step>
              <Step>
                Tap the <strong>+</strong> square to choose photos (up to 10, several at once is fine). While they upload,
                a coloured box at the top shows <strong>Uploading photo 2 of 5…</strong> with a progress bar, and each photo
                still to come shows a spinning square. Large photos can take a little while — keep the screen open until the
                box disappears. The screen can&apos;t be closed while photos are uploading.
              </Step>
              <Step>
                Tap <strong>★</strong> on the photo you want as the headline picture, then tap <strong>Done</strong>.
              </Step>
              <Step>
                To change a recap later, open it and use <strong>Edit text</strong>, <strong>Manage photos</strong> or
                <strong> Delete post</strong>. Removing a photo (the <strong>✕</strong> on it) or deleting the post shows the
                same coloured &quot;please wait&quot; box until it&apos;s done.
              </Step>
            </Subsection>
          </Section>

          <Section id="swap" num={secNum("swap")} title="Swap & Sell">
            <Step>
              Swap &amp; Sell is where residents sell things, give them away, or ask if anyone has something
              they need. It only appears while an admin has it switched on.
            </Step>
            <Subsection id="sub-swap-browse" title="Browsing and joining">
              <Step>
                Tap <strong>Swap &amp; Sell</strong> in the menu at the bottom of the screen. You&apos;ll see everything listed, newest first.
                Use <strong>All</strong>, <strong>For sale</strong>, <strong>Free</strong> or <strong>Wanted</strong> to narrow it down,
                <strong> Category</strong> to pick a type of item, or the search box to look for a word.
              </Step>
              <Step>
                Swap &amp; Sell is quiet: nobody is told when something new is listed. If you&apos;d like to hear about
                new listings, tap <strong>+ Join</strong>. Tap <strong>✓ Joined</strong> to stop.
              </Step>
              <Step>Tap any listing to see its photos, description and who listed it.</Step>
            </Subsection>
            <Subsection id="sub-swap-link" title="Sharing a listing in a chat group">
              <Step>
                Open the listing and tap <strong>🔗 Copy Link</strong>. It changes to <strong>✓ Copied</strong>. Then go to your
                chat group, press and hold in the message box, and choose Paste. Your own listings also have
                <strong> Copy Link</strong> in <strong>My Listings</strong>.
              </Step>
              <Step>
                Anyone who taps the link goes straight to that listing. They need to be a resident with an Element Happenings login,
                and may be asked to sign in first. In the chat, the link shows the item&apos;s title, price and photo, but not who listed it.
                Everyone in the chat can see that, so keep addresses out of your title.
              </Step>
              <Step>
                Once the listing is sold, given away or comes down, the link says it&apos;s no longer available.
              </Step>
            </Subsection>
            <Subsection id="sub-swap-list" title="Listing something">
              <Step>
                Tap <strong>+ List something</strong>. Choose <strong>For sale</strong>, <strong>Free</strong> or <strong>Wanted</strong>,
                give it a title, and choose a category. For sale needs a price in whole dollars, or tap <strong>Offers</strong>.
                Condition and description are optional.
              </Step>
              <Step>
                Some things aren&apos;t allowed: food or drink, alcohol, medicines, animals and weapons.
                Tick <strong>This item is allowed</strong>, then tap <strong>Post — then add photos</strong>.
              </Step>
              <Step>
                Add up to 4 photos. Tap <strong>★</strong> on a photo to make it the main one people see first.
                Tap <strong>Done</strong> when you&apos;re finished. Photos are optional.
              </Step>
              <Step>
                You can have a limited number of listings showing at once (set by the admins). Mark one as
                <strong> Sold</strong> or <strong>Given away</strong> to make room for another. Your house number is never shown on a listing.
              </Step>
            </Subsection>
            <Subsection id="sub-swap-messages" title="Messaging about a listing">
              <Step>
                Open a listing and tap <strong>Message seller</strong> (or <strong>I have one</strong> on a Wanted post),
                write your message and tap <strong>Send</strong>. Only you and the person who listed it can see the conversation.
                If several people ask, each has their own private conversation.
              </Step>
              <Step>
                When someone replies you get a notification. All your conversations are under <strong>Messages</strong> at the
                bottom of the screen; unread ones are marked. Arrange collection between yourselves in the conversation.
              </Step>
              <Step>A conversation closes 14 days after its listing is marked Sold, Given away or Found, or comes down.</Step>
            </Subsection>
            <Subsection id="sub-swap-mine" title="My Listings — editing, Reserved, Sold and keeping it listed">
              <Step>
                Open your own listing, or tap <strong>My Listings</strong> at the bottom of the screen. Each listing has three buttons:
                <strong> Available</strong>, <strong>Reserved</strong> and <strong>Sold</strong> (<strong>Given away</strong> on a free item,
                <strong> Found</strong> on a Wanted post). You don&apos;t need a conversation to change it — if you sold it to a neighbour
                over the fence, just tap Sold. Once it&apos;s marked, it comes off Swap &amp; Sell.
              </Step>
              <Step>
                When you mark it Sold, Given away or Found, anyone who messaged you about it is told it&apos;s no longer available. Reserved tells nobody;
                the listing stays up with a Reserved label.
              </Step>
              <Step>
                Listings come down after 30 days — My Listings shows the date. A few days before, you get a notification asking
                whether it&apos;s still available. Tap it and answer at the top of My Listings: <strong>Yes, keep it listed</strong> for
                another 30 days, or <strong>No</strong> to mark it Sold, Given away or Found. A listing that came down without an answer
                asks the same question, so you can close it off or list it again.
              </Step>
              <Step>
                To change the title, price, description or photos, tap <strong>Edit listing</strong> — it&apos;s on each listing
                in My Listings, and on your own listing when you open it in Swap &amp; Sell.
              </Step>
            </Subsection>
            <Subsection id="sub-swap-safety" title="Your name, reporting, and payment">
              <Step>
                Buyers and sellers need to know who they&apos;re dealing with, so Swap &amp; Sell always shows your display name —
                even if you&apos;ve set yourself to Private. If you&apos;re Private, you&apos;ll be reminded once before your first listing or message.
              </Step>
              <Step>
                If a listing or a conversation isn&apos;t right, tap <strong>Report this listing</strong> or
                <strong> Report this conversation</strong>. Admins can only read a conversation once it has been reported.
              </Step>
              <Step>Element Happenings doesn&apos;t handle payments. Pay and collect between yourselves.</Step>
            </Subsection>
          </Section>

          <Section id="transport" num={secNum("transport")} title="Transport Needs">
            <Step>
              Transport Needs is for when you need a lift — to the airport, a doctor, the train station or anywhere
              else — and neighbours are happy to help. It only appears while an admin has it switched on. Open it
              from the <strong>Transport Needs</strong> tile on Home.
            </Step>
            <Step>
              This is a private arrangement between neighbours. It is not organised by Ingenia or the committee.
            </Step>
            <Subsection id="sub-transport-ask" title="Asking for a lift">
              <Step>
                Tap <strong>+ Ask for a lift</strong> and answer one question at a time: who is travelling (you, other
                residents, or guests), any bags, anything the driver should know (a walker, a wheelchair, help getting in
                and out), where you&apos;re going, the date and pick-up time, and whether it&apos;s one way or return.
              </Step>
              <Step>
                For where you&apos;re going, write a few words everyone can see (for example &quot;Medical appointment,
                Maitland&quot;). The exact address is optional and only the driver you accept sees it.
              </Step>
              <Step>
                For a return trip, say roughly how long you&apos;ll be, or choose <strong>I&apos;ll call when I&apos;m done</strong>.
                You can also tick <strong>I&apos;m happy to contribute to fuel</strong>.
              </Step>
              <Step>
                Your request goes to neighbours who have joined as helpers. If you tick{" "}
                <strong>If nobody has offered 24 hours before the trip, send it to everyone</strong>, it goes to every
                resident at that point if there are still no offers. If nobody has offered after a day — or straight away
                when the trip is less than two days off — you can also tap <strong>Send to everyone</strong> yourself.
              </Step>
              <Step>
                You can ask on behalf of someone who isn&apos;t on the app — untick <strong>Me</strong> and add them.
                You&apos;ll be the contact for the driver.
              </Step>
            </Subsection>
            <Subsection id="sub-transport-accept" title="Offers, choosing a driver, and contact">
              <Step>
                You get a notification each time someone offers. Open your request (from the notification, or{" "}
                <strong>My Trips</strong> in the menu at the bottom) to see the offers.
              </Step>
              <Step>
                Tap <strong>Accept</strong> on the offer you want. For a return trip you can choose one driver for the
                trip there and another for the trip back, or <strong>Accept for both</strong>.
              </Step>
              <Step>
                Once you&apos;ve accepted, you and your driver can see each other&apos;s phone number and email, with{" "}
                <strong>Call</strong>, <strong>Message</strong> and <strong>Email</strong> buttons, so you can sort out the
                details. Anyone else who offered is told it&apos;s been sorted, with thanks.
              </Step>
            </Subsection>
            <Subsection id="sub-transport-offer" title="Offering to drive">
              <Step>
                To hear when someone needs a lift, tap <strong>+ Happy to drive sometimes</strong> on the Transport Needs
                page. You only ever drive when you say you can. Going away? Tap <strong>Going away? Pause alerts</strong>{" "}
                and choose a date.
              </Step>
              <Step>
                Tap a request to see the details, then <strong>I can help</strong>. For a return trip you can offer the trip
                there, the trip back, or both. You can add a short note.
              </Step>
              <Step>
                Your offer waits until they choose a driver. If they choose you, you&apos;re told and can see their phone,
                email and where to pick them up. If you can&apos;t make it after all, open the trip and tap{" "}
                <strong>I can&apos;t drive any more</strong> — they&apos;ll be told and the trip will need a driver again.
              </Step>
            </Subsection>
            <Subsection id="sub-transport-change" title="Changing or cancelling a trip">
              <Step>
                Open your request and tap <strong>Edit</strong> to change it, or <strong>Cancel request</strong>. If you
                cancel, your driver is told.
              </Step>
              <Step>
                If you change the date, time or where you&apos;re going after a driver has been accepted, your driver is
                asked whether they can still do it. Until they answer, the trip shows{" "}
                <strong>Change waiting for driver</strong>. If they can&apos;t, that part of the trip needs a driver again.
              </Step>
            </Subsection>
            <Subsection id="sub-transport-calendar" title="Trips in your Calendar and My Stuff">
              <Step>
                Once a driver is accepted, the trip shows in the Calendar of everyone travelling and of the driver — nobody
                else sees it. Trips look different from everything else: indigo with stripes and a car. Use the{" "}
                <strong>Transport</strong> pill to hide or show them.
              </Step>
              <Step>
                Trips also show under <strong>Transport</strong> in My Stuff. Open a trip and tap{" "}
                <strong>Add to my calendar</strong> to put it in your phone&apos;s own calendar.
              </Step>
            </Subsection>
          </Section>

          {/* Footer */}
          <div style={{
            marginTop: "2rem",
            paddingTop: "1.5rem",
            borderTop: `1px solid ${border}`,
            textAlign: "center",
          }}>
            <img src="/logo_hex_bee.png" alt="" style={{ width: 36, height: 36, opacity: 0.4, marginBottom: "0.5rem" }} />
            <p style={{ fontSize: "0.8rem", color: muted, margin: 0, lineHeight: 1.6 }}>
              Element Happenings — Fullerton Cove Community App<br />
              Need further help? Speak to your Element Communities coordinator.
            </p>
          </div>

        </div>
      </div>
    </>
  )
}
