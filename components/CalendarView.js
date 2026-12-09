"use client"
import { useState, useMemo, useRef, useEffect } from "react"
import { HUB_COLOURS } from "@/lib/navUtils"
import { useMyClubs } from "@/lib/useMyClubs"
import { MoviesIcon, SocialIcon, SpaceIcon, SpecialEventsIcon, CarIcon } from "@/components/NavIcons"
import { TRANSPORT_HEX, TRANSPORT_STRIPES } from "@/lib/transport"
import ClubScopeDropdown from "@/components/ClubScopeDropdown"
import { SPACE_BOOKINGS_ENABLED } from "@/lib/features"
import { loadFilterPrefs, saveFilterPrefs, sortByOnState } from "@/lib/calendarFilterPrefs"
import { isSeatsUnlimited } from "@/lib/bookingMode"

const FILTER_STORAGE_KEY = "calendarFilters"

// ── Helpers ───────────────────────────────────────────────────────────────────

function toDateStr(d) {
  // Use local date components to avoid UTC offset shifting the date for AU timezone
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function addDays(d, n) {
  const copy = new Date(d)
  copy.setDate(copy.getDate() + n)
  return copy
}

function localDate(dateStr) {
  const [y, m, day] = dateStr.split("-").map(Number)
  return new Date(y, m - 1, day)
}

function fmtDayHeader(d) {
  return d.toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long" })
}

function fmtShortDate(d) {
  return d.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" })
}

function fmtTime(t) {
  if (!t) return ""
  const [h, m] = t.split(":").map(Number)
  const ampm = h >= 12 ? "pm" : "am"
  return `${h % 12 || 12}:${String(m).padStart(2, "0")}${ampm}`
}

function fmtMonthYear(d) {
  return d.toLocaleDateString("en-AU", { month: "long", year: "numeric" })
}

function hubKeyOf(ev) {
  // Club events are identified by club_id, never hub_type — this works both
  // before and after the Book Club cutover.
  return ev?.club_id ? "club" : ev?.hub_type
}
function hubLabel(hub_type) {
  const labels = { movie: "Show Time", bookclub: "Book Club", social: "Social Hive", club: "Group/Club", space: "Spaces", special: "Special Events", transport: "Transport" }
  return labels[hub_type] || hub_type
}
// A club event shows its OWN club name and colour, so Dinner Club and Book
// Club stay distinguishable inside the single "Clubs" filter.
function eventLabel(ev) {
  return ev?.club?.name || hubLabel(ev?.hub_type)
}
function eventColour(ev) {
  return ev?.club?.colour || HUB_COLOURS[hubKeyOf(ev)] || "var(--amber)"
}

// Monday of the week containing date d
function getMondayOf(d) {
  const copy = new Date(d)
  const dow = copy.getDay() // 0=Sun
  const offset = dow === 0 ? -6 : 1 - dow // shift to Monday
  copy.setDate(copy.getDate() + offset)
  copy.setHours(0, 0, 0, 0)
  return copy
}

// ── Event Chip ────────────────────────────────────────────────────────────────
// Tiles always show the real event -- is_public only ever controls whether an
// event reaches this component in the first place (server-side filtering in
// app/api/events/route.js for anonymous /cal requests). What a viewer can DO
// with it (book, modify, manage) is gated elsewhere, not here (Iain,
// 2026-08-04).
// Exported (2026-10-02) for the Weekly Digest page -- same tile, not a copy.
export function EventChip({ event, onTap, compact = false }) {
  if (event?.is_trip) return <TripChip trip={event} onTap={onTap} compact={compact} />
  const colour = eventColour(event)
  const booked = event.bookings_count || 0
  // No seat limit (optional / no-limit events, 2026-10-31): show the count only.
  const max = isSeatsUnlimited(event) ? 0 : (event.max_seats || 0)
  const hasMyBooking = event.my_bookings?.some(b => b.status === "confirmed")
  const hasWaitlist  = event.my_bookings?.some(b => b.status === "waitlist")

  return (
    <button
      onClick={() => onTap(event)}
      style={{
        display: "block",
        width: "100%",
        textAlign: "left",
        background: colour + "18",
        borderLeft: `4px solid ${colour}`,
        borderTop: "none",
        borderRight: "none",
        borderBottom: "none",
        borderRadius: "0 8px 8px 0",
        padding: compact ? "4px 6px" : "10px 12px",
        marginBottom: compact ? 2 : 6,
        cursor: "pointer",
      }}
    >
      <div style={{
        fontWeight: compact ? 500 : 600,
        fontSize: compact ? 11 : 15,
        color: "var(--text)",
        lineHeight: 1.2,
        whiteSpace: compact ? "nowrap" : "normal",
        overflow: compact ? "hidden" : "visible",
        textOverflow: compact ? "ellipsis" : "unset",
      }}>
        {event.title}
      </div>
      {!compact && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 3 }}>
          <span style={{ fontSize: 12, color: "var(--text-dim)" }}>{fmtTime(event.event_time)}</span>
          <span style={{
            fontSize: 11,
            background: colour + "30",
            color: colour,
            padding: "1px 6px",
            borderRadius: 4,
            fontWeight: 500,
          }}>{eventLabel(event)}</span>
          {max === 0 && isSeatsUnlimited(event) && booked > 0 && (
            <span style={{ fontSize: 12, color: "var(--text-dim)" }}>{booked} coming</span>
          )}
          {max > 0 && (
            <span style={{ fontSize: 12, color: booked >= max ? "var(--danger)" : "var(--text-dim)" }}>
              {booked}/{max}
            </span>
          )}
          {hasMyBooking && <span style={{ fontSize: 11, color: "#15803d", fontWeight: 700 }}>✓ Booked</span>}
          {hasWaitlist  && <span style={{ fontSize: 11, color: "var(--amber-dark)", fontWeight: 700 }}>Waitlisted</span>}
        </div>
      )}
    </button>
  )
}

