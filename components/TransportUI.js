"use client"
// Transport Needs (Iain, 2026-12-10,
// Element_Happenings_Transport_Needs_Scope_Answered). The tile, the trip
// sheet (offer / accept / contact / change) and the request wizard.
// Rules: lib/transport.js. Server: app/api/transport.
import { useCallback, useEffect, useMemo, useState } from "react"
import { authedFetch } from "@/lib/getAuthToken"
import { Sheet } from "@/components/Sheet"
import ProfileAvatar from "@/components/ProfileAvatar"
import PhoneActions from "@/components/PhoneActions"
import TimeField from "@/components/TimeField"
import { CarIcon } from "@/components/NavIcons"
import { sydneyTodayStr } from "@/lib/date"
import { buildIcsContent, downloadIcs, buildGoogleCalendarUrl } from "@/lib/eventShare"
import {
  TRANSPORT_HEX, TRANSPORT_STRIPES, LIABILITY_LINE, BAGS, MOBILITY, DEST_PUBLIC_MAX, DEST_ADDRESS_MAX,
  NOTES_MAX, OFFER_NOTE_MAX, MOBILITY_OTHER_MAX, GUEST_NAME_MAX, MAX_GUESTS,
  tripTypeLabel, bagsLabel, whenLabel, legLabel, offerLegsLabel, tripStart, fmtWait,
} from "@/lib/transport"

export const COLOUR = "var(--transport)"

export const inputStyle = {
  width: "100%", padding: "0.75rem 1rem", borderRadius: 10, border: "1px solid var(--border)",
  background: "var(--surface)", color: "var(--text)", fontSize: "1rem", boxSizing: "border-box",
  fontFamily: "inherit", appearance: "none", WebkitAppearance: "none",
}
const LABEL = { display: "block", fontSize: "0.82rem", fontWeight: 700, color: "var(--text-dim)", marginBottom: "0.4rem" }
const QUESTION = { fontSize: "1.15rem", fontWeight: 800, margin: "0 0 0.75rem", lineHeight: 1.3 }

export function primaryButton(disabled) {
  return {
    width: "100%", padding: "0.9rem", borderRadius: 12, border: "none", fontFamily: "inherit",
    fontSize: "1rem", fontWeight: 700, cursor: disabled ? "not-allowed" : "pointer",
    background: disabled ? "var(--border)" : COLOUR, color: disabled ? "var(--text-dim)" : "#fff",
  }
}
function secondaryButton(disabled) {
  return {
    flex: 1, padding: "0.8rem", borderRadius: 12, fontFamily: "inherit", fontSize: "0.95rem", fontWeight: 700,
    cursor: disabled ? "not-allowed" : "pointer", border: "1px solid var(--border)",
    background: "var(--surface)", color: "var(--text)", opacity: disabled ? 0.6 : 1,
  }
}
const dangerButton = (disabled) => ({ ...secondaryButton(disabled), border: "1px solid #fca5a5", background: "#fee2e2", color: "#991b1b" })

export function Note({ tone = "info", children }) {
  const warn = tone === "warn"
  return (
    <div role={warn ? "alert" : undefined} style={{
      borderRadius: 10, padding: "0.75rem 0.9rem", fontSize: "0.9rem", lineHeight: 1.4, marginBottom: "0.75rem",
      background: warn ? "#fef2f2" : "var(--surface2)", color: warn ? "#991b1b" : "var(--text)",
      border: `1px solid ${warn ? "#fca5a5" : "var(--border)"}`,
    }}>{children}</div>
  )
}

export function LiabilityLine() {
  return <div style={{ fontSize: "0.8rem", color: "var(--text-dim)", lineHeight: 1.4, margin: "0.25rem 0 0.75rem" }}>{LIABILITY_LINE}</div>
}

function Chip({ children, strong }) {
  return (
    <span style={{
      display: "inline-block", fontSize: "0.75rem", fontWeight: 700, padding: "2px 8px", borderRadius: 999,
      background: strong ? TRANSPORT_HEX : "var(--surface2)", color: strong ? "#fff" : "var(--text-dim)",
      border: strong ? "none" : "1px solid var(--border)", whiteSpace: "nowrap",
    }}>{children}</span>
  )
}

function Choice({ selected, onClick, children }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={selected} style={{
      width: "100%", textAlign: "left", padding: "0.8rem 1rem", borderRadius: 12, marginBottom: "0.5rem",
      border: `2px solid ${selected ? TRANSPORT_HEX : "var(--border)"}`, background: "var(--surface)",
      color: "var(--text)", fontFamily: "inherit", fontSize: "1rem", fontWeight: 700, cursor: "pointer",
      display: "flex", alignItems: "center", gap: "0.6rem",
    }}>
      <span style={{ flex: 1 }}>{children}</span>
      {selected && <span style={{ color: TRANSPORT_HEX, fontSize: "1.1rem" }}>✓</span>}
    </button>
  )
}

