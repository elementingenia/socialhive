"use client"
import React, { useState, useEffect } from "react"
import { authedFetch } from "@/lib/getAuthToken"
import { usePathname, useRouter } from "next/navigation"
import { useUser } from "@/lib/UserContext"
import { getActiveHub } from "@/lib/navUtils"
import { clubColour, clubNavItems } from "@/lib/clubs"
import { clubInk } from "@/lib/clubColours"
import { useActiveClub } from "@/lib/useActiveClub"
import { BAR_ENABLED } from "@/lib/features"
import {
  HomeIcon, MoviesIcon, CalendarIcon, SuggestionsIcon, DVDIcon,
  BookClubIcon, SocialIcon, AdminIcon, BookingsIcon, BarIcon,
  InfoIcon, DocumentsIcon, ContactsIcon, InterestsIcon, ClubsIcon, SpaceIcon, SpecialEventsIcon,
  CommitteeIcon, SwapIcon, MessagesIcon, ListingsIcon, CarIcon,
} from "@/components/NavIcons"

const HUB_CONFIG = {
  movies: {
    colour: "var(--teal)",
    items: [
      { path: "/movies",    label: "Show Time Home", Icon: MoviesIcon },
      { path: "/screenings",label: "Scheduled",   Icon: CalendarIcon },
      { path: "/library",   label: "Suggestions", Icon: SuggestionsIcon },
      { path: "/dvd",       label: "DVDs",        Icon: DVDIcon },
    ],
  },
  bookclub: {
    colour: "var(--purple)",
    items: [
      { path: "/bookclub",             label: "Book Club", Icon: BookClubIcon },
      { path: "/bookclub/suggestions", label: "Suggest",   Icon: SuggestionsIcon },
    ],
  },
  social: {
    colour: "var(--terracotta)",
    items: [
      { path: "/social",        label: "Social Hive",    Icon: SocialIcon },
      { path: "/social/events", label: "Scheduled", Icon: CalendarIcon },
    ],
  },
  info: {
    colour: "#4e7aab",
    items: [
      { path: "/info/contacts",  label: "Contacts",  Icon: ContactsIcon  },
      // Browse "Ask me about" by interest (2026-10-03). Same tag icon as
      // Admin > Interests -- one canonical icon for the concept. Sits next
      // to Contacts (Iain: "Contacts and Interests are together").
      { path: "/info/interests", label: "Interests & Skills", Icon: InterestsIcon },
      { path: "/info/documents", label: "Documents", Icon: DocumentsIcon },
    ],
  },
  // Library Home was removed 2026-09-10 -- /booklibrary/books is now the
  // single Library landing page (Contacts + Manage Library folded onto it),
  // so this hub only ever needs the one tab alongside Home.
  library: {
    colour: "var(--purple)",
    items: [
      { path: "/booklibrary/books", label: "Library", Icon: BookClubIcon },
    ],
  },
  space: {
    colour: "var(--space)",
    items: [
      { path: "/spaces",           label: "Space Bookings", Icon: SpaceIcon },
      { path: "/spaces/scheduled", label: "Scheduled",      Icon: CalendarIcon },
    ],
  },
  // Special Events cloned Social's two-page shape (Home + a separate
  // Scheduled/events list carrying the admin-only "+ Add Event" button), so
  // -- unlike Voting, which is a single page with its own inline "+ New
  // Vote" -- it genuinely needs a sub-nav tab to reach that second page.
  // Missing here since the hub was built (2026-09-04): the only routes into
  // /special-events/events were the non-obvious "My Bookings -> View all"
  // tap on Home, or typing the URL directly -- Iain reported this as "no
  // Add Event option", and the button was in fact present and correctly
  // admin-gated the whole time, just unreachable through normal nav.
  special: {
    colour: "var(--special)",
    items: [
      { path: "/special-events",        label: "Special Events", Icon: SpecialEventsIcon },
      { path: "/special-events/events", label: "Scheduled",      Icon: CalendarIcon },
    ],
  },
  // Committee previously had no HUB_CONFIG entry at all -- getActiveHub
  // didn't recognise "/committee" either, so BottomNav fell all the way
  // through to the generic default nav (Home/Calendar/Bookings/Admin) any
  // time a resident was actually inside the Committee hub (Iain, 2026-09-08:
  // "does not have its own Home page"). Second tab is the new Committee >
  // Documents page (app/(app)/committee/documents/page.js) -- same
  // Home + Scheduled-slot shape every other two-page hub above uses, just
  // named "Documents" since that's what it actually is here.
  committee: {
    colour: "var(--committee)",
    items: [
      { path: "/committee",           label: "Committee", Icon: CommitteeIcon },
      { path: "/committee/documents", label: "Documents", Icon: DocumentsIcon },
    ],
  },
  // Swap & Sell (2026-10-05): Browse, the resident's own listings, and their
  // private buyer/seller conversations.
  swap: {
    colour: "var(--swap)",
    items: [
      { path: "/swap",          label: "Swap & Sell", Icon: SwapIcon },
      { path: "/swap/mine",     label: "My Listings", Icon: ListingsIcon },
      { path: "/swap/messages", label: "Messages",    Icon: MessagesIcon },
    ],
  },
  // Transport Needs (2026-12-10): outstanding requests, and the resident's
  // own requests / offers / trips.
  transport: {
    colour: "var(--transport)",
    items: [
      { path: "/transport",      label: "Transport", Icon: CarIcon },
      { path: "/transport/mine", label: "My Trips",  Icon: BookingsIcon },
    ],
  },
}

