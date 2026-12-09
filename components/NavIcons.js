"use client"

// Custom SVG icon set for Social Hive nav.
// All icons use a 70×70 internal coordinate system.
// fill="currentColor" inherits the parent button's CSS `color` — no colour props needed.

const VB = "0 0 70 70"

export function HomeIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 35 3 L 67 33 L 61 33 L 61 67 L 9 67 L 9 33 L 3 33 Z
           M 25 67 L 25 55 Q 25 48 35 48 Q 45 48 45 55 L 45 67 Z
           M 28 21 L 32 14 L 38 14 L 42 21 L 38 28 L 32 28 Z"/>
    </svg>
  )
}

export function MoviesIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 15 3 L 55 3 Q 67 3 67 15 L 67 55 Q 67 67 55 67 L 15 67 Q 3 67 3 55 L 3 15 Q 3 3 15 3 Z
           M 24 18 L 24 52 L 54 35 Z"/>
    </svg>
  )
}

export function CalendarIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 18 20 L 18 10 L 28 10 L 28 20 L 42 20 L 42 10 L 52 10 L 52 20 L 59 20 Q 64 20 64 25 L 64 59 Q 64 64 59 64 L 11 64 Q 6 64 6 59 L 6 25 Q 6 20 11 20 Z
           M 23 11.5 A 3.5 3.5 0 1 0 23 18.5 A 3.5 3.5 0 1 0 23 11.5 Z
           M 47 11.5 A 3.5 3.5 0 1 0 47 18.5 A 3.5 3.5 0 1 0 47 11.5 Z
           M 25 36.5 A 3.5 3.5 0 1 0 25 43.5 A 3.5 3.5 0 1 0 25 36.5 Z
           M 45 36.5 A 3.5 3.5 0 1 0 45 43.5 A 3.5 3.5 0 1 0 45 36.5 Z
           M 25 49.5 A 3.5 3.5 0 1 0 25 56.5 A 3.5 3.5 0 1 0 25 49.5 Z
           M 45 49.5 A 3.5 3.5 0 1 0 45 56.5 A 3.5 3.5 0 1 0 45 49.5 Z"/>
    </svg>
  )
}

export function SuggestionsIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 35 4 L 43 25 L 65 26 L 47 40 L 54 62 L 35 49 L 16 62 L 23 40 L 5 26 L 27 25 Z
           M 35 31 A 5 5 0 1 0 35 41 A 5 5 0 1 0 35 31 Z"/>
    </svg>
  )
}

export function DVDIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 35 3 A 32 32 0 1 0 35 67 A 32 32 0 1 0 35 3 Z
           M 35 13 A 22 22 0 1 0 35 57 A 22 22 0 1 0 35 13 Z
           M 35 27 A 8 8 0 1 0 35 43 A 8 8 0 1 0 35 27 Z"/>
    </svg>
  )
}

export function BookClubIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 30 12 L 5 18 L 5 58 L 30 52 Z
           M 40 12 L 65 18 L 65 58 L 40 52 Z"/>
    </svg>
  )
}

export function SocialIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 10 4 L 42 4 Q 48 4 48 10 L 48 30 Q 48 36 42 36 L 18 36 L 7 47 L 10 36 Q 4 36 4 30 L 4 10 Q 4 4 10 4 Z
           M 28 22 L 60 22 Q 66 22 66 28 L 66 48 Q 66 54 60 54 L 46 54 L 52 63 L 44 54 L 28 54 Q 22 54 22 48 L 22 28 Q 22 22 28 22 Z"/>
    </svg>
  )
}