function Tick({ checked, onChange, children }) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} onClick={() => onChange(!checked)} style={{
      display: "flex", alignItems: "flex-start", gap: "0.6rem", width: "100%", textAlign: "left", padding: "0.7rem 0.9rem",
      borderRadius: 12, border: `2px solid ${checked ? TRANSPORT_HEX : "var(--border)"}`, background: "var(--surface)",
      color: "var(--text)", marginBottom: "0.5rem", cursor: "pointer", fontFamily: "inherit", fontSize: "0.95rem", lineHeight: 1.35,
    }}>
      <span aria-hidden="true" style={{
        width: 22, height: 22, flexShrink: 0, marginTop: 1, borderRadius: 6, boxSizing: "border-box",
        border: `2px solid ${checked ? TRANSPORT_HEX : "var(--border)"}`, background: checked ? TRANSPORT_HEX : "var(--surface)",
        color: "#fff", fontSize: 14, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center",
      }}>{checked ? "✓" : ""}</span>
      <span style={{ fontWeight: 600 }}>{children}</span>
    </button>
  )
}

// ── Tile ─────────────────────────────────────────────────────────────────────
// Same shape as the app's other event tiles: picture on the left (the
// requester's profile photo, or initials), details on the right.
export function TripCard({ request: r, onOpen, showState = false }) {
  return (
    <button type="button" onClick={onOpen} style={{
      display: "flex", gap: "0.85rem", alignItems: "flex-start", width: "100%", textAlign: "left",
      background: "var(--surface)", border: "1px solid var(--border)", borderLeft: `5px solid ${TRANSPORT_HEX}`,
      borderRadius: 14, padding: "0.85rem 0.9rem", marginBottom: "0.7rem", cursor: "pointer", fontFamily: "inherit",
      color: "var(--text)",
    }}>
      <ProfileAvatar src={r.requester_avatar} name={r.requester_initials_name} size={52} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 800, fontSize: "1rem", lineHeight: 1.25 }}>{r.destination_public}</div>
        <div style={{ fontSize: "0.88rem", color: "var(--text)", marginTop: 2 }}>{whenLabel(r)}</div>
        <div style={{ fontSize: "0.82rem", color: "var(--text-dim)", marginTop: 2 }}>
          {r.mine ? "Your request" : r.requester_name} · {tripTypeLabel(r)}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 6 }}>
          <Chip>{r.passengers} {r.passengers === 1 ? "person" : "people"}</Chip>
          {r.bags && r.bags !== "none" && <Chip>{bagsLabel(r.bags)}</Chip>}
          {(r.mobility || []).map(m => <Chip key={m}>{MOBILITY[m]}</Chip>)}
          {r.mobility_other && <Chip>{r.mobility_other}</Chip>}
          {r.my_offer && <Chip strong>{r.my_offer.assigned_legs?.length ? "You're driving" : "You offered"}</Chip>}
          {!r.my_offer && r.offer_count > 0 && <Chip>{r.offer_count} {r.offer_count === 1 ? "offer" : "offers"}</Chip>}
        </div>
        {showState && r.state_line && (
          <div style={{ fontSize: "0.82rem", fontWeight: 700, color: TRANSPORT_HEX, marginTop: 6 }}>{r.state_line}</div>
        )}
      </div>
    </button>
  )
}

// ── Calendar export for an accepted trip ────────────────────────────────────
function tripWindow(r) {
  const start = tripStart(r)
  if (!start) return null
  const minutes = r.trip_type === "return" && r.return_mode === "wait" ? (r.wait_minutes || 0) + 90 : 90
  return { start, end: new Date(start.getTime() + minutes * 60000) }
}

function AddToCalendar({ request: r, role }) {
  const w = tripWindow(r)
  if (!w) return null
  const title = role === "driver" ? `Driving: ${r.destination_public}` : `Lift: ${r.destination_public}`
  const description = [tripTypeLabel(r), r.notes || ""].filter(Boolean).join("\n")
  const location = r.destination_address || r.destination_public
  const btn = {
    display: "inline-flex", alignItems: "center", minHeight: 40, padding: "0 0.85rem", borderRadius: 20,
    border: `1.5px solid ${TRANSPORT_HEX}`, color: TRANSPORT_HEX, background: "var(--surface)",
    fontSize: "0.85rem", fontWeight: 700, textDecoration: "none", cursor: "pointer", fontFamily: "inherit",
  }
  return (
    <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap", margin: "0.5rem 0 0.25rem" }}>
      <button type="button" style={btn} onClick={() => downloadIcs(`trip-${r.trip_date}`, buildIcsContent({
        uid: `trip-${r.id}@elementhappenings.com.au`, title, description, location, start: w.start, end: w.end,
      }))}>📅 Add to my calendar</button>
      <a style={btn} target="_blank" rel="noopener noreferrer"
        href={buildGoogleCalendarUrl({ title, description, location, start: w.start, end: w.end })}>Google Calendar</a>
    </div>
  )
}

function ContactBlock({ title, name, phone, email, address }) {
  return (
    <div style={{ border: `1.5px solid ${TRANSPORT_HEX}`, borderRadius: 12, padding: "0.8rem 0.9rem", marginBottom: "0.75rem" }}>
      <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--text-dim)" }}>{title}</div>
      <div style={{ fontWeight: 800, fontSize: "1rem", margin: "2px 0 6px" }}>{name}</div>
      {address && <div style={{ fontSize: "0.88rem", marginBottom: 6 }}>Pick up from: <strong>{address}</strong></div>}
      {phone ? <PhoneActions phone={phone} colour={TRANSPORT_HEX} /> : <div style={{ fontSize: "0.85rem", color: "var(--text-dim)" }}>No phone number on file</div>}
      {email && (
        <a href={`mailto:${email}`} style={{
          display: "inline-flex", alignItems: "center", minHeight: 40, padding: "0 0.85rem", borderRadius: 20, marginTop: 6,
          border: `1.5px solid ${TRANSPORT_HEX}`, color: TRANSPORT_HEX, fontSize: "0.85rem", fontWeight: 700, textDecoration: "none",
        }}>✉️ Email {email}</a>
      )}
    </div>
  )
}

