"use client"
import { useCallback, useEffect, useRef, useState } from "react"
import { supabase } from "@/lib/supabase"
import { useUser } from "@/lib/UserContext"
import { GREETING, isPreview, isInWindow, msUntilStart, seenKey, greetingLine } from "@/lib/festiveGreeting"

// Full-screen fireworks greeting (Iain, 2026-12-31). When it plays and what it
// says: lib/festiveGreeting.js. Stays up until the resident presses Close.
//
// Mounted once in app/(app)/layout.js. "Opened" means a page load OR the app
// coming back to the front -- a phone keeps the installed app asleep, so
// reopening it often isn't a page load at all.
//
// Accessibility: bursts ease in with no full-screen flash and never more than
// two a second; "reduce motion" gets a still picture; no sound.

// ── The picture ──────────────────────────────────────────────────────────────
// Each burst is worked out from the clock, not stepped frame by frame, so it
// looks the same on a slow tablet as on a new phone.
const GOLD = "#ffd166", ROSE = "#ff5d8f", TEAL = "#3fe0cf", VIOLET = "#b79bff",
      ORANGE = "#ff9a4d", BLUE = "#7cc4ff", CREAM = "#fff3d6"

const CALM = 8.4, GAP = 2.8, LOOPS = 20        // after the finale: one soft burst every GAP seconds
const HOLD = CALM + GAP * (LOOPS - 1) + 1.05   // then rest on the last one (about a minute in)
const STILL = 2.75                             // the moment used for "reduce motion"

const rng = (s) => () => {
  s = Math.imul(s ^ (s >>> 15), s | 1)
  s ^= s + Math.imul(s ^ (s >>> 7), s | 61)
  return ((s ^ (s >>> 14)) >>> 0) / 4294967296
}

// [time, x, y (share of screen), size, colours, kind]
const SHOW = [
  [0.9, 0.5, 0.24, 1.05, [GOLD, CREAM], "peony"],
  [1.6, 0.23, 0.17, 0.72, [TEAL, CREAM], "ring"],
  [2.2, 0.78, 0.2, 0.85, [ROSE, GOLD], "peony"],
  [2.9, 0.4, 0.13, 0.8, [VIOLET, BLUE], "peony"],
  [3.5, 0.7, 0.3, 0.7, [ORANGE, CREAM], "ring"],
  [4.1, 0.2, 0.28, 0.85, [BLUE, CREAM], "peony"],
  [4.7, 0.52, 0.17, 1.0, [ROSE, ORANGE], "peony"],
  [5.3, 0.24, 0.2, 1.05, [GOLD, ORANGE], "willow"],
  [5.75, 0.77, 0.19, 1.05, [GOLD, CREAM], "willow"],
  [6.2, 0.5, 0.13, 1.2, [CREAM, GOLD], "willow"],
  ...Array.from({ length: LOOPS }, (_, i) => {
    const last = i === LOOPS - 1
    return [
      CALM + i * GAP, last ? 0.5 : [0.3, 0.7, 0.5][i % 3], [0.2, 0.17, 0.23][i % 3], last ? 1.2 : 0.95,
      [[GOLD, CREAM], [ROSE, GOLD], [TEAL, CREAM], [GOLD, ORANGE]][i % 4], i % 2 ? "willow" : "peony",
    ]
  }),
].map(([t, x, y, size, colours, kind], i) => {
  const r = rng(91 + i * 77)
  const n = kind === "ring" ? 60 : kind === "willow" ? 120 : 190
  const sparks = []
  for (let j = 0; j < n; j++) {
    const angle = r() * 6.283
    const speed = kind === "willow" ? 0.35 + 0.65 * Math.sqrt(r()) : Math.cbrt(r())
    let vx = Math.cos(angle) * speed, vy = Math.sin(angle) * speed
    if (kind === "ring") {
      const a = (j / n) * 6.283, e = j % 4 ? 1 : 0.45
      vx = Math.cos(a) * e
      vy = Math.sin(a) * e * 0.86
    }
    sparks.push([vx, vy, j % 6])
  }
  return { t, x, y, size, colours, willow: kind === "willow", sparks, life: kind === "willow" ? 2.7 : 2, drift: (r() - 0.5) * 0.12 }
})