// Admin: two paths rendered in paint order — gear behind, person in front.
// Both inherit currentColor from parent, so they merge into one silhouette
// while SVG layer order ensures the person covers the left side of the gear.
export function AdminIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      {/* Gear with centre hole + checkmark (evenodd punches both through) */}
      <path fillRule="evenodd" fill="currentColor"
        d="M 44 13 L 50 23 L 62 20 L 59 32 L 69 38 L 59 44 L 62 56 L 50 53 L 44 63 L 38 53 L 26 56 L 29 44 L 19 38 L 29 32 L 26 20 L 38 23 Z
           M 44 24 A 14 14 0 1 0 44 52 A 14 14 0 1 0 44 24 Z
           M 35 37 L 39 33 L 42 38 L 50 26 L 54 30 L 42 46 Z"/>
      {/* Person silhouette — painted on top, covers left portion of gear */}
      <path fill="currentColor"
        d="M 22 11 A 12 12 0 1 0 22 35 A 12 12 0 1 0 22 11 Z
           M 4 68 Q 4 36 22 36 Q 40 36 40 68 Z"/>
    </svg>
  )
}

export function BookingsIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 5 18 L 65 18 L 65 28 Q 68 35 65 42 L 65 52 L 5 52 L 5 42 Q 2 35 5 28 Z
           M 19 20 L 23 20 L 23 50 L 19 50 Z"/>
    </svg>
  )
}

export function BarIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fill="currentColor"
        d="M 10 10 L 60 10 L 38 40 L 38 60 L 50 60 L 50 65 L 20 65 L 20 60 L 32 60 L 32 40 Z"/>
    </svg>
  )
}

// Bus — used as an event-level badge for offsite social events, not in nav,
// AND inline within small attendee-row text (e.g. Social's coordinator
// attendee list), which needs to shrink it below the `size` prop's default
// via an inline style override. Root cause (Iain, 2026-08-19): every other
// icon in this file is only ever used at a fixed nav/badge size via `size`,
// so none of them accept `style` -- but app/(app)/social/events/page.js and
// components/EventSlideOut.js both call BusIcon with a `style={{width, ...}}`
// override, which was silently dropped (no `style` prop existed to forward),
// so the icon always rendered at the SVG's own width/height=20 attribute
// regardless of the caller's intent -- oversized next to 0.7-0.8rem row text.
export function BusIcon({ size = 20, style }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true" style={style}>
      <path fillRule="evenodd" fill="currentColor"
        d="M 2 17 Q 2 11 8 11 L 62 11 Q 68 11 68 17 L 68 53 L 2 53 Z
           M 14 44 A 9 9 0 1 0 14 62 A 9 9 0 1 0 14 44 Z
           M 56 44 A 9 9 0 1 0 56 62 A 9 9 0 1 0 56 44 Z
           M 5 15 L 5 31 L 18 31 L 18 15 Z
           M 22 15 L 22 31 L 35 31 L 35 15 Z
           M 39 15 L 39 31 L 52 31 L 52 15 Z"/>
    </svg>
  )
}

// ── Admin section icons ───────────────────────────────────────────────────────

// Page/document silhouette with dog-ear fold corner
export function PageTextsIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 10 5 L 48 5 L 60 19 L 60 65 L 10 65 Z
           M 48 5 L 48 19 L 60 19 Z"/>
    </svg>
  )
}

// Two overlapping person silhouettes — back one at 45% opacity
export function MembersIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fill="currentColor" fillOpacity={0.45}
        d="M 42 5 A 11 11 0 1 0 42 27 A 11 11 0 1 0 42 5 Z
           M 24 68 Q 24 38 42 38 Q 60 38 60 68 Z"/>
      <path fill="currentColor"
        d="M 26 13 A 11 11 0 1 0 26 35 A 11 11 0 1 0 26 13 Z
           M 8 68 Q 8 46 26 46 Q 44 46 44 68 Z"/>
    </svg>
  )
}

// Gear centred at (35,35) — same geometry as AdminIcon gear, shifted
export function ToolsIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 35 10 L 41 20 L 53 17 L 50 29 L 60 35 L 50 41 L 53 53 L 41 50 L 35 60 L 29 50 L 17 53 L 20 41 L 10 35 L 20 29 L 17 17 L 29 20 Z
           M 35 21 A 14 14 0 1 0 35 49 A 14 14 0 1 0 35 21 Z"/>
    </svg>
  )
}