// ── Trip chip (Transport Needs, 2026-12-10) ─────────────────────────────────
// A trip you're part of. Deliberately unlike every other entry (Iain: "a
// distinct visual in calendars"): indigo, a diagonal stripe, and the car
// icon. Only ever in the viewer's own calendar -- the trips come from
// /api/transport?view=calendar, never /api/events.
function TripChip({ trip, onTap, compact = false }) {
  return (
    <button
      onClick={() => onTap(trip)}
      style={{
        display: "block", width: "100%", textAlign: "left",
        backgroundImage: TRANSPORT_STRIPES, backgroundColor: "var(--surface)",
        borderLeft: `4px solid ${TRANSPORT_HEX}`, borderTop: `1px dashed ${TRANSPORT_HEX}`,
        borderRight: `1px dashed ${TRANSPORT_HEX}`, borderBottom: `1px dashed ${TRANSPORT_HEX}`,
        borderRadius: "0 8px 8px 0",
        padding: compact ? "4px 6px" : "10px 12px",
        marginBottom: compact ? 2 : 6,
        cursor: "pointer",
      }}
    >
      <div style={{
        display: "flex", alignItems: "center", gap: 6,
        fontWeight: compact ? 600 : 700, fontSize: compact ? 11 : 15, color: "var(--text)", lineHeight: 1.2,
        whiteSpace: compact ? "nowrap" : "normal", overflow: compact ? "hidden" : "visible",
      }}>
        <span style={{ color: TRANSPORT_HEX, display: "flex", flexShrink: 0 }}><CarIcon size={compact ? 12 : 18} /></span>
        <span style={{ overflow: "hidden", textOverflow: compact ? "ellipsis" : "unset" }}>{trip.title}</span>
      </div>
      {!compact && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 3, flexWrap: "wrap" }}>
          <span style={{ fontSize: 12, color: "var(--text-dim)" }}>{fmtTime(trip.event_time)}</span>
          <span style={{ fontSize: 11, background: TRANSPORT_HEX, color: "#fff", padding: "1px 6px", borderRadius: 4, fontWeight: 600 }}>Transport</span>
          {trip.trip_line && <span style={{ fontSize: 12, fontWeight: 700, color: TRANSPORT_HEX }}>{trip.trip_line}</span>}
        </div>
      )}
    </button>
  )
}

// A calendar dot -- a striped square for a trip, a round dot otherwise.
function dotStyle(ev) {
  if (ev?.is_trip) return { width: 9, height: 9, borderRadius: 2, backgroundImage: TRANSPORT_STRIPES, backgroundColor: "#fff", border: `1.5px solid ${TRANSPORT_HEX}`, boxSizing: "border-box" }
  return { width: 8, height: 8, borderRadius: "50%", background: eventColour(ev) }
}