function drawBurst(c, b, t, w, h, dim) {
  const cx = b.x * w, cy = b.y * h, R = b.size * Math.min(w * 0.46, h * 0.3), CLIMB = 0.75
  if (t > b.t - CLIMB && t < b.t) { // rocket on its way up
    const f = (t - b.t + CLIMB) / CLIMB
    const at = (q) => {
      const s = 1 - (1 - q) * (1 - q)
      return [cx + b.drift * w * (1 - s), h * 0.78 + (cy - h * 0.78) * s]
    }
    c.strokeStyle = "#ffe2a8"
    for (let i = 0; i < 6; i++) {
      const p = at(Math.max(0, f - i * 0.025)), q = at(Math.max(0, f - (i + 1) * 0.025))
      c.globalAlpha = (1 - i / 6) * 0.8 * dim * (1 - f * f * f * 0.7)
      c.lineWidth = 2.6 - i * 0.3
      c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke()
    }
    return
  }
  const age = t - b.t
  if (age < 0 || age > b.life) return
  const L = age / b.life
  const fade = Math.min(1, age / 0.16) * Math.pow(1 - L, 1.25) // eases in: no white flash

  const glow = c.createRadialGradient(cx, cy, 0, cx, cy, R * 1.5)
  glow.addColorStop(0, b.colours[0])
  glow.addColorStop(1, "transparent")
  c.globalAlpha = 0.15 * Math.min(1, age / 0.3) * Math.pow(1 - L, 2) * dim
  c.fillStyle = glow
  c.fillRect(cx - R * 1.5, cy - R * 1.5, R * 3, R * 3)

  const drag = b.willow ? 1.7 : 2.5, gravity = b.willow ? 0.2 : 0.11
  const tail = b.willow ? 0.5 : 0.24, segs = b.willow ? 6 : 4, lw = Math.max(1.2, R * 0.0095)
  for (let g = 0; g < 6; g++) {
    const twinkle = L > 0.45 ? 0.55 + 0.45 * Math.sin(age * 11 + g * 2.1) : 1 // under two a second
    c.strokeStyle = b.colours[g % 2]
    for (let s = 0; s < segs; s++) {
      const a1 = Math.max(0, age - (tail * s) / segs), a2 = Math.max(0, age - (tail * (s + 1)) / segs)
      const e1 = R * (1 - Math.exp(-drag * a1)), e2 = R * (1 - Math.exp(-drag * a2))
      const g1 = gravity * a1 * a1 * R, g2 = gravity * a2 * a2 * R
      c.beginPath()
      for (const q of b.sparks) {
        if (q[2] !== g) continue
        c.moveTo(cx + q[0] * e1, cy + q[1] * e1 + g1)
        c.lineTo(cx + q[0] * e2, cy + q[1] * e2 + g2)
      }
      const k = fade * twinkle * (1 - s / segs) * dim
      if (!s) for (const [m, o] of [[7, 0.035], [5, 0.05], [3.2, 0.08], [2, 0.14]]) { // soft halo
        c.globalAlpha = k * o; c.lineWidth = lw * m; c.stroke()
      }
      c.globalAlpha = k
      c.lineWidth = lw * (1 - (s / segs) * 0.5)
      c.stroke()
    }
  }
}

function drawFrame(c, t, W, H, D) {
  c.setTransform(D, 0, 0, D, 0, 0)
  c.clearRect(0, 0, W, H)
  c.globalCompositeOperation = "lighter"
  c.lineCap = "round"
  c.save(); c.beginPath(); c.rect(0, 0, W, H * 0.795); c.clip()
  for (const b of SHOW) drawBurst(c, b, t, W, H, 1)
  c.restore()
  c.save(); c.beginPath(); c.rect(0, H * 0.8, W, H * 0.2); c.clip() // reflection on the water
  c.translate(Math.sin(t * 2) * 2, H * 0.8 + H * 0.8 * 0.26)
  c.scale(1, -0.26)
  for (const b of SHOW) drawBurst(c, b, t, W, H, 0.42)
  c.restore()
  c.globalAlpha = 1
  c.globalCompositeOperation = "source-over"
}