function DetailRow({ label, children }) {
  if (!children) return null
  return (
    <div style={{ display: "flex", gap: "0.6rem", padding: "0.4rem 0", borderBottom: "1px solid var(--border)", fontSize: "0.92rem" }}>
      <div style={{ width: 110, flexShrink: 0, color: "var(--text-dim)", fontWeight: 600 }}>{label}</div>
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
    </div>
  )
}

async function post(body) {
  try {
    const res = await authedFetch("/api/transport", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    })
    const d = await res.json().catch(() => ({}))
    if (!res.ok) return { error: d.error || "Something went wrong. Please try again." }
    return d
  } catch {
    return { error: "Could not reach the server. Please try again." }
  }
}

// ── The trip sheet ──────────────────────────────────────────────────────────
// What it shows depends on who is looking: the person who asked (offers to
// accept, edit, cancel, send to everyone), someone offering (the offer form
// or their offer), or the accepted driver (contact details, the change
// question).
export function TripSheet({ id, onClose, onChanged }) {
  const [r, setR] = useState(null)
  const [loadErr, setLoadErr] = useState("")
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState("")
  const [legs, setLegs] = useState("both")
  const [note, setNote] = useState("")
  const [confirm, setConfirm] = useState(null) // 'cancel' | 'withdraw'
  const [editing, setEditing] = useState(false)
  const [done, setDone] = useState("")

  const load = useCallback(async () => {
    setLoadErr("")
    try {
      const res = await authedFetch(`/api/transport?view=one&id=${encodeURIComponent(id)}`)
      const d = await res.json().catch(() => ({}))
      if (!res.ok) { setLoadErr(d.error || "Couldn't load this request."); return }
      setR(d.request)
      setLegs(d.request.trip_type === "return" ? (d.request.open_legs.length === 1 ? d.request.open_legs[0] : "both") : "out")
    } catch { setLoadErr("Could not reach the server. Please try again.") }
  }, [id])
  useEffect(() => { load() }, [load])

  async function act(body, message) {
    setBusy(true); setErr("")
    const d = await post(body)
    setBusy(false)
    if (d.error) { setErr(d.error); return false }
    setConfirm(null)
    if (message) setDone(message)
    await load()
    onChanged?.()
    return true
  }

  if (editing && r) {
    return <RequestWizard editing={r} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); load(); onChanged?.() }} />
  }

  const offer = r?.my_offer
  const assigned = offer?.assigned_legs || []
  const isDriver = assigned.length > 0 && ["accepted", "change_pending"].includes(offer?.status)
  const changePending = offer?.status === "change_pending" && isDriver
  const canOffer = r && !r.mine && !offer && r.status === "open" && !r.pickup_passed && r.open_legs.length > 0
  const isOver = r && (r.status === "cancelled" || r.status === "closed")

  return (
    <Sheet open onClose={onClose} title={r ? r.destination_public : "Trip"}>
      <div style={{ padding: "1rem 1.25rem 1.5rem" }}>
        {!r && !loadErr && <div style={{ display: "flex", justifyContent: "center", padding: "2rem" }}><div className="spinner" /></div>}
        {loadErr && <Note tone="warn">{loadErr}</Note>}
        {r && (
          <>
            <div style={{ display: "flex", gap: "0.8rem", alignItems: "center", marginBottom: "0.75rem" }}>
              <ProfileAvatar src={r.requester_avatar} name={r.requester_initials_name} size={56} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: "1.05rem" }}>{whenLabel(r)}</div>
                <div style={{ fontSize: "0.88rem", color: "var(--text-dim)" }}>{r.mine ? "Your request" : `Asked by ${r.requester_name}`}</div>
                {r.state_line && <div style={{ fontSize: "0.85rem", fontWeight: 700, color: TRANSPORT_HEX, marginTop: 2 }}>{r.state_line}</div>}
              </div>
            </div>

            {done && <Note>{done}</Note>}
            {r.status === "cancelled" && <Note tone="warn">This trip has been cancelled.</Note>}

            <div style={{ marginBottom: "0.9rem" }}>
              <DetailRow label="Going to">{r.destination_public}</DetailRow>
              <DetailRow label="Address">{r.destination_address}</DetailRow>
              <DetailRow label="Trip">{tripTypeLabel(r)}</DetailRow>
              <DetailRow label="Who">{r.travellers ? r.travellers.join(", ") : `${r.passengers} ${r.passengers === 1 ? "person" : "people"}`}</DetailRow>
              <DetailRow label="Bags">{bagsLabel(r.bags)}</DetailRow>
              <DetailRow label="Mobility">{[...(r.mobility || []).map(m => MOBILITY[m]), r.mobility_other].filter(Boolean).join(", ")}</DetailRow>
              <DetailRow label="Fuel">{r.fuel_contribution ? "Happy to contribute to fuel" : null}</DetailRow>
              <DetailRow label="Notes">{r.notes && <span style={{ whiteSpace: "pre-wrap" }}>{r.notes}</span>}</DetailRow>
            </div>

            {/* ── Accepted driver ─────────────────────────────────────── */}
            {isDriver && (
              <>
                {changePending && (
                  <div style={{ border: "2px solid var(--amber)", borderRadius: 12, padding: "0.8rem 0.9rem", marginBottom: "0.75rem" }}>
                    <div style={{ fontWeight: 800, marginBottom: 4 }}>The trip has changed</div>
                    <div style={{ fontSize: "0.9rem", marginBottom: 10 }}>
                      Please check the details above. Can you still drive{r.trip_type === "return" ? ` (${assigned.map(legLabel).join(" and ").toLowerCase()})` : ""}?
                    </div>
                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <button type="button" disabled={busy} onClick={() => act({ action: "change_response", offer_id: offer.id, accept: false }, "Thanks — they've been told you can't do the changed trip.")} style={secondaryButton(busy)}>No, I can't</button>
                      <button type="button" disabled={busy} onClick={() => act({ action: "change_response", offer_id: offer.id, accept: true }, "Thanks — they've been told you can still drive.")} style={{ ...primaryButton(busy), flex: 1 }}>Yes, I can</button>
                    </div>
                  </div>
                )}
                <Note>You&apos;re driving{r.trip_type === "return" ? ` — ${assigned.map(legLabel).join(" and ").toLowerCase()}` : ""}.</Note>
                {r.contact && <ContactBlock title="The person you're driving" {...r.contact} />}
                <AddToCalendar request={r} role="driver" />
              </>
            )}

            {/* ── Requester: offers ──────────────────────────────────── */}
            {r.mine && !isOver && (
              <RequesterPanel r={r} busy={busy} act={act} onEdit={() => setEditing(true)} confirm={confirm} setConfirm={setConfirm} />
            )}

            {/* ── Someone offering ───────────────────────────────────── */}
            {canOffer && (
              <div style={{ borderTop: "1px solid var(--border)", paddingTop: "0.9rem" }}>
                <p style={{ ...QUESTION, fontSize: "1.05rem" }}>Can you help?</p>
                {r.trip_type === "return" && (
                  <>
                    {r.open_legs.length === 2 && <Choice selected={legs === "both"} onClick={() => setLegs("both")}>There and back</Choice>}
                    {r.open_legs.includes("out") && <Choice selected={legs === "out"} onClick={() => setLegs("out")}>The trip there only</Choice>}
                    {r.open_legs.includes("back") && <Choice selected={legs === "back"} onClick={() => setLegs("back")}>The trip back only</Choice>}
                  </>
                )}
                <label style={LABEL} htmlFor="tn-note">A note for them (optional)</label>
                <textarea id="tn-note" rows={2} value={note} onChange={e => setNote(e.target.value.slice(0, OFFER_NOTE_MAX))}
                  placeholder="e.g. I'll have the back seat clear for the walker" style={{ ...inputStyle, resize: "vertical", marginBottom: "0.5rem" }} />
                <LiabilityLine />
                <button type="button" disabled={busy} onClick={() => act({ action: "offer", id: r.id, legs, note }, "Thanks — they've been told you can help. You'll hear if they accept.")} style={primaryButton(busy)}>
                  {busy ? "Sending…" : "I can help"}
                </button>
              </div>
            )}

            {/* ── My offer (not yet accepted, or after accepting) ──────── */}
            {offer && !isOver && (
              <div style={{ marginTop: "0.9rem" }}>
                {!isDriver && <Note>You offered: {offerLegsLabel(r, offer.legs).toLowerCase()}. They&apos;ll choose a driver and you&apos;ll be told.</Note>}
                {confirm === "withdraw" ? (
                  <>
                    <Note tone="warn">{isDriver ? "They'll be told you can't drive and the trip will need a driver again." : "Take back your offer?"}</Note>
                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <button type="button" disabled={busy} onClick={() => setConfirm(null)} style={secondaryButton(busy)}>Keep it</button>
                      <button type="button" disabled={busy} onClick={() => act({ action: "withdraw", offer_id: offer.id }, "Done — they've been told.")} style={dangerButton(busy)}>Yes, take it back</button>
                    </div>
                  </>
                ) : (
                  <button type="button" onClick={() => setConfirm("withdraw")} style={{ ...secondaryButton(false), width: "100%" }}>
                    {isDriver ? "I can't drive any more" : "Take back my offer"}
                  </button>
                )}
              </div>
            )}

            {!r.mine && !offer && !canOffer && !isOver && (
              <Note>{r.pickup_passed ? "This pick-up time has passed." : "This trip already has a driver."}</Note>
            )}

            {err && <Note tone="warn">{err}</Note>}
          </>
        )}
      </div>
    </Sheet>
  )
}