export default function BottomNav() {
  const pathname              = usePathname()
  const router                = useRouter()
  const { isAdmin, barOptIn } = useUser()

  const activeHub = getActiveHub(pathname)

  // Admins: count of interest suggestions waiting for review (backlog B3,
  // Q2) shown as a badge on the Admin button. Re-checked on navigation.
  const [adminBadge, setAdminBadge] = useState(0)
  useEffect(() => {
    if (!isAdmin) { setAdminBadge(0); return }
    let alive = true
    authedFetch("/api/admin/interests?count=1")
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (alive && d) setAdminBadge(d.pendingCount || 0) })
      .catch(() => {})
    return () => { alive = false }
  }, [isAdmin, pathname])

  // Swap & Sell sits in the default nav (Iain, 2026-10-05: "I'd prefer swap
  // and sell as a bottom menu ... five for admins, four for most users"),
  // replacing its Home tile. Shown while the hub is live in this deployment
  // (hub_settings 'swap' Preview/Production flags); admins also see it while
  // it's hidden so they can trial it. Read once per mount, like adminBadge.
  const [swapLive, setSwapLive] = useState(false)
  useEffect(() => {
    let alive = true
    fetch("/api/hub-settings").then(r => r.ok ? r.json() : null)
      .then(d => { if (alive && d) setSwapLive(!!d.swap?.live) })
      .catch(() => {})
    return () => { alive = false }
  }, [])
  const showSwap = swapLive || isAdmin

  // Clubs is the one data-driven hub: its sub-nav depends on WHICH club you're
  // in (its name, its colour) and whether that club actually has a catalogue —
  // so Dinner Club shows just Home + Dinner Club, Book Club adds Suggest.
  const club = useActiveClub()

  let hub = activeHub ? HUB_CONFIG[activeHub] : null
  if (activeHub === "clubs") {
    hub = club
      ? {
          colour: clubInk(clubColour(club)),
          items: clubNavItems(club).map(it => ({
            ...it,
            // textOnly = the club itself: label in the club colour, no glyph.
            Icon: it.textOnly ? null : (it.label === "Suggest" ? SuggestionsIcon : ClubsIcon),
          })),
        }
      : { colour: "var(--purple)", items: [{ path: "/clubs", label: "Groups & Clubs", Icon: ClubsIcon }] }
  }

  const navBase = {
    position: "fixed", bottom: 0, left: 0, right: 0,
    background: "var(--surface)", borderTop: "1px solid var(--border)",
    display: "flex", zIndex: 100, minHeight: 60,
    paddingBottom: "env(safe-area-inset-bottom, 0px)",
  }

  const btn = (active, colour = "var(--amber)") => ({
    flex: 1,
    display: "flex", flexDirection: "column", alignItems: "center",
    justifyContent: "center", gap: "0.2rem",
    background: "transparent", border: "none", cursor: "pointer",
    padding: "0.5rem 0.25rem",
    color: active ? colour : "var(--text-dim)",
    fontWeight: active ? 700 : 400,
    fontSize: "0.68rem", fontFamily: "inherit",
    // Longer labels ("Interests & Skills", 2026-10-04) wrap to two lines on a
    // narrow phone -- keep wrapped text centred and compact.
    textAlign: "center", lineHeight: 1.15,
    borderTop: active ? "2px solid " + colour : "2px solid transparent",
    transition: "color 0.15s, border-color 0.15s",
    minHeight: 60,
  })

  // ── Hub nav ───────────────────────────────────────────────────────────────
  if (activeHub && hub) {
    const hubNavItems = [
      { path: "/home", label: "Home", Icon: HomeIcon, exact: true },
      ...hub.items.map((item, i) => ({ ...item, exact: i === 0 })),
    ]
    return (
      <nav style={navBase}>
        {hubNavItems.map(({ path, label, Icon, exact }) => {
          const active = exact
            ? pathname === path
            : pathname === path || pathname.startsWith(path + "/")
          const colour = path === "/home" ? "var(--amber)" : hub.colour
          return (
            <button key={path} onClick={() => router.push(path)}
              style={btn(active, colour)} aria-current={active ? "page" : undefined}>
              {Icon
                ? <><Icon size={26} />{label}</>
                : <span style={{ fontWeight: 700, fontSize: "0.9rem", lineHeight: 1.2, textAlign: "center" }}>{label}</span>}
            </button>
          )
        })}
      </nav>
    )
  }

  // ── Default nav ───────────────────────────────────────────────────────────
  const defaultItems = [
    { path: "/home",     label: "Home",     Icon: HomeIcon },
    { path: "/calendar", label: "Calendar", Icon: CalendarIcon },
    { path: "/bookings", label: "Bookings", Icon: BookingsIcon },
    ...(showSwap             ? [{ path: "/swap",  label: "Swap & Sell", Icon: SwapIcon }] : []),
    ...(BAR_ENABLED && barOptIn && !isAdmin ? [{ path: "/bar",   label: "Bar",   Icon: BarIcon   }] : []),
    ...(isAdmin              ? [{ path: "/admin", label: "Admin", Icon: AdminIcon }] : []),
  ]

  function handleDefaultNav(path) {
    if (path === "/admin" && pathname === "/admin") {
      window.dispatchEvent(new CustomEvent("admin-reset"))
    } else {
      router.push(path)
    }
  }

  return (
    <nav style={navBase}>
      {defaultItems.map(({ path, label, Icon }) => {
        const active = pathname === path
        const colour = path === "/bar" ? "var(--wine)" : path === "/swap" ? "var(--swap)" : undefined
        return (
          <button key={path} onClick={() => handleDefaultNav(path)}
            style={btn(active, colour)} aria-current={active ? "page" : undefined}>
            <span style={{ position: "relative", lineHeight: 0 }}>
              <Icon size={26} />
              {path === "/admin" && adminBadge > 0 && (
                <span aria-label={`${adminBadge} interest suggestions waiting`} style={{
                  position: "absolute", top: -4, right: -10, minWidth: 18, height: 18, padding: "0 4px",
                  borderRadius: 9, background: "#e53e3e", color: "#fff", fontSize: "0.65rem", fontWeight: 700,
                  lineHeight: "18px", textAlign: "center", boxSizing: "border-box",
                }}>{adminBadge}</span>
              )}
            </span>
            {label}
          </button>
        )
      })}
    </nav>
  )
}
