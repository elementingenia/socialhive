"use client"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase"
import { UserProvider, useUser } from "@/lib/UserContext"
import { UIProvider, useUI } from "@/lib/UIContext"
import BottomNav from "@/components/BottomNav"
import Header from "@/components/Header"
import ProfileSlideOver from "@/components/ProfileSlideOver"
import PinModal from "@/components/PinModal"
import NotificationsDrawer from "@/components/NotificationsDrawer"
import FindButton from "@/components/FindButton"
import AskButton from "@/components/AskButton"
import TodayPopup from "@/components/TodayPopup"
import FestiveFireworks from "@/components/FestiveFireworks"
import { loginHref } from "@/lib/safeNext"
import { authedFetch } from "@/lib/getAuthToken"

const INACTIVITY_DAYS = 14
const INACTIVITY_MS   = INACTIVITY_DAYS * 24 * 60 * 60 * 1000
const POST_REG_KEY    = "shive_profile_nudge_dismissed"  // sessionStorage key
const POST_REG_PERM   = "shive_profile_nudge_permanent"   // localStorage  key

// Inner layout — has access to UserContext and UIContext
function InnerLayout({ children }) {
  const { member, refreshUser } = useUser()
  const { profileOpen, openProfile, closeProfile, pinModalOpen, closePinModal, notifOpen, closeNotif } = useUI()
  const [showNudge, setShowNudge] = useState(false)
  const [savedToast, setSavedToast] = useState(false)

  // Post-registration profile nudge: show once if email is unset and not permanently dismissed
  useEffect(() => {
    if (!member) return
    const permanent  = localStorage.getItem(POST_REG_PERM)
    const sessionDis = sessionStorage.getItem(POST_REG_KEY)
    if (!permanent && !sessionDis && !member.email) {
      // Small delay so page settles first
      const t = setTimeout(() => setShowNudge(true), 1200)
      return () => clearTimeout(t)
    }
  }, [member])

  function dismissNudge() {
    sessionStorage.setItem(POST_REG_KEY, "1")
    setShowNudge(false)
  }

  function dismissNudgePermanent() {
    try { localStorage.setItem(POST_REG_PERM, "1") } catch {}
    setShowNudge(false)
  }

  function openProfileFromNudge() {
    dismissNudge()
    openProfile()
  }

  return (
    <div style={{ paddingBottom: "calc(70px + env(safe-area-inset-bottom, 0px))" }}>
      <Header />
      {children}
      <BottomNav />

      <ProfileSlideOver
        open={profileOpen}
        onClose={closeProfile}
        onSaved={() => {
          setSavedToast(true)
          setTimeout(() => setSavedToast(false), 3000)
        }}
      />

      <PinModal open={pinModalOpen} onClose={closePinModal} />
      <NotificationsDrawer />
      {/* Persistent global "Find an event" button — visible on every
          authenticated page (Iain, 2026-09-22), not just inside Calendar's
          own filter row. See components/FindButton.js. */}
      <FindButton />
      {/* Ask a question, just above Find (Iain, 2026-10-10). */}
      <AskButton />
      {/* "It's today" popup for events you're booked on (Iain, 2027-01-01). */}
      <TodayPopup />
      {/* New Year fireworks (Iain, 2026-12-31): once per resident per device,
          1-7 January only. Rules: lib/festiveGreeting.js. */}
      <FestiveFireworks />

      {savedToast && (
        <div style={{
          position: "fixed", bottom: 90, left: "50%", transform: "translateX(-50%)",
          background: "var(--teal)", color: "#fff", borderRadius: "10px",
          padding: "0.65rem 1.4rem", fontSize: "0.88rem", fontWeight: 600,
          zIndex: 400, boxShadow: "0 4px 16px rgba(0,0,0,0.2)", whiteSpace: "nowrap",
        }}>
          ✓ Profile saved
        </div>
      )}

      {/* Post-registration profile nudge */}
      {showNudge && (
        <>
          <div
            onClick={dismissNudge}
            style={{
              position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)",
              zIndex: 300, backdropFilter: "blur(2px)",
            }}
          />
          <div style={{
            position: "fixed", bottom: 90, left: "50%", transform: "translateX(-50%)",
            width: "min(360px, calc(100vw - 2rem))",
            background: "var(--surface)", borderRadius: "16px",
            padding: "1.5rem 1.25rem", zIndex: 301,
            boxShadow: "0 8px 32px rgba(0,0,0,0.22)",
            textAlign: "center",
          }}>
            <div style={{ fontSize: "2rem", marginBottom: "0.5rem" }}>👋</div>
            <div style={{ fontWeight: 700, fontSize: "1rem", color: "var(--text)", marginBottom: "0.4rem" }}>
              Personalise your profile
            </div>
            <div style={{ fontSize: "0.85rem", color: "var(--text-dim)", marginBottom: "1.25rem", lineHeight: 1.5 }}>
              Add your house number, choose an avatar, and set your preferences — it only takes a moment.
            </div>
            <button
              onClick={openProfileFromNudge}
              style={{
                width: "100%", padding: "0.8rem",
                background: "var(--teal)", color: "#fff",
                border: "none", borderRadius: "10px",
                fontSize: "0.95rem", fontWeight: 700, fontFamily: "inherit",
                cursor: "pointer", marginBottom: "0.6rem",
              }}
            >Set up my profile</button>
            <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center" }}>
              <button
                onClick={dismissNudge}
                style={{
                  background: "none", border: "none", cursor: "pointer",
                  fontSize: "0.82rem", color: "var(--text-dim)", fontFamily: "inherit",
                }}
              >Maybe later</button>
              <span style={{ color: "var(--border)", fontSize: "0.82rem" }}>·</span>
              <button
                onClick={dismissNudgePermanent}
                style={{
                  background: "none", border: "none", cursor: "pointer",
                  fontSize: "0.82rem", color: "var(--text-dim)", fontFamily: "inherit",
                }}
              >Don't show again</button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export default function AppLayout({ children }) {
  const router  = useRouter()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    async function init() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        // Event Deep Linking (decision 4, Iain 2026-09-13): a logged-out
        // visitor following a shared ?event=/&sb= link must land on a
        // read-only view of that event/booking, not a dead-end login page
        // that loses the link entirely -- "they CAN see the event (read-
        // only)... same behaviour as this app's existing public calendar
        // (/cal)". /cal is the one route in the app that already renders
        // EventSlideOut/etc for an anonymous visitor, so every hub's own
        // ?event=/&sb= deep link is redirected there instead of /login,
        // carrying the same param through, rather than inventing a second
        // anonymous-visitor surface per hub.
        //
        // Return-to-event (Iain, 2026-10-03): the page they were trying to
        // reach travels along as `next`, so signing in from /cal or /login
        // brings them back here instead of dumping them on /home.
        const params = new URLSearchParams(window.location.search)
        const evId = params.get("event")
        const sbId = params.get("sb")
        const here = window.location.pathname + window.location.search
        const next = encodeURIComponent(here)
        if (evId) { router.replace(`/cal?event=${encodeURIComponent(evId)}&next=${next}`); return }
        if (sbId) { router.replace(`/cal?sb=${encodeURIComponent(sbId)}&next=${next}`); return }
        router.replace(loginHref(here))
        return
      }

      const { data: member } = await supabase
        .from("members")
        .select("id, last_active_at")
        .eq("auth_id", session.user.id)
        .single()

      if (member) {
        const lastActive = member.last_active_at ? new Date(member.last_active_at) : null
        const now = new Date()
        if (lastActive && now - lastActive > INACTIVITY_MS) {
          // Local only -- an inactive old device must not sign the resident out everywhere.
          await supabase.auth.signOut({ scope: "local" })
          router.replace(loginHref(window.location.pathname + window.location.search, { reason: "inactive" }))
          return
        }
        const fiveMin = 5 * 60 * 1000
        if (!lastActive || now - lastActive > fiveMin) {
          // Server route, not a browser write: members has no self-update
          // RLS policy, so a browser update silently did nothing for every
          // non-admin (BUG-086). Fire-and-forget -- never block page load.
          authedFetch("/api/auth/heartbeat", { method: "POST" }).catch(() => {})
        }
      }

      setReady(true)
    }

    init()

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      if (!session) router.replace("/login")
    })
    return () => subscription.unsubscribe()
  }, [router])

  if (!ready) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100dvh" }}>
      <div className="spinner" />
    </div>
  )

  return (
    <UserProvider>
      <UIProvider>
        <InnerLayout>{children}</InnerLayout>
      </UIProvider>
    </UserProvider>
  )
}
