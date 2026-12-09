"use client"
// Transport Needs (Iain, 2026-12-10,
// Element_Happenings_Transport_Needs_Scope_Answered). Every request still
// looking for a driver, soonest first, each shown like an event tile with
// the requester's picture. Helpers join here ("Happy to drive sometimes")
// and can pause alerts while they're away.
import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { authedFetch } from "@/lib/getAuthToken"
import { useUser } from "@/lib/UserContext"
import FollowHubButton from "@/components/FollowHubButton"
import { TripCard, TripSheet, RequestWizard, primaryButton, inputStyle, Note, COLOUR } from "@/components/TransportUI"
import { HELPERS_HUB_TYPE, TRANSPORT_HEX, shortDate } from "@/lib/transport"
import { sydneyTodayStr } from "@/lib/date"

export default function TransportPage() {
  const router = useRouter()
  const { isAdmin } = useUser()
  const [data, setData] = useState(null) // null = loading
  const [loadErr, setLoadErr] = useState("")
  const [openId, setOpenId] = useState(null)
  const [asking, setAsking] = useState(false)
  const [awayOpen, setAwayOpen] = useState(false)
  const [awayDate, setAwayDate] = useState("")
  const [awayBusy, setAwayBusy] = useState(false)
  const [awayErr, setAwayErr] = useState("")

  const load = useCallback(async () => {
    setLoadErr("")
    try {
      const res = await authedFetch("/api/transport")
      const d = await res.json().catch(() => ({}))
      if (!res.ok) { setLoadErr(d.error || "Couldn't load Transport Needs."); setData({ requests: [] }); return }
      setData(d)
    } catch { setLoadErr("Could not reach the server. Please try again."); setData({ requests: [] }) }
  }, [])
  useEffect(() => { load() }, [load])

  // ?request=<id> opens that request (from a notification).
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("request")
    if (id) setOpenId(id)
  }, [])

  async function saveAway(until) {
    setAwayBusy(true); setAwayErr("")
    try {
      const res = await authedFetch("/api/transport", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "away", until }),
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(d.error || "Couldn't save that.")
      setAwayOpen(false); setAwayDate("")
      await load()
    } catch (err) { setAwayErr(err.message) } finally { setAwayBusy(false) }
  }

  if (data && data.canUse === false) {
    return (
      <div style={{ padding: "1.25rem 1rem 6rem", maxWidth: 680, margin: "0 auto" }}>
        <Note>Transport Needs isn&apos;t switched on yet.</Note>
        <button type="button" onClick={() => router.push("/home")} style={primaryButton(false)}>Back to Home</button>
      </div>
    )
  }

  const me = data?.me
  const awayUntil = me?.away_until && me.away_until >= sydneyTodayStr() ? me.away_until : null

  return (
    <div style={{ padding: "1rem 1rem 6rem", maxWidth: 680, margin: "0 auto" }}>
      {data?.mode === "admins" && isAdmin && (
        <div style={{ background: "var(--amber-light)", borderRadius: 10, padding: "0.6rem 0.8rem", fontSize: "0.85rem", marginBottom: "0.9rem" }}>
          Trial: only admins can see Transport Needs. Change this in Admin › Occasional Activities.
        </div>
      )}

      <p style={{ fontSize: "0.92rem", color: "var(--text)", margin: "0 0 0.75rem", lineHeight: 1.45 }}>
        Need a lift to the airport, a doctor or the station? Ask here. Neighbours who are happy to drive are told and can offer.
      </p>

      <button type="button" onClick={() => setAsking(true)} style={{ ...primaryButton(false), marginBottom: "1rem" }}>+ Ask for a lift</button>

      {me && (
        <div style={{ border: "1px solid var(--border)", borderRadius: 14, padding: "0.8rem 0.9rem", marginBottom: "1rem", background: "var(--surface)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <FollowHubButton hubType={HELPERS_HUB_TYPE} colour={TRANSPORT_HEX} label="Happy to drive sometimes" />
            <span style={{ fontSize: "0.8rem", color: "var(--text-dim)" }}>
              {data.helper_count} {data.helper_count === 1 ? "neighbour has" : "neighbours have"} offered to drive
            </span>
          </div>
          <div style={{ fontSize: "0.82rem", color: "var(--text-dim)", marginTop: 6, lineHeight: 1.4 }}>
            Join to be told when someone needs a lift. You only drive when you say you can.
          </div>
          {me.is_helper && (
            <div style={{ marginTop: 8 }}>
              {awayUntil ? (
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: "0.88rem" }}>
                  <span>Alerts paused until <strong>{shortDate(awayUntil)}</strong>.</span>
                  <button type="button" disabled={awayBusy} onClick={() => saveAway(null)} style={{ background: "none", border: "none", padding: 0, color: COLOUR, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", fontSize: "inherit", textDecoration: "underline" }}>Turn alerts back on</button>
                </div>
              ) : awayOpen ? (
                <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                  <label htmlFor="tn-away" style={{ fontSize: "0.85rem", fontWeight: 700 }}>Pause alerts until</label>
                  <input id="tn-away" type="date" min={sydneyTodayStr()} value={awayDate} onChange={e => setAwayDate(e.target.value)} style={{ ...inputStyle, width: "auto", padding: "0.5rem 0.75rem" }} />
                  <button type="button" disabled={!awayDate || awayBusy} onClick={() => saveAway(awayDate)} style={{ ...primaryButton(!awayDate || awayBusy), width: "auto", padding: "0.55rem 1rem" }}>Pause</button>
                  <button type="button" onClick={() => setAwayOpen(false)} style={{ background: "none", border: "none", color: "var(--text-dim)", cursor: "pointer", fontFamily: "inherit", fontSize: "0.88rem" }}>Cancel</button>
                </div>
              ) : (
                <button type="button" onClick={() => setAwayOpen(true)} style={{ background: "none", border: "none", padding: 0, color: COLOUR, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", fontSize: "0.88rem", textDecoration: "underline" }}>Going away? Pause alerts</button>
              )}
              {awayErr && <div style={{ color: "var(--danger)", fontSize: "0.82rem", marginTop: 4 }}>{awayErr}</div>}
            </div>
          )}
        </div>
      )}

      <h2 style={{ fontSize: "1rem", fontWeight: 800, margin: "0 0 0.6rem" }}>Who needs a lift</h2>
      {data === null ? (
        <div style={{ display: "flex", justifyContent: "center", padding: "2rem" }}><div className="spinner" /></div>
      ) : loadErr ? (
        <Note tone="warn">{loadErr}</Note>
      ) : data.requests.length === 0 ? (
        <div style={{ color: "var(--text-dim)", fontSize: "0.92rem", padding: "0.5rem 0" }}>Nobody needs a lift right now.</div>
      ) : (
        data.requests.map(r => <TripCard key={r.id} request={r} onOpen={() => setOpenId(r.id)} />)
      )}

      {openId && <TripSheet key={openId} id={openId} onClose={() => setOpenId(null)} onChanged={load} />}
      {asking && <RequestWizard onClose={() => setAsking(false)} onSaved={load} />}
    </div>
  )
}
