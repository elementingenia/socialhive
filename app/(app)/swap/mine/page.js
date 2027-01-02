"use client"
import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { authedFetch } from "@/lib/getAuthToken"
import { ListingCard, ListingForm, ListingLinkButton, StatusButtons, primaryButton, SWAP } from "@/components/SwapUI"
import {
  isListingActive, isExpired, capReached, sydneyShortDate, needsStillAvailableCheck, goneAnswerLabel,
} from "@/lib/swap"

// Swap & Sell -- My Listings. Status is changed here, on the listing sheet
// and in a conversation (Scope_Answered 3.3; Iain 2026-12-01: sellers must
// be able to close a listing off wherever they are). A listing about to come
// down, or that came down unmarked, gets a "Still available?" question at
// the top -- that's where the expiry reminder lands.

export default function SwapMinePage() {
  const router = useRouter()
  const [data, setData] = useState(null)
  const [loadError, setLoadError] = useState("")
  const [editing, setEditing] = useState(null)
  const [creating, setCreating] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [rowError, setRowError] = useState({})

  const load = useCallback(async () => {
    setLoadError("")
    const res = await authedFetch("/api/swap?mine=1").catch(() => null)
    const json = res ? await res.json().catch(() => ({})) : {}
    if (!res?.ok) { setLoadError(json.error || "Couldn't load your listings."); setData({ listings: [], me: null }); return }
    setData(json)
  }, [])
  useEffect(() => { load() }, [load])

  async function patch(listing, body) {
    setBusyId(listing.id); setRowError(e => ({ ...e, [listing.id]: "" }))
    const res = await authedFetch(`/api/swap/${listing.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    }).catch(() => null)
    const json = res ? await res.json().catch(() => ({})) : {}
    setBusyId(null)
    if (!res?.ok) { setRowError(e => ({ ...e, [listing.id]: json.error || "Couldn't save — please try again." })); return }
    load()
  }

  const me = data?.me
  const listings = data?.listings || []
  const atCap = me ? capReached(me.activeCount, me.cap) : false
  const toCheck = listings.filter(l => needsStillAvailableCheck(l))

  return (
    <div style={{ padding: "1rem 1rem 6rem", maxWidth: 680, margin: "0 auto" }}>
      {me && (
        <div style={{ fontSize: "0.88rem", color: "var(--text-dim)", marginBottom: "0.75rem" }}>
          {me.activeCount} of {me.cap} active listing{me.cap === 1 ? "" : "s"}. Listings come down after 30 days unless you keep them listed.
        </div>
      )}
      {me && !me.blocked && !atCap && (
        <button type="button" onClick={() => setCreating(true)} style={{ ...primaryButton(false), marginBottom: "1rem" }}>+ List something</button>
      )}
      {me?.blocked && <div style={{ fontSize: "0.88rem", color: "var(--text-dim)", marginBottom: "1rem" }}>An admin has paused your listings in Swap & Sell.</div>}

      {toCheck.map(l => {
        const expired = isExpired(l)
        return (
          <div key={`check-${l.id}`} style={{
            border: `2px solid ${SWAP}`, borderRadius: 14, padding: "0.85rem", marginBottom: "0.9rem", background: "var(--surface)",
          }}>
            <div style={{ fontWeight: 800, fontSize: "1rem", marginBottom: 4 }}>
              Is &ldquo;{l.title}&rdquo; still available?
            </div>
            <div style={{ fontSize: "0.85rem", color: "var(--text-dim)", marginBottom: 10 }}>
              {expired ? "It has come down from Swap & Sell." : `It comes down on ${sydneyShortDate(l.expires_at)}.`}
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" disabled={busyId === l.id} onClick={() => patch(l, { keep_listed: true })}
                style={{ ...primaryButton(busyId === l.id), flex: "1 1 160px", width: "auto" }}>
                {expired ? "Yes, list it again" : "Yes, keep it listed"}
              </button>
              <button type="button" disabled={busyId === l.id} onClick={() => patch(l, { status: "gone" })} style={{
                flex: "1 1 160px", padding: "0.8rem", borderRadius: 12, border: `1px solid ${SWAP}`, background: "var(--surface)",
                color: SWAP, fontWeight: 700, fontFamily: "inherit", fontSize: "0.95rem", cursor: "pointer",
              }}>{goneAnswerLabel(l.type)}</button>
            </div>
            {rowError[l.id] && <div role="alert" style={{ color: "var(--danger)", fontSize: "0.85rem", marginTop: 6 }}>{rowError[l.id]}</div>}
          </div>
        )
      })}

      {data === null ? (
        <div style={{ display: "flex", justifyContent: "center", padding: "2rem" }}><div className="spinner" /></div>
      ) : loadError ? (
        <div role="alert" style={{ color: "var(--danger)", fontSize: "0.9rem" }}>{loadError}</div>
      ) : listings.length === 0 ? (
        <div style={{ color: "var(--text-dim)", fontSize: "0.92rem" }}>You haven&apos;t listed anything yet.</div>
      ) : listings.map(l => {
        const hidden = !!l.hidden_at
        const expired = !hidden && l.status !== "gone" && isExpired(l)
        const active = isListingActive(l)
        const daysLeft = active ? Math.max(0, Math.ceil((new Date(l.expires_at) - Date.now()) / 86400000)) : 0
        return (
          <ListingCard key={l.id} listing={{ ...l, seller_name: "" }} onOpen={() => !hidden && setEditing(l)}>
            <div style={{ padding: "0 0.75rem 0.75rem" }}>
              {hidden ? (
                <div style={{ fontSize: "0.85rem", color: "var(--danger)" }}>An admin has taken this listing down.</div>
              ) : (
                <>
                  <div style={{ fontSize: "0.8rem", color: "var(--text-dim)", marginBottom: 6 }}>
                    {expired ? "Expired — no longer showing." : l.status === "gone" ? "No longer showing." : `Showing until ${sydneyShortDate(l.expires_at)}.`}
                    {l.enquiry_count ? ` ${l.enquiry_count} ${l.enquiry_count === 1 ? "person has" : "people have"} messaged you.` : ""}
                  </div>
                  <StatusButtons listing={l} busy={busyId === l.id} onPick={st => patch(l, { status: st })} />
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                    {l.status !== "gone" && (expired || daysLeft <= 7) && (
                      <button type="button" disabled={busyId === l.id} onClick={() => patch(l, { keep_listed: true })} style={{
                        padding: "0.55rem 1rem", borderRadius: 10, border: `1px solid ${SWAP}`, background: "var(--surface)",
                        color: SWAP, fontWeight: 700, fontFamily: "inherit", fontSize: "0.88rem", cursor: "pointer",
                      }}>Keep it listed</button>
                    )}
                    <button type="button" onClick={() => setEditing(l)} style={{
                      padding: "0.55rem 1rem", borderRadius: 10, border: `1px solid ${SWAP}`, background: "var(--surface)",
                      color: SWAP, fontWeight: 700, fontFamily: "inherit", fontSize: "0.88rem", cursor: "pointer",
                    }}>Edit listing</button>
                    <ListingLinkButton listing={l} />
                    {l.enquiry_count > 0 && (
                      <button type="button" onClick={() => router.push("/swap/messages")} style={{
                        padding: "0.55rem 1rem", borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface)",
                        color: "var(--text)", fontWeight: 700, fontFamily: "inherit", fontSize: "0.88rem", cursor: "pointer",
                      }}>Messages</button>
                    )}
                  </div>
                  {rowError[l.id] && <div role="alert" style={{ color: "var(--danger)", fontSize: "0.85rem", marginTop: 6 }}>{rowError[l.id]}</div>}
                </>
              )}
            </div>
          </ListingCard>
        )
      })}

      {editing && <ListingForm listing={editing} me={me} onClose={() => { setEditing(null); load() }} onSaved={load} />}
      {creating && <ListingForm me={me} onClose={() => { setCreating(false); load() }} onSaved={load} />}
    </div>
  )
}