// ── Clubs hub icon — a ring of figures, deliberately multi-coloured ──────────
// Original artwork. Unlike every other nav icon this one does NOT inherit
// currentColor: Clubs is the one hub containing many differently-coloured
// groups, so the icon itself carries the app palette to signal "lots of
// groups" rather than a single hub.
const CLUB_RING = ['#0d9488', '#c2410c', '#7c3aed', '#2563eb', '#f59e0b', '#15803d']
export function ClubsIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      {CLUB_RING.map((c, i) => (
        <g key={i} transform={`rotate(${i * 60} 35 35)`} fill={c}>
          <circle cx="35" cy="11" r="5.6" />
          <path d="M 27.5 20.5 Q 35 16.5 42.5 20.5 L 42.5 27 Q 35 30.5 27.5 27 Z" />
        </g>
      ))}
    </svg>
  )
}

// ── Work Shed hub icon — a simple shed (roof + walls + door) ─────────────────
export function ShedIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 35 8 L 62 26 L 62 62 L 8 62 L 8 26 Z
           M 16 32 L 54 32 L 54 58 L 40 58 L 40 40 L 30 40 L 30 58 L 16 58 Z"/>
    </svg>
  )
}

// Location pin with a booking-check inside -- Book a Space hub icon
export function SpaceIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 35 5 C 20 5 9 16 9 30 C 9 48 35 65 35 65 C 35 65 61 48 61 30 C 61 16 50 5 35 5 Z
           M 35 12 C 46.5 12 54 20 54 30 C 54 41 35 55 35 55 C 35 55 16 41 16 30 C 16 20 23.5 12 35 12 Z
           M 24 30 L 31 37 L 46 22 L 42 18 L 31 29 L 28 26 Z"/>
    </svg>
  )
}

// Ballot box with a checked slip -- Voting hub icon
export function VotingIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 10 30 L 60 30 L 60 62 C 60 64.2 58.2 66 56 66 L 14 66 C 11.8 66 10 64.2 10 62 Z
           M 16 36 L 16 60 L 54 60 L 54 36 Z
           M 8 24 L 62 24 L 62 30 L 8 30 Z
           M 22 4 L 48 4 L 48 22 L 40 22 L 40 12 L 30 12 L 30 22 L 22 22 Z
           M 27 40 L 33 46 L 45 32 L 41 28 L 33 38 L 30 35 Z"/>
    </svg>
  )
}

// Happenings News hub icon (2026-09-21) -- a folded newspaper, distinct from
// Committee's clipboard/pinned-notice glyph (that's a governance/official
// board; this is a resident-written recap of past events -- different
// register, different icon).
export function HappeningsNewsIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 8 10 L 56 10 L 56 58 C 56 60.2 54.2 62 52 62 L 12 62 C 9.8 62 8 60.2 8 58 Z
           M 14 18 L 50 18 L 50 24 L 14 24 Z
           M 14 28 L 50 28 L 50 33 L 14 33 Z
           M 14 37 L 32 37 L 32 42 L 14 42 Z
           M 14 46 L 50 46 L 50 51 L 14 51 Z
           M 36 37 L 50 37 L 50 42 L 36 42 Z"/>
    </svg>
  )
}

// Noticeboard / pinned notice -- Committee hub icon (2026-09-07). A clipboard
// with a pinned notice, distinct from every other hub glyph in this file --
// reads as "official/administrative" (matching the slate colour, decision 6
// of Social_Hive_Committee_Notice_Board_Scope_v3_FINAL) rather than a ballot
// (VotingIcon, already in use for the separate Voting hub).
export function CommitteeIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 16 10 C 16 7.8 17.8 6 20 6 L 50 6 C 52.2 6 54 7.8 54 10 L 54 60 C 54 62.2 52.2 64 50 64 L 20 64 C 17.8 64 16 62.2 16 60 Z
           M 22 16 L 48 16 L 48 54 L 22 54 Z
           M 27 2 L 43 2 L 43 12 L 27 12 Z
           M 26 24 L 44 24 L 44 28 L 26 28 Z
           M 26 34 L 44 34 L 44 38 L 26 38 Z
           M 26 44 L 38 44 L 38 48 L 26 48 Z"/>
    </svg>
  )
}