function RequesterPanel({ r, busy, act, onEdit, confirm, setConfirm }) {
  const offers = r.offers || []
  const accepted = offers.filter(o => o.assigned_legs.length)
  // Offers that could still cover an open leg -- including a driver already
  // accepted for one leg who offered both (they can be accepted for the
  // other leg too).
  const waiting = offers.filter(o => ["offered", "accepted"].includes(o.status)
    && r.open_legs.some(l => o.legs === "both" || o.legs === l))
  const hasAccepted = accepted.length > 0
  return (
    <div style={{ borderTop: "1px solid var(--border)", paddingTop: "0.9rem" }}>
      {accepted.map(o => (
        <div key={o.id}>
          {o.status === "change_pending" && <Note>Waiting for {o.name} to confirm the change.</Note>}
          <ContactBlock title={`Your driver${r.trip_type === "return" ? ` — ${o.assigned_legs.map(legLabel).join(" and ").toLowerCase()}` : ""}`}
            name={o.name} phone={o.contact?.phone} email={o.contact?.email} />
        </div>
      ))}
      {hasAccepted && <AddToCalendar request={r} role="requester" />}

      {r.open_legs.length > 0 && (
        <>
          <p style={{ ...QUESTION, fontSize: "1.05rem", marginTop: hasAccepted ? "0.9rem" : 0 }}>
            {waiting.length ? `Offers (${waiting.length})` : "No offers yet"}
          </p>
          {!waiting.length && (
            <Note>
              Helpers who joined have been told. {r.broadcast_at ? "It has also been sent to everyone." : ""}
            </Note>
          )}
          {waiting.map(o => (
            <div key={o.id} style={{ border: "1px solid var(--border)", borderRadius: 12, padding: "0.75rem 0.85rem", marginBottom: "0.6rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                <ProfileAvatar src={o.avatar} name={o.name} size={36} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 800 }}>{o.name}</div>
                  <div style={{ fontSize: "0.82rem", color: "var(--text-dim)" }}>{offerLegsLabel(r, o.legs)}</div>
                </div>
              </div>
              {o.note && <div style={{ fontSize: "0.88rem", margin: "6px 0 0", whiteSpace: "pre-wrap" }}>&ldquo;{o.note}&rdquo;</div>}
              <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap", marginTop: 8 }}>
                {r.trip_type === "return" && o.legs === "both" && r.open_legs.length === 2 && (
                  <button type="button" disabled={busy} onClick={() => act({ action: "accept", offer_id: o.id, leg: "both" }, `${o.name} is driving there and back. You can now see their details.`)}
                    style={{ ...primaryButton(busy), width: "auto", flex: 1, padding: "0.7rem" }}>Accept for both</button>
                )}
                {r.open_legs.filter(l => o.legs === "both" || o.legs === l).map(l => (
                  <button key={l} type="button" disabled={busy}
                    onClick={() => act({ action: "accept", offer_id: o.id, leg: l }, `${o.name} is driving${r.trip_type === "return" ? ` ${legLabel(l).toLowerCase()}` : ""}. You can now see their details.`)}
                    style={{ ...(r.trip_type === "return" && o.legs === "both" && r.open_legs.length === 2 ? secondaryButton(busy) : primaryButton(busy)), width: "auto", flex: 1, padding: "0.7rem" }}>
                    {r.trip_type === "return" ? `Accept for ${legLabel(l).toLowerCase()}` : "Accept"}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {r.can_send_everyone && (
            <div style={{ marginTop: "0.5rem" }}>
              <Note>No offers yet. You can send this to every resident, not just the helpers.</Note>
              <button type="button" disabled={busy} onClick={() => act({ action: "send_everyone", id: r.id }, "Sent to every resident.")} style={{ ...secondaryButton(busy), width: "100%" }}>
                Send to everyone
              </button>
            </div>
          )}
          {r.auto_broadcast && !r.broadcast_at && (
            <div style={{ fontSize: "0.82rem", color: "var(--text-dim)", marginTop: 6 }}>
              If nobody offers by 24 hours before the trip, it will go to everyone.
            </div>
          )}
        </>
      )}

      <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
        {confirm === "cancel" ? (
          <div style={{ width: "100%" }}>
            <Note tone="warn">Cancel this request?{hasAccepted ? " Your driver will be told." : ""}</Note>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button type="button" disabled={busy} onClick={() => setConfirm(null)} style={secondaryButton(busy)}>Keep it</button>
              <button type="button" disabled={busy} onClick={() => act({ action: "cancel", id: r.id }, "Your request has been cancelled.")} style={dangerButton(busy)}>Yes, cancel</button>
            </div>
          </div>
        ) : (
          <>
            <button type="button" onClick={onEdit} disabled={busy} style={secondaryButton(busy)}>Edit</button>
            <button type="button" onClick={() => setConfirm("cancel")} disabled={busy} style={dangerButton(busy)}>Cancel request</button>
          </>
        )}
      </div>
    </div>
  )
}

// ── Request wizard ──────────────────────────────────────────────────────────
// One question per screen, same pattern as Show Time's "Add a showing" and
// Recommend a Trade. Also edits an existing request (requester only).
const WAIT_OPTIONS = [30, 60, 90, 120, 180, 240]

export function RequestWizard({ editing = null, onClose, onSaved }) {
  const [travelling, setTravelling] = useState(editing ? editing.requester_travelling !== false : true)
  const [memberIds, setMemberIds] = useState(editing?.traveller_member_ids || [])
  const [contactIds, setContactIds] = useState(editing?.traveller_contact_ids || [])
  const [guests, setGuests] = useState(editing?.guest_names || [])
  const [guestInput, setGuestInput] = useState("")
  const [people, setPeople] = useState(null)
  const [search, setSearch] = useState("")
  const [bags, setBags] = useState(editing?.bags || "none")
  const [mobility, setMobility] = useState(editing?.mobility || [])
  const [mobilityOther, setMobilityOther] = useState(editing?.mobility_other || "")
  const [destPublic, setDestPublic] = useState(editing?.destination_public || "")
  const [destAddress, setDestAddress] = useState(editing?.destination_address || "")
  const [date, setDate] = useState(editing?.trip_date || "")
  const [time, setTime] = useState(editing?.pickup_time || "")
  const [tripType, setTripType] = useState(editing?.trip_type || null)
  const [returnMode, setReturnMode] = useState(editing?.return_mode || null)
  const [wait, setWait] = useState(editing?.wait_minutes || null)
  const [fuel, setFuel] = useState(!!editing?.fuel_contribution)
  const [autoBroadcast, setAutoBroadcast] = useState(!!editing?.auto_broadcast)
  const [notes, setNotes] = useState(editing?.notes || "")
  const [stepIdx, setStepIdx] = useState(0)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState("")
  const [done, setDone] = useState(null)

  useEffect(() => { requestAnimationFrame(() => setOpen(true)) }, [])
  function close() { setOpen(false); setTimeout(onClose, 280) }

  useEffect(() => {
    authedFetch("/api/transport?view=people").then(r => r.ok ? r.json() : { people: [] })
      .then(d => setPeople(d.people || [])).catch(() => setPeople([]))
  }, [])

  const steps = ["who", "bags", "where", "when", "trip", "extras", "check"]
  const step = steps[stepIdx]
  const today = sydneyTodayStr()
  const passengerCount = (travelling ? 1 : 0) + memberIds.length + contactIds.length + guests.length
  const named = useMemo(() => {
    const byKey = Object.fromEntries((people || []).map(p => [`${p.type}:${p.id}`, p]))
    return [
      ...memberIds.map(id => ({ key: `member:${id}`, id, type: "member", name: byKey[`member:${id}`]?.name || "Resident" })),
      ...contactIds.map(id => ({ key: `contact:${id}`, id, type: "contact", name: byKey[`contact:${id}`]?.name || "Resident" })),
    ]
  }, [people, memberIds, contactIds])
  const matches = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (q.length < 2) return []
    return (people || []).filter(p => (p.name || "").toLowerCase().includes(q)
      && !(p.type === "member" ? memberIds : contactIds).includes(p.id)).slice(0, 8)
  }, [people, search, memberIds, contactIds])

  const canNext = {
    who: passengerCount > 0,
    bags: true,
    where: destPublic.trim().length > 0,
    when: !!date && date >= today && !!time,
    trip: tripType === "one_way" || (tripType === "return" && (returnMode === "call" || (returnMode === "wait" && wait))),
    extras: true,
    check: true,
  }[step]

  function next() { setErr(""); if (canNext) setStepIdx(i => i + 1) }
  function back() { setErr(""); if (stepIdx > 0) setStepIdx(i => i - 1) }

  function addGuest() {
    const n = guestInput.trim().slice(0, GUEST_NAME_MAX)
    if (!n || guests.length >= MAX_GUESTS) return
    setGuests(g => [...g, n]); setGuestInput("")
  }

  async function save() {
    setBusy(true); setErr("")
    const fields = {
      requester_travelling: travelling, traveller_member_ids: memberIds, traveller_contact_ids: contactIds, guest_names: guests,
      bags, mobility, mobility_other: mobilityOther, destination_public: destPublic, destination_address: destAddress,
      trip_date: date, pickup_time: time, trip_type: tripType, return_mode: tripType === "return" ? returnMode : null,
      wait_minutes: tripType === "return" && returnMode === "wait" ? wait : null,
      fuel_contribution: fuel, auto_broadcast: autoBroadcast, notes,
    }
    const d = await post(editing ? { action: "edit", id: editing.id, ...fields } : { action: "create", ...fields })
    setBusy(false)
    if (d.error) { setErr(d.error); return }
    onSaved?.()
    if (editing) {
      setDone(d.drivers_asked ? "Saved. Your driver has been asked to confirm the change." : "Saved.")
    } else {
      setDone(d.notified ? "Your request is out. The helpers have been told and you'll hear when someone offers." : "Your request is out. You'll hear when someone offers.")
    }
  }

  const title = editing ? "Change your request" : "Ask for a lift"
  const btnRow = (primary, disabled) => ({ ...(primary ? primaryButton(disabled) : secondaryButton(disabled)), flex: 1 })
  const hasDriver = editing && (editing.offers || []).some(o => o.assigned_legs?.length)

  return (
    <>
      <div onClick={close} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 300, opacity: open ? 1 : 0, transition: "opacity 0.25s" }} />
      <div role="dialog" aria-modal="true" aria-label={title} style={{
        position: "fixed", top: 0, right: 0, bottom: 0, width: "min(440px, 100%)", background: "var(--surface)", zIndex: 301,
        overflowY: "auto", transform: open ? "translateX(0)" : "translateX(100%)", transition: "transform 0.28s cubic-bezier(0.4,0,0.2,1)",
        boxShadow: "-8px 0 32px rgba(0,0,0,0.15)", display: "flex", flexDirection: "column",
      }}>
        <div style={{ height: 4, backgroundImage: TRANSPORT_STRIPES, backgroundColor: TRANSPORT_HEX }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "1rem 1.25rem", borderBottom: "1px solid var(--border)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
            <span style={{ color: TRANSPORT_HEX, lineHeight: 0 }}><CarIcon size={30} /></span>
            <div>
              <h2 style={{ fontSize: "1.1rem", fontWeight: 700, margin: 0 }}>{title}</h2>
              {!done && <div style={{ fontSize: "0.82rem", color: "var(--text-dim)" }}>Step {stepIdx + 1} of {steps.length}</div>}
            </div>
          </div>
          <button onClick={close} aria-label="Close" style={{ background: "var(--surface2)", border: "none", borderRadius: "50%", width: 36, height: 36, fontSize: 20, cursor: "pointer", color: "var(--text)" }}>✕</button>
        </div>

        <div style={{ padding: "1.25rem", flex: 1 }}>
          {done ? (
            <>
              <p style={QUESTION}>{editing ? "Request updated" : "Request sent"}</p>
              <Note>{done}</Note>
            </>
          ) : (
            <>
              {step === "who" && (
                <>
                  <p style={QUESTION}>Who is travelling?</p>
                  <Choice selected={travelling} onClick={() => setTravelling(t => !t)}>Me</Choice>
                  {named.map(p => (
                    <div key={p.key} style={{ display: "flex", alignItems: "center", gap: 8, padding: "0.6rem 0.9rem", border: "1px solid var(--border)", borderRadius: 12, marginBottom: "0.5rem" }}>
                      <span style={{ flex: 1, fontWeight: 700 }}>{p.name}</span>
                      <button type="button" aria-label={`Remove ${p.name}`} onClick={() => p.type === "member" ? setMemberIds(ids => ids.filter(i => i !== p.id)) : setContactIds(ids => ids.filter(i => i !== p.id))}
                        style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer", color: "var(--text-dim)" }}>×</button>
                    </div>
                  ))}
                  {guests.map((g, i) => (
                    <div key={`g${i}`} style={{ display: "flex", alignItems: "center", gap: 8, padding: "0.6rem 0.9rem", border: "1px solid var(--border)", borderRadius: 12, marginBottom: "0.5rem" }}>
                      <span style={{ flex: 1, fontWeight: 700 }}>{g} <span style={{ fontWeight: 400, color: "var(--text-dim)" }}>(guest)</span></span>
                      <button type="button" aria-label={`Remove ${g}`} onClick={() => setGuests(list => list.filter((_, j) => j !== i))}
                        style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer", color: "var(--text-dim)" }}>×</button>
                    </div>
                  ))}
                  <label style={{ ...LABEL, marginTop: "0.75rem" }} htmlFor="tn-search">Add another resident</label>
                  <input id="tn-search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Type a name" style={inputStyle} />
                  {matches.length > 0 && (
                    <div style={{ border: "1px solid var(--border)", borderRadius: 10, marginTop: 4, overflow: "hidden" }}>
                      {matches.map(p => (
                        <button key={`${p.type}:${p.id}`} type="button" onClick={() => {
                          if (p.type === "member") setMemberIds(ids => [...ids, p.id]); else setContactIds(ids => [...ids, p.id])
                          setSearch("")
                        }} style={{ display: "block", width: "100%", textAlign: "left", padding: "0.65rem 1rem", border: "none", borderBottom: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontFamily: "inherit", fontSize: "0.95rem", cursor: "pointer" }}>
                          {p.name}{p.house_number ? ` · #${p.house_number}` : ""}{p.no_app ? " · not on the app" : ""}
                        </button>
                      ))}
                    </div>
                  )}
                  <label style={{ ...LABEL, marginTop: "0.9rem" }} htmlFor="tn-guest">Add a guest (not a resident)</label>
                  <div style={{ display: "flex", gap: 6 }}>
                    <input id="tn-guest" value={guestInput} onChange={e => setGuestInput(e.target.value)} placeholder="Their name" maxLength={GUEST_NAME_MAX} style={inputStyle}
                      onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addGuest() } }} />
                    <button type="button" onClick={addGuest} disabled={!guestInput.trim() || guests.length >= MAX_GUESTS}
                      style={{ ...secondaryButton(!guestInput.trim()), flex: "0 0 auto", padding: "0 1rem" }}>Add</button>
                  </div>
                  {!travelling && (
                    <div style={{ marginTop: "0.9rem" }}><Note>You&apos;re asking on someone else&apos;s behalf. You&apos;ll be the contact for the driver.</Note></div>
                  )}
                </>
              )}

              {step === "bags" && (
                <>
                  <p style={QUESTION}>Any bags?</p>
                  {Object.entries(BAGS).map(([k, label]) => (
                    <Choice key={k} selected={bags === k} onClick={() => setBags(k)}>{label}</Choice>
                  ))}
                  <p style={{ ...QUESTION, fontSize: "1.05rem", marginTop: "1rem" }}>Anything the driver should know?</p>
                  {Object.entries(MOBILITY).map(([k, label]) => (
                    <Tick key={k} checked={mobility.includes(k)} onChange={on => setMobility(list => on ? [...list, k] : list.filter(x => x !== k))}>{label}</Tick>
                  ))}
                  <label style={LABEL} htmlFor="tn-mob">Something else (optional)</label>
                  <input id="tn-mob" value={mobilityOther} onChange={e => setMobilityOther(e.target.value.slice(0, MOBILITY_OTHER_MAX))} placeholder="e.g. Carrying an oxygen bottle" style={inputStyle} />
                </>
              )}

              {step === "where" && (
                <>
                  <p style={QUESTION}>Where are you going?</p>
                  <label style={LABEL} htmlFor="tn-dest">In a few words — everyone who can help sees this</label>
                  <input id="tn-dest" value={destPublic} onChange={e => setDestPublic(e.target.value.slice(0, DEST_PUBLIC_MAX))}
                    placeholder="e.g. Newcastle Airport, or Medical appointment, Maitland" style={{ ...inputStyle, marginBottom: "0.9rem" }} />
                  <label style={LABEL} htmlFor="tn-addr">Exact address (optional)</label>
                  <input id="tn-addr" value={destAddress} onChange={e => setDestAddress(e.target.value.slice(0, DEST_ADDRESS_MAX))}
                    placeholder="e.g. 12 Smith St, Mayfield" style={inputStyle} />
                  <div style={{ fontSize: "0.82rem", color: "var(--text-dim)", marginTop: "0.4rem" }}>Only the driver you accept sees the exact address.</div>
                </>
              )}

              {step === "when" && (
                <>
                  <p style={QUESTION}>When do you need picking up?</p>
                  <label style={LABEL} htmlFor="tn-date">Date</label>
                  <input id="tn-date" type="date" value={date} min={today} onChange={e => setDate(e.target.value)} style={{ ...inputStyle, marginBottom: "0.9rem" }} />
                  <label style={LABEL}>Pick-up time</label>
                  <TimeField value={time} onChange={setTime} colour={time ? TRANSPORT_HEX : "var(--border)"} />
                </>
              )}

              {step === "trip" && (
                <>
                  <p style={QUESTION}>One way or return?</p>
                  <Choice selected={tripType === "one_way"} onClick={() => setTripType("one_way")}>One way</Choice>
                  <Choice selected={tripType === "return"} onClick={() => setTripType("return")}>Return — I need bringing back</Choice>
                  {tripType === "return" && (
                    <>
                      <p style={{ ...QUESTION, fontSize: "1.05rem", marginTop: "1rem" }}>Coming back</p>
                      <Choice selected={returnMode === "wait"} onClick={() => setReturnMode("wait")}>I know roughly how long I&apos;ll be</Choice>
                      {returnMode === "wait" && (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "0 0 0.6rem" }}>
                          {WAIT_OPTIONS.map(m => (
                            <button key={m} type="button" onClick={() => setWait(m)} aria-pressed={wait === m} style={{
                              padding: "0.5rem 0.9rem", borderRadius: 999, fontFamily: "inherit", fontSize: "0.92rem", fontWeight: 700, cursor: "pointer",
                              border: `1.5px solid ${wait === m ? TRANSPORT_HEX : "var(--border)"}`, background: wait === m ? TRANSPORT_HEX : "var(--surface)",
                              color: wait === m ? "#fff" : "var(--text)",
                            }}>{fmtWait(m)}</button>
                          ))}
                        </div>
                      )}
                      <Choice selected={returnMode === "call"} onClick={() => setReturnMode("call")}>I&apos;ll call when I&apos;m done</Choice>
                    </>
                  )}
                </>
              )}

              {step === "extras" && (
                <>
                  <p style={QUESTION}>A couple of extras</p>
                  <Tick checked={fuel} onChange={setFuel}>I&apos;m happy to contribute to fuel</Tick>
                  <Tick checked={autoBroadcast} onChange={setAutoBroadcast}>If nobody has offered 24 hours before the trip, send it to everyone</Tick>
                  <label style={{ ...LABEL, marginTop: "0.6rem" }} htmlFor="tn-notes">Anything else? (optional)</label>
                  <textarea id="tn-notes" rows={3} value={notes} onChange={e => setNotes(e.target.value.slice(0, NOTES_MAX))}
                    placeholder="e.g. Flight lands at 3pm" style={{ ...inputStyle, resize: "vertical" }} />
                </>
              )}

              {step === "check" && (
                <>
                  <p style={QUESTION}>Check and send</p>
                  <div style={{ border: "1px solid var(--border)", borderRadius: 12, padding: "0.8rem 1rem", marginBottom: "0.9rem", fontSize: "0.95rem", lineHeight: 1.55 }}>
                    <div style={{ fontWeight: 800 }}>{destPublic.trim()}</div>
                    {destAddress.trim() && <div style={{ color: "var(--text-dim)" }}>{destAddress.trim()}</div>}
                    <div>{whenLabel({ trip_date: date, pickup_time: time })}</div>
                    <div>{tripTypeLabel({ trip_type: tripType, return_mode: returnMode, wait_minutes: wait })}</div>
                    <div>{passengerCount} {passengerCount === 1 ? "person" : "people"} · {bagsLabel(bags)}</div>
                    {(mobility.length > 0 || mobilityOther.trim()) && <div>{[...mobility.map(m => MOBILITY[m]), mobilityOther.trim()].filter(Boolean).join(", ")}</div>}
                    {fuel && <div>Happy to contribute to fuel</div>}
                  </div>
                  {hasDriver && <Note>If you changed the date, time or where you&apos;re going, your driver will be asked to confirm.</Note>}
                  <LiabilityLine />
                </>
              )}

              {err && <Note tone="warn">{err}</Note>}
            </>
          )}
        </div>

        <div style={{ display: "flex", gap: "0.6rem", padding: "1rem 1.25rem 1.5rem", borderTop: "1px solid var(--border)", position: "sticky", bottom: 0, background: "var(--surface)" }}>
          {done ? (
            <button type="button" onClick={close} style={btnRow(true, false)}>Done</button>
          ) : (
            <>
              {stepIdx > 0 && <button type="button" onClick={back} disabled={busy} style={btnRow(false, busy)}>Back</button>}
              {step === "check" ? (
                <button type="button" onClick={save} disabled={busy} style={btnRow(true, busy)}>
                  {busy ? "Sending…" : editing ? "Save changes" : "Send request"}
                </button>
              ) : (
                <button type="button" onClick={next} disabled={!canNext} style={btnRow(true, !canNext)}>Next</button>
              )}
            </>
          )}
        </div>
      </div>
    </>
  )
}