// ── Week View ─────────────────────────────────────────────────────────────────
function WeekView({ days, eventsByDate, onEventTap }) {
  const today = toDateStr(new Date())

  return (
    <div style={{ padding: "0 16px 16px" }}>
      {days.map(day => {
        const key = toDateStr(day)
        const dayEvents = eventsByDate[key] || []
        const isToday = key === today

        return (
          <div key={key} style={{ marginBottom: dayEvents.length > 0 ? 16 : 4 }}>
            <div style={{
              fontWeight: isToday ? 700 : 600,
              fontSize: isToday ? 15 : 13,
              color: isToday ? "var(--amber-dark)" : "var(--text-dim)",
              padding: isToday ? "8px 0 6px" : "5px 0 4px",
              borderBottom: "1px solid var(--border)",
              marginBottom: dayEvents.length > 0 ? 8 : 0,
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}>
              {fmtDayHeader(day)}
              {isToday && (
                <span style={{
                  fontSize: 11,
                  background: "var(--amber)",
                  color: "#fff",
                  padding: "1px 7px",
                  borderRadius: 20,
                  fontWeight: 600,
                }}>Today</span>
              )}
            </div>
            {dayEvents.map(ev => (
              <EventChip key={ev.id} event={ev} onTap={onEventTap} />
            ))}
          </div>
        )
      })}
    </div>
  )
}

// ── 4-Week View ───────────────────────────────────────────────────────────────
function FourWeekView({ days, eventsByDate, onEventTap }) {
  const today = toDateStr(new Date())
  const weeks = []
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7))
  }

  // Upcoming events sorted
  const upcoming = days
    .flatMap(d => eventsByDate[toDateStr(d)] || [])
    .filter(ev => ev.event_date >= today)
    .sort((a, b) => a.event_date.localeCompare(b.event_date) || (a.event_time || "").localeCompare(b.event_time || ""))

  // Group upcoming by date for list
  const upcomingByDate = {}
  for (const ev of upcoming) {
    if (!upcomingByDate[ev.event_date]) upcomingByDate[ev.event_date] = []
    upcomingByDate[ev.event_date].push(ev)
  }

  return (
    <div style={{ padding: "0 16px 16px" }}>
      {/* Day-of-week header — always Mon–Sun since grid starts on Monday */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", marginBottom: 4 }}>
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(d => (
          <div key={d} style={{ textAlign: "center", fontSize: 11, fontWeight: 600, color: "var(--text-dim)", padding: "4px 0" }}>{d}</div>
        ))}
      </div>
      {weeks.map((week, wi) => (
        <div key={wi} style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 3, marginBottom: 6 }}>
          {week.map(day => {
            const key = toDateStr(day)
            const dayEvents = eventsByDate[key] || []
            const isToday = key === today
            const isPast  = key < today

            return (
              <div key={key} style={{
                minHeight: 48,
                minWidth: 0,
                overflow: "hidden",
                background: isToday ? "var(--amber-light)" : "var(--surface2)",
                borderRadius: 8,
                padding: "4px 3px",
                border: isToday ? "1px solid var(--amber)" : "1px solid transparent",
                opacity: isPast ? 0.5 : 1,
              }}>
                <div style={{
                  fontSize: 11,
                  fontWeight: isToday ? 700 : 500,
                  color: isToday ? "var(--amber-dark)" : "var(--text-dim)",
                  textAlign: "center",
                  marginBottom: 2,
                }}>
                  {day.getDate()}
                </div>
                {dayEvents.map(ev => (
                  <EventChip key={ev.id} event={ev} onTap={onEventTap} compact />
                ))}
              </div>
            )
          })}
        </div>
      ))}

      {/* Upcoming events list */}
      {Object.keys(upcomingByDate).length > 0 && (
        <div style={{ marginTop: 16 }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: "var(--text)", marginBottom: 10 }}>Upcoming</div>
          {Object.entries(upcomingByDate)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([dateStr, evs]) => (
              <div key={dateStr} style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-dim)", marginBottom: 5, paddingBottom: 3, borderBottom: "1px solid var(--border)" }}>
                  {fmtShortDate(localDate(dateStr))}
                </div>
                {evs.map(ev => <EventChip key={ev.id} event={ev} onTap={onEventTap} />)}
              </div>
            ))}
        </div>
      )}
    </div>
  )
}