// Star burst / sparkle -- Special Events hub icon (2026-09-04). A one-off
// occasional-event hub, same design family as Social -- kept visually
// distinct (a starburst, not a party/calendar glyph already used elsewhere)
// per the "reuse the canonical asset" rule: this is a genuinely new concept,
// not an approximation of an existing one, so a new icon is correct here.
export function SpecialEventsIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 35 2 L 41 24 L 63 18 L 47 34 L 65 46 L 42 44 L 46 66 L 35 47 L 24 66 L 28 44 L 5 46 L 23 34 L 7 18 L 29 24 Z
           M 35 27 C 39.4 27 43 30.6 43 35 C 43 39.4 39.4 43 35 43 C 30.6 43 27 39.4 27 35 C 27 30.6 30.6 27 35 27 Z"/>
    </svg>
  )
}

// Calendar with a star badge -- Occasional Activities (2026-09-04). Admin's
// single discovery entry point for hidden-by-default, occasional-use hubs
// (Voting, Special Events, and any future one of the same shape) -- Iain,
// 2026-09-04: "change the Voting option in Admin to Occasional Activities
// and have voting and special events housed together." A genuinely new
// concept (a meta-hub of toggleable features, not a hub itself), so a new
// icon is correct per the "reuse the canonical asset" rule -- not a reuse
// of VotingIcon or SpecialEventsIcon, since this represents neither hub on
// its own.
export function OccasionalActivitiesIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 10 12 C 10 9.8 11.8 8 14 8 L 56 8 C 58.2 8 60 9.8 60 12 L 60 58 C 60 60.2 58.2 62 56 62 L 14 62 C 11.8 62 10 60.2 10 58 Z
           M 16 24 L 54 24 L 54 56 L 16 56 Z
           M 22 2 L 22 14 L 28 14 L 28 2 Z
           M 42 2 L 42 14 L 48 14 L 48 2 Z
           M 35 29 L 38.5 38 L 48 38.5 L 40.5 44.5 L 43 54 L 35 48.5 L 27 54 L 29.5 44.5 L 22 38.5 L 31.5 38 Z"/>
    </svg>
  )
}

// Clipboard with a checklist -- Surveys hub icon (2026-09-08). Distinct from
// CommitteeIcon (a pinned notice on a clipboard) and VotingIcon (a ballot
// box) -- this reads as "answer a form" (checkboxes + lines), matching what
// a survey actually is, rather than reusing either existing clipboard-family
// glyph.
export function SurveysIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 16 10 C 16 7.8 17.8 6 20 6 L 50 6 C 52.2 6 54 7.8 54 10 L 54 60 C 54 62.2 52.2 64 50 64 L 20 64 C 17.8 64 16 62.2 16 60 Z
           M 22 16 L 48 16 L 48 54 L 22 54 Z
           M 27 2 L 43 2 L 43 12 L 27 12 Z
           M 25 24 L 30 24 L 30 29 L 25 29 Z
           M 34 25 L 44 25 L 44 28 L 34 28 Z
           M 25 34 L 30 34 L 30 39 L 25 39 Z
           M 34 35 L 44 35 L 44 38 L 34 38 Z
           M 25 44 L 30 44 L 30 49 L 25 49 Z
           M 34 45 L 44 45 L 44 48 L 34 48 Z"/>
    </svg>
  )
}

// ── Useful Information hub icons ─────────────────────────────────────────────