// Night sky, the village and the water. Drawn once per screen size.
function drawScene(g, w, h, D) {
  const r = rng(5), shore = h * 0.8, dark = "#0a0c26"
  g.setTransform(D, 0, 0, D, 0, 0)
  let k = g.createLinearGradient(0, 0, 0, shore)
  k.addColorStop(0, "#070a24"); k.addColorStop(0.55, "#171a4d"); k.addColorStop(0.85, "#46306b"); k.addColorStop(1, "#8a4f6d")
  g.fillStyle = k; g.fillRect(0, 0, w, shore)
  g.fillStyle = "#fff"
  for (let i = 0; i < 110; i++) {
    g.globalAlpha = 0.25 + r() * 0.6
    g.beginPath(); g.arc(r() * w, r() * shore * 0.7, 0.4 + r() * 0.9, 0, 7); g.fill()
  }
  g.globalAlpha = 1
  k = g.createLinearGradient(0, shore, 0, h)
  k.addColorStop(0, "#5b3a63"); k.addColorStop(0.35, "#1f1d4a"); k.addColorStop(1, "#080a22")
  g.fillStyle = k; g.fillRect(0, shore, w, h - shore)

  g.fillStyle = "#2a2350"; g.beginPath(); g.moveTo(0, shore)
  for (let x = 0; x <= w + 8; x += 8) g.lineTo(x, shore - h * 0.045 - Math.sin((x / w) * 5 + 1) * h * 0.012 - Math.sin((x / w) * 13) * h * 0.005)
  g.lineTo(w, shore); g.fill()

  const u = Math.max(20, Math.min(w / 7, h * 0.075)), lit = []
  for (let x = -u * 0.4, i = 0; x < w; i++) {
    const bw = u * (1.05 + r() * 0.35), bh = u * 0.34
    g.fillStyle = "#0d0f2b"
    g.fillRect(x, shore - bh, bw, bh)
    g.beginPath(); g.moveTo(x - u * 0.1, shore - bh); g.lineTo(x + bw * 0.25, shore - bh - u * 0.27)
    g.lineTo(x + bw * 0.75, shore - bh - u * 0.27); g.lineTo(x + bw + u * 0.1, shore - bh); g.fill()
    g.fillStyle = "#ffcf7a"
    for (const f of [0.16, 0.44, 0.7]) if (r() > 0.22) {
      g.fillRect(x + bw * f, shore - bh * 0.72, bw * 0.15, bh * 0.38)
      lit.push(x + bw * (f + 0.07))
    }
    if (i % 2) {
      const tx = x + bw + u * 0.16
      g.fillStyle = dark
      g.fillRect(tx - 1.5, shore - u * 0.8, 3, u * 0.8)
      for (const [a, b, q] of [[0, -0.95, 0.26], [-0.2, -0.76, 0.2], [0.2, -0.72, 0.21]]) {
        g.beginPath(); g.ellipse(tx + a * u, shore + b * u, q * u, q * u * 0.75, 0, 0, 7); g.fill()
      }
    }
    x += bw + u * 0.34
  }
  g.fillStyle = dark; g.fillRect(0, shore - 2, w, 4)
  g.fillStyle = "#ffcf7a"
  for (const x of lit) for (let j = 0; j < 9; j++) {
    const l = 4 + r() * 8
    g.globalAlpha = 0.34 * (1 - j / 9)
    g.fillRect(x - l / 2 + (r() - 0.5) * 4, shore + 5 + j * h * 0.007, l, 1.5)
  }
  g.fillStyle = "#b9b4ff"
  for (let i = 0; i < 70; i++) {
    const y = r()
    g.globalAlpha = 0.1 + 0.12 * y
    g.fillRect(r() * w, shore + 6 + y * (h - shore), 12 + y * 46, 1)
  }
  g.globalAlpha = 1
}