// ── Day picker overlay (for days with multiple events) ────────────────────────
function DayPickerOverlay({ date, events, onSelect, onClose }) {
  return (
    <div
      onClick={onClose}
      style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", zIndex: 50, display: "flex", alignItems: "flex-end", justifyContent: "center" }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{ width: "100%", maxWidth: 480, background: "var(--surface)", borderRadius: "20px 20px 0 0", padding: "1.25rem" }}
      >
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>{fmtShortDate(date)}</div>
        <div style={{ fontSize: 13, color: "var(--text-dim)", marginBottom: 12 }}>{events.length} events — tap to open</div>
        {events.map(ev => (
          <button
            key={ev.id}
            onClick={() => { onClose(); onSelect(ev) }}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              width: "100%",
              background: "var(--surface2)",
              border: "none",
              borderLeft: `4px solid ${eventColour(ev)}`,
              borderRadius: "0 10px 10px 0",
              padding: "0.75rem 1rem",
              marginBottom: 8,
              cursor: "pointer",
              textAlign: "left",
            }}
          >
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600, fontSize: 14 }}>{ev.title}</div>
              <div style={{ fontSize: 12, color: "var(--text-dim)", marginTop: 2 }}>
                {fmtTime(ev.event_time)} · {eventLabel(ev)}
              </div>
            </div>
            <span style={{ color: "var(--text-dim)", fontSize: 16 }}>›</span>
          </button>
        ))}
        <button
          onClick={onClose}
          style={{ width: "100%", padding: "0.7rem", background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 14, fontWeight: 600, color: "var(--text-dim)", cursor: "pointer", marginTop: 4 }}
        >
          Cancel
        </button>
      </div>
    </div>
  )
}

// ── Month View ────────────────────────────────────────────────────────────────
function MonthView({ events, onEventTap }) {
  const [viewMonth, setViewMonth] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [pickerDay, setPickerDay] = useState(null) // { date, events } for multi-event picker
  const today = toDateStr(new Date())

  const monthStart = toDateStr(viewMonth)
  const monthEndDate = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 0)
  const monthEnd = toDateStr(monthEndDate)

  const monthEvents = events.filter(e => e.event_date >= monthStart && e.event_date <= monthEnd)
  const eventsByDate = {}
  for (const ev of monthEvents) {
    if (!eventsByDate[ev.event_date]) eventsByDate[ev.event_date] = []
    eventsByDate[ev.event_date].push(ev)
  }

  // Build grid (Mon-first)
  let startDow = viewMonth.getDay()
  if (startDow === 0) startDow = 7
  const offsetDays = startDow - 1
  const daysInMonth = monthEndDate.getDate()
  const totalCells = Math.ceil((offsetDays + daysInMonth) / 7) * 7

  const cells = []
  for (let i = 0; i < totalCells; i++) {
    const dayNum = i - offsetDays + 1
    if (dayNum < 1 || dayNum > daysInMonth) {
      cells.push(null)
    } else {
      cells.push(new Date(viewMonth.getFullYear(), viewMonth.getMonth(), dayNum))
    }
  }

  function handleDayTap(day, dayEvents) {
    if (dayEvents.length === 0) return
    if (dayEvents.length === 1) {
      onEventTap(dayEvents[0])
    } else {
      setPickerDay({ date: day, events: dayEvents })
    }
  }

  return (
    <div style={{ padding: "0 16px 16px" }}>
      {/* Month nav */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <button
          onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))}
          style={{ background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 8, padding: "6px 14px", fontSize: 18, cursor: "pointer", color: "var(--text)" }}
        >‹</button>
        <div style={{ fontWeight: 700, fontSize: 16, color: "var(--text)" }}>{fmtMonthYear(viewMonth)}</div>
        <button
          onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))}
          style={{ background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 8, padding: "6px 14px", fontSize: 18, cursor: "pointer", color: "var(--text)" }}
        >›</button>
      </div>

      {/* Day-of-week headers */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", marginBottom: 4 }}>
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
          <div key={i} style={{ textAlign: "center", fontSize: 11, fontWeight: 600, color: "var(--text-dim)", padding: "4px 0" }}>{d}</div>
        ))}
      </div>

      {/* Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 2 }}>
        {cells.map((day, i) => {
          if (!day) return <div key={i} />
          const key = toDateStr(day)
          const dayEvents = eventsByDate[key] || []
          const isToday = key === today
          const hasEvents = dayEvents.length > 0

          return (
            <div
              key={key}
              onClick={() => handleDayTap(day, dayEvents)}
              style={{
                minHeight: 44,
                minWidth: 0,
                overflow: "hidden",
                background: isToday ? "var(--amber-light)" : hasEvents ? "var(--surface2)" : "transparent",
                borderRadius: 8,
                padding: "4px 3px",
                border: isToday ? "1px solid var(--amber)" : "1px solid transparent",
                cursor: hasEvents ? "pointer" : "default",
              }}
            >
              <div style={{
                fontSize: 12,
                fontWeight: isToday ? 700 : 400,
                color: isToday ? "var(--amber-dark)" : "var(--text)",
                textAlign: "center",
                marginBottom: 2,
              }}>{day.getDate()}</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 2, justifyContent: "center" }}>
                {dayEvents.map(ev => {
                  return (
                    <div
                      key={ev.id}
                      title={ev.title}
                      style={dotStyle(ev)}
                    />
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {/* Upcoming events list */}
      {monthEvents.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: "var(--text)", marginBottom: 10 }}>
            Upcoming this month
          </div>
          {Object.entries(eventsByDate)
            .filter(([d]) => d >= today)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([dateStr, evs]) => (
              <div key={dateStr} style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-dim)", marginBottom: 5, paddingBottom: 3, borderBottom: "1px solid var(--border)" }}>
                  {fmtShortDate(localDate(dateStr))}
                </div>
                {evs.map(ev => <EventChip key={ev.id} event={ev} onTap={onEventTap} />)}
              </div>
            ))}
        </div>
      )}

      {/* Multi-event day picker */}
      {pickerDay && (
        <DayPickerOverlay
          date={pickerDay.date}
          events={pickerDay.events}
          onSelect={onEventTap}
          onClose={() => setPickerDay(null)}
        />
      )}
    </div>
  )
}