// Info circle with "i" — hub nav icon
export function InfoIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 35 3 A 32 32 0 1 0 35 67 A 32 32 0 1 0 35 3 Z
           M 35 7 A 28 28 0 1 0 35 63 A 28 28 0 1 0 35 7 Z
           M 35 16 A 5 5 0 1 0 35 26 A 5 5 0 1 0 35 16 Z
           M 30 31 L 30 52 L 40 52 L 40 31 Z"/>
    </svg>
  )
}

// Stacked document pages — documents sub-page icon
export function DocumentsIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 18 8 L 48 8 L 58 20 L 58 60 L 18 60 Z
           M 48 8 L 48 20 L 58 20 Z
           M 27 32 L 49 32 L 49 37 L 27 37 Z
           M 27 42 L 49 42 L 49 47 L 27 47 Z
           M 27 22 L 38 22 L 38 27 L 27 27 Z"/>
    </svg>
  )
}

// Simple ascending bar chart — Admin > Uptake stats panel
export function UptakeIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 8 44 L 20 44 L 20 62 L 8 62 Z
           M 26 30 L 38 30 L 38 62 L 26 62 Z
           M 44 14 L 56 14 L 56 62 L 44 62 Z
           M 6 62 L 62 62 L 62 66 L 6 66 Z"/>
    </svg>
  )
}

// Tag with a hole — Admin > Interests ("Ask me about" chips, backlog B3)
export function InterestsIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 8 10 L 32 10 L 62 40 L 38 64 L 8 34 Z
           M 15 22 a 5 5 0 1 0 10 0 a 5 5 0 1 0 -10 0 Z"/>
    </svg>
  )
}

// Street sign (Admin > Streets, migration 122) -- a post with two arrow
// signs. Same 70x70 fill convention as the icons above.
// Key -- Admin > Sign-in Help (welcome cards, 2026-10-09)
export function SignInHelpIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 5 35 A 15 15 0 1 0 35 35 A 15 15 0 1 0 5 35 Z
           M 14 35 A 6 6 0 1 0 26 35 A 6 6 0 1 0 14 35 Z"/>
      <path fill="currentColor"
        d="M 32 31 L 66 31 L 66 39 L 32 39 Z
           M 50 39 L 56 39 L 56 50 L 50 50 Z
           M 59 39 L 65 39 L 65 47 L 59 47 Z"/>
    </svg>
  )
}

export function StreetsIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fill="currentColor"
        d="M 31 6 L 39 6 L 39 64 L 31 64 Z
           M 12 14 L 52 14 L 60 21 L 52 28 L 12 28 Z
           M 58 34 L 18 34 L 10 41 L 18 48 L 58 48 Z"/>
    </svg>
  )
}

// Four-point sparkle -- Admin > New Features (feature announcements,
// migration 123). Same 70x70 fill convention as the icons above.
export function NewFeaturesIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fill="currentColor"
        d="M 30 6 L 36 26 L 56 32 L 36 38 L 30 58 L 24 38 L 4 32 L 24 26 Z
           M 54 44 L 57 52 L 65 55 L 57 58 L 54 66 L 51 58 L 43 55 L 51 52 Z"/>
    </svg>
  )
}

// Ask-a-question / message icon (the same one used on the top-nav Questions
// button) — stroke-based, its own 24×24 viewBox, deliberately not redrawn
// into the 70×70 fill convention above so it stays pixel-identical to the
// header's real icon. Canonical home per the project's reuse-the-canonical-
// asset rule (2026-07-27) — Header.js and every coordinator/contact display
// import it from here rather than keeping their own copy.
// Heart -- Happenings News "heart this post" (2026-10-05). Outline when not
// hearted, solid when hearted; stroke/fill follow currentColor.
export function HeartIcon({ size = 22, filled = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>
    </svg>
  )
}

export function QuestionIcon({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
      <path d="M9.6 9a2.4 2.4 0 0 1 4.7.6c0 1.6-2.4 2.4-2.4 2.4"/>
      <line x1="12" y1="16" x2="12" y2="16"/>
    </svg>
  )
}

