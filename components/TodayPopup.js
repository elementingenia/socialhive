"use client"
// "It's today" popup (Iain, 2027-01-01): residents book and then forget, so on
// the day of an event they're booked on, the app says so as soon as it's opened.
//
// It is the on-screen face of the event_today notification, not a separate
// thing: it shows while that notification is unread, answering it marks the
// notification read (so it won't come back on their other devices), and
// ticking the notification off in the bell means it never shows.
//
// No close button or tap-outside on purpose: the answer is the point. Fed by
// the header badge's own check (UIContext todayCount), so no extra polling.
// Rules: lib/eventReminders.js and /api/notifications/today.
import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { authedFetch, getAuthToken } from "@/lib/getAuthToken"
import { useUI } from "@/lib/UIContext"
import { fmtTime12 } from "@/lib/transport"

const button = {
  width: "100%", minHeight: 52, padding: "0.75rem 1rem", borderRadius: 12,
  fontSize: "1.1rem", fontWeight: 700, fontFamily: "inherit", cursor: "pointer",
}

export default function TodayPopup() {
  const { todayCount, refreshNotifCount } = useUI()
  const router = useRouter()
  const [items, setItems] = useState([])
  const [askOwner, setAskOwner] = useState(null) // event_id: named seat, "I can't make it" tapped
  const answered = useRef(new Set())             // don't re-show while the save is on its way
  const paused = useRef(false)                   // gone to cancel: leave them be until the app is next opened
  const box = useRef(null)

  const load = useCallback(async () => {
    if (paused.current || document.visibilityState !== "visible") return
    try {
      // Not authedFetch: this runs unasked, and must never bounce someone to
      // the sign-in page (same reasoning as the badge check in UIContext).
      const token = await getAuthToken()
      if (!token) return
      const res = await fetch("/api/notifications/today", { headers: { Authorization: `Bearer ${token}` } })
      if (!res.ok) return
      const list = await res.json()
      if (Array.isArray(list)) setItems(list.filter(i => !answered.current.has(i.event_id)))
    } catch {}
  }, [])

  // Also re-runs at 0, so one ticked off on another device goes away here.
  useEffect(() => { if (todayCount > 0) load(); else setItems([]) }, [todayCount, load])

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== "visible") return
      paused.current = false
      if (todayCount > 0) load()
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => document.removeEventListener("visibilitychange", onVisible)
  }, [todayCount, load])

  const open = items.length > 0
  useEffect(() => {
    if (!open) return
    const before = document.activeElement
    // The New Year greeting sits on top and has the keyboard until it's closed.
    if (!document.querySelector('[data-testid="festive-greeting"]')) box.current?.focus({ preventScroll: true })
    return () => { if (before?.isConnected) before.focus?.({ preventScroll: true }) }
  }, [open])

  if (!open) return null

  async function answer(item) {
    answered.current.add(item.event_id)
    setItems(prev => prev.filter(i => i.event_id !== item.event_id))
    setAskOwner(null)
    box.current?.focus({ preventScroll: true }) // the button just pressed is about to go
    try {
      const res = await authedFetch("/api/notifications", {
        method: "PATCH", keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: item.ids }),
      })
      // Didn't save (e.g. no signal): let it ask again next time they open the app.
      if (!res.ok) answered.current.delete(item.event_id)
    } catch { answered.current.delete(item.event_id) }
    refreshNotifCount().catch(() => {})
  }

  async function cantMakeIt(item) {
    if (item.bookedBy) { setAskOwner(item.event_id); box.current?.focus({ preventScroll: true }); return }
    const saving = answer(item)
    if (!item.link) return
    paused.current = true
    setItems([])
    // Hub pages open ?event= when they load, so if we're already on that page
    // it has to be a fresh load -- once the answer has been saved.
    if (window.location.pathname === item.link.split("?")[0]) { await saving; window.location.assign(item.link) }
    else router.push(item.link)
  }

  const onKeyDown = (e) => {
    if (e.key !== "Tab") return
    const all = [...box.current.querySelectorAll("button")]
    const last = all[all.length - 1]
    const at = document.activeElement
    if (e.shiftKey && (at === all[0] || at === box.current)) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && at === last) { e.preventDefault(); all[0].focus() }
  }

  return (
    <div style={{
      position: "fixed", top: 0, right: 0, bottom: 0, left: 0, zIndex: 600, background: "rgba(0,0,0,0.6)",
      display: "flex", overflowY: "auto", padding: "1rem",
    }}>
      <div
        ref={box} role="dialog" aria-modal="true" aria-labelledby="today-popup-title"
        tabIndex={-1} onKeyDown={onKeyDown} data-testid="today-popup"
        style={{
          margin: "auto", width: "100%", maxWidth: 420, background: "var(--surface)", color: "var(--text)",
          borderRadius: 18, borderTop: "6px solid var(--amber)", padding: "1.4rem 1.25rem",
          boxShadow: "0 12px 40px rgba(0,0,0,0.3)", outline: "none", boxSizing: "border-box",
        }}
      >
        <div id="today-popup-title" style={{ fontSize: "1.6rem", fontWeight: 800, textAlign: "center" }}>
          <span aria-hidden="true">⏰ </span>It&apos;s today!
        </div>
        <div style={{ fontSize: "1.05rem", textAlign: "center", color: "var(--text-dim)", marginTop: 4 }}>
          You&apos;re booked in for:
        </div>
        {items.map((item, i) => (
          <div key={item.event_id} style={{
            marginTop: i ? "1.4rem" : "1rem", paddingTop: i ? "1.4rem" : 0,
            borderTop: i ? "1px solid var(--border)" : "none",
          }}>
            <div style={{ textAlign: "center", overflowWrap: "anywhere" }}>
              <div style={{ fontSize: "1.3rem", fontWeight: 800, lineHeight: 1.25 }}>{item.title || "Your event"}</div>
              {item.time && <div style={{ fontSize: "1.2rem", fontWeight: 700, marginTop: 6 }}>{fmtTime12(item.time)}</div>}
              {item.location && <div style={{ fontSize: "1.05rem", marginTop: 2, whiteSpace: "pre-line" }}>{item.location}</div>}
            </div>
            {askOwner === item.event_id ? (
              <div style={{ marginTop: "1rem" }}>
                <div role="status" style={{ fontSize: "1.05rem", lineHeight: 1.45, marginBottom: "0.9rem", textAlign: "center" }}>
                  Your seat was booked by <strong>{item.bookedBy}</strong>. Please let them know, so they can give it to someone else.
                </div>
                <button onClick={() => answer(item)} style={{ ...button, border: "none", background: "#0f766e", color: "#fff" }}>OK</button>
              </div>
            ) : (
              <div style={{ marginTop: "1rem", display: "grid", gap: "0.6rem" }}>
                <button onClick={() => answer(item)} style={{ ...button, border: "none", background: "#0f766e", color: "#fff" }}>I&apos;ll be there</button>
                <button onClick={() => cantMakeIt(item)} style={{ ...button, border: "2px solid var(--text-dim)", background: "var(--surface)", color: "var(--text)" }}>I can&apos;t make it</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