// ── The full-screen greeting ─────────────────────────────────────────────────
function Greeting({ line, onClose }) {
  const box = useRef(null), sceneRef = useRef(null), sparksRef = useRef(null), closing = useRef(null)
  const [visible, setVisible] = useState(false)
  const [words, setWords] = useState(false)

  const close = useCallback(() => {
    if (closing.current) return
    setVisible(false)
    closing.current = setTimeout(onClose, 700) // let it fade first
  }, [onClose])

  useEffect(() => {
    const still = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    const before = document.activeElement
    let raf = 0, W = 0, H = 0, D = 1, t0 = 0, c = null

    const size = () => {
      const w = box.current.clientWidth, h = box.current.clientHeight
      if (w === W && h === H) return
      W = w; H = h; D = Math.min(window.devicePixelRatio || 1, 2)
      for (const el of [sceneRef.current, sparksRef.current]) { el.width = W * D; el.height = H * D }
      drawScene(sceneRef.current.getContext("2d"), W, H, D)
    }
    const clock = () => (still ? STILL : Math.min((performance.now() - t0) / 1000, HOLD))
    const frame = () => {
      const t = clock()
      drawFrame(c, t, W, H, D)
      if (!still && t < HOLD) raf = requestAnimationFrame(frame)
    }
    const onResize = () => {
      try { size(); if (still || clock() >= HOLD) drawFrame(c, clock(), W, H, D) } catch {}
    }
    // The picture is a bonus: if a device can't draw it, the words, the night
    // background and Close still work.
    try { c = sparksRef.current.getContext("2d"); size(); t0 = performance.now(); frame() } catch {}

    box.current.focus({ preventScroll: true })
    const show = setTimeout(() => setVisible(true), 30)
    const say = setTimeout(() => setWords(true), still ? 30 : 1100)
    window.addEventListener("resize", onResize)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(show); clearTimeout(say); clearTimeout(closing.current)
      window.removeEventListener("resize", onResize)
      if (before?.isConnected) before.focus?.({ preventScroll: true })
    }
  }, [])

  const onKeyDown = (e) => {
    if (e.key === "Escape") close()
    if (e.key === "Tab") { e.preventDefault(); box.current.querySelector("button").focus() }
  }
  const layer = { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }

  return (
    <div
      ref={box} role="dialog" aria-modal="true" aria-label={`${line} ${GREETING.subtitle}`}
      tabIndex={-1} onKeyDown={onKeyDown} data-testid="festive-greeting"
      style={{
        position: "fixed", top: 0, right: 0, bottom: 0, left: 0, zIndex: 10000, outline: "none",
        background: "linear-gradient(#070a24, #171a4d 45%, #46306b 78%, #1f1d4a 80%, #080a22)",
        color: "#fff", textAlign: "center", overflow: "hidden", touchAction: "none",
        opacity: visible ? 1 : 0, transition: `opacity ${visible ? 0.35 : 0.7}s`,
      }}
    >
      <canvas ref={sceneRef} aria-hidden="true" style={layer} />
      <canvas ref={sparksRef} aria-hidden="true" style={layer} />
      <div style={{ ...layer, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ flex: "0 1 43%" }} />
        <div style={{
          flex: "none", width: "100%", padding: "clamp(12px, 4vh, 34px) 20px",
          background: "radial-gradient(closest-side, rgba(8,10,34,0.78), rgba(8,10,34,0.5) 55%, rgba(8,10,34,0))",
          opacity: words ? 1 : 0, transform: words ? "none" : "translateY(14px) scale(0.97)",
          transition: "opacity 0.8s, transform 1s cubic-bezier(0.2,0.8,0.3,1)",
        }}>
          <div style={{
            fontFamily: "'Playfair Display', Georgia, serif", fontWeight: 900, lineHeight: 1.08,
            fontSize: "clamp(2.1rem, 10vmin, 4rem)", overflowWrap: "anywhere", maxWidth: "14em", margin: "0 auto",
          }}>{line}</div>
          <div style={{ marginTop: 14, fontWeight: 600, textShadow: "0 1px 8px #080a22, 0 0 3px #080a22", fontSize: "clamp(1.25rem, 5.6vmin, 2rem)", color: "#ffd98a" }}>
            {GREETING.subtitle}
          </div>
        </div>
        <div style={{ flex: "1 1 0" }} />
        <button onClick={close} style={{
          flex: "none", width: "min(260px, 70%)", minHeight: 56, border: "none", borderRadius: "12px",
          background: "#ffd166", color: "#1c1917", fontFamily: "inherit", fontSize: "1.2rem", fontWeight: 600,
          cursor: "pointer", marginBottom: "calc(26px + env(safe-area-inset-bottom, 0px))",
        }}>Close</button>
      </div>
    </div>
  )
}

// ── When to show it ──────────────────────────────────────────────────────────
export default function FestiveFireworks() {
  const { memberId } = useUser()
  const [line, setLine] = useState(null)
  const preview = useRef(false)
  const done = useRef(false)   // closed this session, even if storage is unavailable
  const busy = useRef(false)

  const check = useCallback(async () => {
    if (!memberId || done.current || busy.current) return
    if (document.visibilityState !== "visible") return
    if (!preview.current) {
      if (!isInWindow()) return
      try { if (localStorage.getItem(seenKey(memberId))) return } catch {}
    }
    busy.current = true
    try {
      const { data, error } = await supabase
        .from("members").select("name, display_name, is_test").eq("id", memberId).single()
      // On an error show nothing: it simply plays next time they open the app.
      // Never for the test account -- it would cover the screen in the daily
      // automated checks.
      if (error || !data || (data.is_test && !preview.current)) return
      setLine(greetingLine(data))
    } catch {} finally { busy.current = false }
  }, [memberId])

  useEffect(() => {
    if (!memberId) return
    preview.current = isPreview(window.location.search)
    check()
    // Anyone with the app open at the start moment sees it go off live.
    const wait = msUntilStart()
    const timer = wait !== null && wait < 2 ** 31 ? setTimeout(check, wait + 50) : null
    document.addEventListener("visibilitychange", check)
    window.addEventListener("pageshow", check)
    return () => {
      clearTimeout(timer)
      document.removeEventListener("visibilitychange", check)
      window.removeEventListener("pageshow", check)
    }
  }, [memberId, check])

  // Remembered on Close, not on show: a phone that drops the app half way
  // through gets another go.
  const onClose = useCallback(() => {
    if (!preview.current) { try { localStorage.setItem(seenKey(memberId), "1") } catch {} }
    // After a preview, leave the real one free to play in the same session.
    done.current = !preview.current
    preview.current = false
    setLine(null)
  }, [memberId])

  return line ? <Greeting line={line} onClose={onClose} /> : null
}
