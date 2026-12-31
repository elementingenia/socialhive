"use client"
import { createContext, useContext, useState, useCallback, useEffect } from "react"
import { getAuthToken } from "@/lib/getAuthToken"
import { syncAppBadge } from "@/lib/appBadge"

// How often to poll for new notifications while the app is open. The badge
// otherwise only ever refreshed once, on first page load — a notification
// arriving mid-session (e.g. a waitlist promotion) wouldn't show until the
// user reloaded. No realtime infra needed for this cadence.
//
// 2026-10-12: was 60s and ran even with the app in a background tab or on a
// locked phone. Those two badge checks were ~75% of the app's Vercel CPU and
// pushed it past the free-tier limit. Now: every 5 minutes, only while the
// app is on screen, plus an immediate check the moment it comes back on
// screen (throttled so quick tab-switching doesn't fire a burst).
const NOTIF_POLL_MS = 5 * 60_000
const RESUME_MIN_GAP_MS = 30_000

const UIContext = createContext({
  profileOpen: false, openProfile: () => {}, closeProfile: () => {},
  pinModalOpen: false, openPinModal: () => {}, closePinModal: () => {},
  notifOpen: false, openNotif: () => {}, closeNotif: () => {},
  notifCount: 0, setNotifCount: () => {}, refreshNotifCount: () => {}, todayCount: 0,
  questionCount: 0, refreshQuestionCount: () => {},
})

export function UIProvider({ children }) {
  const [profileOpen,  setProfileOpen]  = useState(false)
  const [pinModalOpen, setPinModalOpen] = useState(false)
  const [notifOpen,    setNotifOpen]    = useState(false)
  const [notifCount,   setNotifCount]   = useState(0)
  const [todayCount,   setTodayCount]   = useState(0) // "It's today" popups waiting (TodayPopup)
  const [questionCount, setQuestionCount] = useState(0)

  // Uses getAuthToken() (proactive expiry check + refresh), not the plain
  // authedFetch() every user-initiated action in this app uses -- authedFetch
  // hard-redirects to /login on a persistent 401, which is the right call
  // for something the resident explicitly tapped, but wrong for a silent
  // background badge poll: it would yank someone away from whatever they're
  // doing over a background request they never asked for. This still gets
  // the same proactive-refresh benefit without that side effect.
  const refreshNotifCount = useCallback(async () => {
    const token = await getAuthToken()
    if (!token) return
    const res = await fetch('/api/notifications?count=1', {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!res.ok) return
    const d = await res.json()
    const count = d?.count || 0
    setNotifCount(count)
    setTodayCount(d?.today || 0)
    // Keep the phone's home-screen badge in step with the bell (BUG-097).
    // Only from a real server count, never the initial 0 default.
    syncAppBadge(count)
  }, [])

  // Same background-safe pattern as the notif badge: the "Questions" header
  // badge counts questions needing my attention (as answerer + unseen answers
  // as asker), polled so it updates mid-session without a reload.
  const refreshQuestionCount = useCallback(async () => {
    const token = await getAuthToken()
    if (!token) return
    const res = await fetch('/api/questions?count=1', { headers: { Authorization: `Bearer ${token}` } })
    if (!res.ok) return
    const d = await res.json()
    setQuestionCount(d?.count || 0)
  }, [])

  // Bug found 2026-07-15 (Iain: manually sent himself a book-return
  // reminder, saw no badge even after logging out and back in): this effect
  // only ever set up the 60s poll interval -- it never called
  // refreshNotifCount() once up front. A brand-new page load (or a fresh
  // login) sat on the initial notifCount=0 default for a full minute before
  // the first real check ever ran, so anything that arrived just before or
  // during that first minute simply wasn't reflected yet.
  useEffect(() => {
    let lastRun = 0
    const run = () => {
      lastRun = Date.now()
      refreshNotifCount()
      refreshQuestionCount()
    }
    const onScreen = () => typeof document === "undefined" || document.visibilityState === "visible"

    run()
    const interval = setInterval(() => { if (onScreen()) run() }, NOTIF_POLL_MS)
    const onVisible = () => {
      if (onScreen() && Date.now() - lastRun >= RESUME_MIN_GAP_MS) run()
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      clearInterval(interval)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [refreshNotifCount, refreshQuestionCount])

  return (
    <UIContext.Provider value={{
      profileOpen,  openProfile:  () => setProfileOpen(true),  closeProfile:  () => setProfileOpen(false),
      pinModalOpen, openPinModal: () => setPinModalOpen(true), closePinModal: () => setPinModalOpen(false),
      notifOpen,    openNotif:    () => setNotifOpen(true),    closeNotif:    () => setNotifOpen(false),
      notifCount, setNotifCount, refreshNotifCount, todayCount,
      questionCount, refreshQuestionCount,
    }}>
      {children}
    </UIContext.Provider>
  )
}

export const useUI = () => useContext(UIContext)
