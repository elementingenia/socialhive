"use client"
// My Trips -- Transport Needs (Iain, 2026-12-10). The resident's own
// requests, the trips they've offered on or are driving, and trips someone
// else asked for with them on board. Tap any to open it.
import { useCallback, useEffect, useState } from "react"
import { authedFetch } from "@/lib/getAuthToken"
import { TripCard, TripSheet, RequestWizard, primaryButton, Note } from "@/components/TransportUI"

function Group({ title, list, onOpen, empty }) {
  if (!list?.length && !empty) return null
  return (
    <section style={{ marginBottom: "1.25rem" }}>
      <h2 style={{ fontSize: "1rem", fontWeight: 800, margin: "0 0 0.6rem" }}>{title}</h2>
      {list?.length
        ? list.map(r => <TripCard key={r.id} request={r} showState onOpen={() => onOpen(r.id)} />)
        : <div style={{ color: "var(--text-dim)", fontSize: "0.92rem" }}>{empty}</div>}
    </section>
  )
}

export default function MyTripsPage() {
  const [data, setData] = useState(null)
  const [loadErr, setLoadErr] = useState("")
  const [openId, setOpenId] = useState(null)
  const [asking, setAsking] = useState(false)

  const load = useCallback(async () => {
    setLoadErr("")
    try {
      const res = await authedFetch("/api/transport?view=mine")
      const d = await res.json().catch(() => ({}))
      if (!res.ok) { setLoadErr(d.error || "Couldn't load your trips."); setData({}); return }
      setData(d)
    } catch { setLoadErr("Could not reach the server. Please try again."); setData({}) }
  }, [])
  useEffect(() => { load() }, [load])

  // ?trip=<id> opens that trip (from the Calendar or My Stuff).
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("trip")
    if (id) setOpenId(id)
  }, [])

  if (data && data.canUse === false) {
    return <div style={{ padding: "1.25rem 1rem 6rem" }}><Note>Transport Needs isn&apos;t switched on yet.</Note></div>
  }

  const nothing = data && !loadErr && !data.requests?.length && !data.offers?.length && !data.travelling?.length

  return (
    <div style={{ padding: "1rem 1rem 6rem", maxWidth: 680, margin: "0 auto" }}>
      {data === null ? (
        <div style={{ display: "flex", justifyContent: "center", padding: "2rem" }}><div className="spinner" /></div>
      ) : loadErr ? (
        <Note tone="warn">{loadErr}</Note>
      ) : nothing ? (
        <>
          <Note>You have no trips coming up.</Note>
          <button type="button" onClick={() => setAsking(true)} style={primaryButton(false)}>+ Ask for a lift</button>
        </>
      ) : (
        <>
          <Group title="My requests" list={data.requests} onOpen={setOpenId} />
          <Group title="Trips I'm helping with" list={data.offers} onOpen={setOpenId} />
          <Group title="Trips I'm going on" list={data.travelling} onOpen={setOpenId} />
        </>
      )}
      {openId && <TripSheet key={openId} id={openId} onClose={() => setOpenId(null)} onChanged={load} />}
      {asking && <RequestWizard onClose={() => setAsking(false)} onSaved={load} />}
    </div>
  )
}