// ── Search results list ───────────────────────────────────────────────────────
// Flat, date-grouped list -- same shape as the "Upcoming" lists already used
// in WeekView/FourWeekView/MonthView -- shown in place of the normal grid
// while a search is active. Deliberately searches across every hub
// regardless of which filter pills are on/off (Iain, 2026-09-22: a resident
// couldn't find Melbourne Cup content because they didn't know which hub it
// was in -- the whole point is not making them guess that first).
// Exported (with eventMatchesQuery below) so the global Find button
// (components/FindButton.js, 2026-09-22) renders results identically to
// Calendar's own inline search instead of a second, drifting copy.
export function SearchResultsList({ query, results, onEventTap }) {
  if (query.trim().length < 2) {
    return (
      <div style={{ padding: "24px 16px", textAlign: "center", color: "var(--text-dim)", fontSize: 13 }}>
        Type at least 2 characters to search
      </div>
    )
  }
  if (results.length === 0) {
    return (
      <div style={{ padding: "24px 16px", textAlign: "center", color: "var(--text-dim)" }}>
        <div style={{ fontSize: 28, marginBottom: 6 }}>🔍</div>
        <div style={{ fontSize: 14, fontWeight: 600 }}>No events found</div>
        <div style={{ fontSize: 13, marginTop: 4 }}>Try a different word, or check back closer to the date.</div>
      </div>
    )
  }

  const byDate = {}
  for (const ev of results) {
    if (!byDate[ev.event_date]) byDate[ev.event_date] = []
    byDate[ev.event_date].push(ev)
  }

  return (
    <div style={{ padding: "0 16px 16px" }}>
      <div style={{ fontSize: 13, color: "var(--text-dim)", padding: "10px 0 6px" }}>
        {results.length} matching event{results.length === 1 ? "" : "s"}
      </div>
      {Object.entries(byDate)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([dateStr, evs]) => (
          <div key={dateStr} style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-dim)", marginBottom: 5, paddingBottom: 3, borderBottom: "1px solid var(--border)" }}>
              {fmtShortDate(localDate(dateStr))}
            </div>
            {evs.map(ev => <EventChip key={ev.id} event={ev} onTap={onEventTap} />)}
          </div>
        ))}
    </div>
  )
}

export function eventMatchesQuery(ev, words) {
  const haystack = `${ev.title || ""} ${ev.description || ""} ${eventLabel(ev) || ""}`.toLowerCase()
  return words.every(w => haystack.includes(w))
}