// Address book — contacts sub-page icon
export function ContactsIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 15 5 L 57 5 Q 63 5 63 11 L 63 59 Q 63 65 57 65 L 15 65 Q 9 65 9 59 L 9 11 Q 9 5 15 5 Z
           M 5 18 L 13 18 L 13 26 L 5 26 Z
           M 5 31 L 13 31 L 13 39 L 5 39 Z
           M 5 44 L 13 44 L 13 52 L 5 52 Z
           M 36 15 A 10 10 0 1 0 36 35 A 10 10 0 1 0 36 15 Z
           M 18 54 Q 18 38 36 38 Q 54 38 54 54 Z"/>
    </svg>
  )
}

// Swap & Sell (2026-10-05) -- two opposing arrows: things changing hands.
// Distinct from every other hub glyph in this file.
export function SwapIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fill="currentColor"
        d="M 11 20 L 45 20 L 45 12 L 61 24 L 45 36 L 45 28 L 11 28 Z
           M 59 42 L 25 42 L 25 34 L 9 46 L 25 58 L 25 50 L 59 50 Z"/>
    </svg>
  )
}

// Speech bubble -- Swap & Sell Messages tab (2026-10-05). The app's first
// resident-to-resident messages, so a glyph of its own rather than reusing
// QuestionIcon (that one means "Ask a question").
export function MessagesIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 14 12 L 56 12 C 60.4 12 64 15.6 64 20 L 64 44 C 64 48.4 60.4 52 56 52 L 30 52 L 16 62 L 18 52 L 14 52 C 9.6 52 6 48.4 6 44 L 6 20 C 6 15.6 9.6 12 14 12 Z
           M 16 24 L 54 24 L 54 29 L 16 29 Z
           M 16 35 L 44 35 L 44 40 L 16 40 Z"/>
    </svg>
  )
}

// Parcel -- Swap & Sell "My Listings" tab (2026-10-05): your own items.
export function ListingsIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 8 22 L 35 10 L 62 22 L 62 52 L 35 64 L 8 52 Z
           M 14 27 L 14 48 L 32 56 L 32 35 Z
           M 38 35 L 38 56 L 56 48 L 56 27 Z
           M 17 22 L 35 30 L 53 22 L 35 14 Z"/>
    </svg>
  )
}

// My Stuff (2026-10-10) -- a push pin: things you've pinned to keep handy.
export function MyStuffIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fill="currentColor"
        d="M 24 6 L 46 6 L 42 12 L 42 30 Q 54 36 54 46 L 37 46 L 35 66 L 33 46 L 16 46 Q 16 36 28 30 L 28 12 Z"/>
    </svg>
  )
}

// Car, side view -- Transport Needs (2026-12-10). Used on every trip surface
// (Home tile, Transport Needs, My Trips, Calendar, My Stuff) per the
// canonical-icon rule.
export function CarIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox={VB} aria-hidden="true">
      <path fillRule="evenodd" fill="currentColor"
        d="M 20 22 C 21.5 18.5 24 17 28 17 L 44 17 C 48 17 50.5 18.5 52.5 22 L 57 31 L 61 32 C 64 32.8 66 35 66 38 L 66 46 C 66 48 64.5 49.5 62.5 49.5 L 60 49.5 C 60 44 55.5 39.5 50 39.5 C 44.5 39.5 40 44 40 49.5 L 30 49.5 C 30 44 25.5 39.5 20 39.5 C 14.5 39.5 10 44 10 49.5 L 7.5 49.5 C 5.5 49.5 4 48 4 46 L 4 38 C 4 34.5 6.5 32 10 31.5 L 15 31 Z
           M 25 22.5 L 21.5 30.5 L 34 30.5 L 34 22.5 Z
           M 38.5 22.5 L 38.5 30.5 L 51.5 30.5 L 47.5 22.5 Z"/>
      <circle cx="20" cy="49.5" r="7" fill="currentColor"/>
      <circle cx="50" cy="49.5" r="7" fill="currentColor"/>
    </svg>
  )
}