// ── CalendarView (main export) ────────────────────────────────────────────────
export default function CalendarView({ events = [], onEventTap, defaultView = "week" }) {
  const [view, setView] = useState(defaultView)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const searchInputRef = useRef(null)
  // "space" only joins the default set while Book a Space is actually live
  // (Iain, 2026-09-05: "remove spaces from calendar - unless I am missing
  // something, it should at least be hidden as part of the Spaces function
  // that is not active"). SPACE_BOOKINGS_ENABLED=false since 2026-08-25 --
  // the Home tile was already gated on it, but the 2026-08-23 Calendar pill
  // (BUG-011) was deliberately left untouched at the time; this closes that
  // gap so Calendar matches Home. Flip SPACE_BOOKINGS_ENABLED back to `true`
  // to restore both together.
  const defaultActiveHubs = SPACE_BOOKINGS_ENABLED
    ? ["movie", "club", "social", "space", "special"]
    : ["movie", "club", "social", "special"]
  // Persisted across visits (Iain, 2026-09-05: "when user applies filters,
  // those filters should be preserved until user changes them") -- lazy
  // initializers so the very first render already reflects a saved choice
  // instead of flashing the defaults for one frame. See lib/calendarFilterPrefs.js.
  const [activeHubs, setActiveHubs] = useState(() =>
    loadFilterPrefs(FILTER_STORAGE_KEY)?.activeHubs || defaultActiveHubs
  )
  // Club filter: 'all' | 'mine' | 'hide' | a specific club id (Iain 2026-07-18).
  const [clubScope, setClubScope] = useState(() =>
    loadFilterPrefs(FILTER_STORAGE_KEY)?.clubScope || "all"
  )
  // Transport (2026-12-10) has its own on/off, stored separately and on by
  // default, so residents with saved filters from before it existed still
  // see their trips.
  const [showTransport, setShowTransport] = useState(() =>
    loadFilterPrefs(FILTER_STORAGE_KEY)?.hideTransport !== true
  )
  useEffect(() => {
    saveFilterPrefs(FILTER_STORAGE_KEY, { activeHubs, clubScope, hideTransport: !showTransport })
  }, [activeHubs, clubScope, showTransport])
  const hasTrips = useMemo(() => events.some(ev => ev.is_trip), [events])
  const { myClubIds } = useMyClubs()
  const clubsInView = useMemo(() => {
    const seen = new Map()
    for (const ev of events) if (ev.club_id && ev.club) seen.set(ev.club_id, ev.club)
    return [...seen.values()].sort((a, b) => (a.name || "").localeCompare(b.name || ""))
  }, [events])
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  // Week view: 7 days from today
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(today, i)), [])

  // 4-week view: 28 days starting from Monday of the current week
  const monday = useMemo(() => getMondayOf(today), [])
  const month4Days = useMemo(() => Array.from({ length: 28 }, (_, i) => addDays(monday, i)), [monday])

  const filteredEvents = useMemo(() => events.filter(ev => {
    if (ev.is_trip) return showTransport
    const key = hubKeyOf(ev)
    if (key === "space" && !SPACE_BOOKINGS_ENABLED) return false
    if (!activeHubs.includes(key)) return false
    if (key === "club") {
      if (clubScope === "hide") return false
      if (clubScope === "mine" && !myClubIds.has(ev.club_id)) return false
      if (clubScope !== "all" && clubScope !== "mine" && ev.club_id !== clubScope) return false
    }
    return true
  }), [events, activeHubs, clubScope, myClubIds, showTransport])

  const eventsByDate = useMemo(() => {
    const map = {}
    for (const ev of filteredEvents) {
      if (!map[ev.event_date]) map[ev.event_date] = []
      map[ev.event_date].push(ev)
    }
    return map
  }, [filteredEvents])

  // Search ignores the hub filter pills entirely -- see SearchResultsList's
  // comment above for why -- but still only sees what's already loaded (the
  // parent page's 90-day window), same as every other Calendar view.
  const searchResults = useMemo(() => {
    const words = searchQuery.trim().toLowerCase().split(/\s+/).filter(Boolean)
    if (words.length === 0) return []
    return events
      .filter(ev => eventMatchesQuery(ev, words))
      .sort((a, b) => a.event_date.localeCompare(b.event_date) || (a.event_time || "").localeCompare(b.event_time || ""))
  }, [events, searchQuery])

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus()
  }, [searchOpen])

  function closeSearch() {
    setSearchOpen(false)
    setSearchQuery("")
  }

  const viewBtns = [
    { id: "week",  label: "Week"    },
    { id: "4week", label: "4 Weeks" },
    { id: "month", label: "Month"   },
  ]

  return (
    <div>
      {/* View toggle + hub filters -- stuck together as one unit just below the
          app's own sticky header (Iain, 2026-07-26: these were scrolling off
          with the rest of the page, so switching view or filters mid-scroll
          meant scrolling all the way back up first). 54px roughly matches the
          sub-page Header's rendered height (components/Header.js: 30px logo +
          0.45rem vertical padding + 3px border) -- close enough that there's
          no visible gap or overlap under either the authenticated /calendar
          page's shared Header or the public /cal page's own minimal header. */}
      <div style={{ position: "sticky", top: 54, zIndex: 40, background: "var(--bg)" }}>
      {/* View toggle */}
      <div style={{ display: "flex", gap: 6, padding: "12px 16px", borderBottom: "1px solid var(--border)" }}>
        {viewBtns.map(btn => (
          <button
            key={btn.id}
            onClick={() => setView(btn.id)}
            style={{
              flex: 1,
              padding: "8px 0",
              background: view === btn.id ? "var(--amber)" : "var(--surface2)",
              color: view === btn.id ? "#fff" : "var(--text-dim)",
              border: "none",
              borderRadius: 10,
              fontSize: 14,
              fontWeight: 600,
              cursor: "pointer",
              transition: "all 0.15s",
            }}
          >{btn.label}</button>
        ))}
      </div>

      {/* Hub filters — tap to toggle. Reordered so anything switched OFF
          slides to the right of anything still ON (Iain, 2026-09-05: "A
          filter that is turned off ... should slide to the right of
          filters left ON"); Array.sort is stable, so ties keep their
          original left-to-right order -- see lib/calendarFilterPrefs.js's
          sortByOnState. Groups & Clubs only counts as "off" once fully
          hidden (clubScope === "hide") -- scoping to My Groups & Clubs or
          one specific club still filters, it doesn't exclude the area, so
          it stays put among the ON pills. */}
      <div style={{ display: "flex", gap: 8, padding: "8px 16px", overflowX: "auto", borderBottom: "1px solid var(--border)" }}>
        {sortByOnState(
          [
            { key: "movie",    type: "hub", label: "Show Time", Icon: MoviesIcon },
            { key: "social",   type: "hub", label: "Social Hive", Icon: SocialIcon },
            ...(SPACE_BOOKINGS_ENABLED ? [{ key: "space", type: "hub", label: "Spaces", Icon: SpaceIcon }] : []),
            { key: "special",  type: "hub", label: "Special Events", Icon: SpecialEventsIcon },
            { key: "club",     type: "club" },
            ...(hasTrips ? [{ key: "transport", type: "transport", label: "Transport", Icon: CarIcon }] : []),
          ],
          def => def.type === "club" ? clubScope !== "hide" : def.type === "transport" ? showTransport : activeHubs.includes(def.key)
        ).map(def => {
          if (def.type === "club") {
            // Club scope IS the clubs filter: All / My clubs / a specific
            // club / Hide (Iain 2026-07-19). Always purple; the standalone
            // "Clubs" toggle pill was removed as redundant. Custom button +
            // popover menu, NOT a native <select> (Iain 2026-07-27: a
            // native select's text rendered visibly larger than the
            // Movies/Social pills on iOS Safari no matter what inline
            // fontSize was set -- platform-enforced minimum form-control
            // font size overriding CSS). Always rendered, not gated on
            // clubsInView/myClubIds.size (Iain, 2026-09-05: "there should
            // be an option in Groups/Clubs to select NONE" -- the "Hide
            // Groups & Clubs" option already existed inside this dropdown,
            // but the dropdown itself only rendered when the current view
            // already had a club event or the viewer had joined one, so on
            // a quiet week the control -- Hide included -- was completely
            // unreachable, not just hard to find).
            return (
              <ClubScopeDropdown
                key="club"
                clubScope={clubScope}
                setClubScope={setClubScope}
                clubsInView={clubsInView}
              />
            )
          }
          if (def.type === "transport") {
            // Only shown when the viewer has a trip in view (2026-12-10).
            const on = showTransport
            return (
              <button
                key="transport"
                onClick={() => setShowTransport(v => !v)}
                style={{
                  display: "flex", alignItems: "center", gap: 5, flexShrink: 0,
                  padding: "4px 10px", borderRadius: 20,
                  border: `1px solid ${on ? TRANSPORT_HEX : "var(--border)"}`,
                  backgroundImage: on ? TRANSPORT_STRIPES : "none",
                  backgroundColor: on ? "var(--surface)" : "var(--surface2)",
                  cursor: "pointer", fontFamily: "inherit",
                  opacity: on ? 1 : 0.55, transition: "all 0.15s",
                }}
              >
                <span style={{ display: "flex", color: on ? TRANSPORT_HEX : "var(--text-dim)", flexShrink: 0 }}><CarIcon size={14} /></span>
                <span style={{ fontSize: 12, fontWeight: 600, color: on ? TRANSPORT_HEX : "var(--text-dim)" }}>Transport</span>
              </button>
            )
          }
          const { key, label, Icon } = def
          const on = activeHubs.includes(key)
          const colour = HUB_COLOURS[key] || "var(--amber)"
          return (
            <button
              key={key}
              onClick={() => setActiveHubs(prev =>
                prev.includes(key) ? prev.filter(h => h !== key) : [...prev, key]
              )}
              style={{
                display: "flex", alignItems: "center", gap: 5, flexShrink: 0,
                padding: "4px 10px", borderRadius: 20,
                border: `1px solid ${on ? colour : "var(--border)"}`,
                background: on ? colour + "20" : "var(--surface2)",
                cursor: "pointer", fontFamily: "inherit",
                opacity: on ? 1 : 0.55,
                transition: "all 0.15s",
              }}
            >
              <span style={{ display: "flex", color: on ? colour : "var(--text-dim)", flexShrink: 0 }}>
                <Icon size={14} />
              </span>
              <span style={{ fontSize: 12, fontWeight: 600, color: on ? colour : "var(--text-dim)" }}>{label}</span>
            </button>
          )
        })}

        {/* Find an event -- searches title/description across EVERY hub,
            ignoring the filter pills above, so a resident doesn't need to
            know which hub something lives in before they can find it (Iain,
            2026-09-22). Deliberately a toggle appended to this existing
            pill row rather than a new persistent search bar or a header
            icon -- costs no extra vertical space until someone actually
            wants it. */}
        <button
          onClick={() => searchOpen ? closeSearch() : setSearchOpen(true)}
          style={{
            display: "flex", alignItems: "center", gap: 5, flexShrink: 0,
            padding: "4px 10px", borderRadius: 20,
            border: `1px solid ${searchOpen ? "var(--amber)" : "var(--border)"}`,
            background: searchOpen ? "var(--amber)" + "20" : "var(--surface2)",
            cursor: "pointer", fontFamily: "inherit",
            transition: "all 0.15s",
          }}
        >
          <span style={{ fontSize: 13 }}>🔍</span>
          <span style={{ fontSize: 12, fontWeight: 600, color: searchOpen ? "var(--amber-dark)" : "var(--text-dim)" }}>Find</span>
        </button>
      </div>

      {searchOpen && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 16px", borderBottom: "1px solid var(--border)" }}>
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search event names and descriptions…"
            style={{
              flex: 1, padding: "0.6rem 0.9rem", borderRadius: 10,
              border: "1px solid var(--border)", background: "var(--surface)",
              color: "var(--text)", fontSize: "0.9rem", fontFamily: "inherit",
              boxSizing: "border-box",
            }}
          />
          <button
            onClick={closeSearch}
            aria-label="Close search"
            style={{
              flexShrink: 0, background: "var(--surface2)", border: "1px solid var(--border)",
              borderRadius: 10, padding: "0.6rem 0.8rem", fontSize: 13, fontWeight: 600,
              color: "var(--text-dim)", cursor: "pointer",
            }}
          >Cancel</button>
        </div>
      )}
      </div>

      {searchOpen ? (
        <SearchResultsList query={searchQuery} results={searchResults} onEventTap={onEventTap} />
      ) : (
        <>
          {view === "week"  && <WeekView     days={weekDays}   eventsByDate={eventsByDate} onEventTap={onEventTap} />}
          {view === "4week" && <FourWeekView days={month4Days} eventsByDate={eventsByDate} onEventTap={onEventTap} />}
          {view === "month" && <MonthView    events={filteredEvents}   onEventTap={onEventTap} />}
        </>
      )}
    </div>
  )
}
