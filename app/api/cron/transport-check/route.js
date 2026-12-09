import { NextResponse } from "next/server"
import { sweepTransport } from "@/lib/transportServer"

// Transport Needs housekeeping (Iain, 2026-12-10). Closes requests whose
// day is over and sends any automatic "send to everyone" (scope Q1) that
// is due. The same sweep also runs whenever someone opens Transport Needs
// or Home, since crons on this plan only run daily. Runs at 19:30 UTC =
// 6:30am AEDT. ?dry_run=1 reports what it would do without doing it.
// Same shape as the other crons: force-dynamic, GET only, CRON_SECRET
// fail-closed.
export const dynamic = "force-dynamic"

export async function GET(req) {
  const configuredSecret = process.env.CRON_SECRET
  if (!configuredSecret) return NextResponse.json({ error: "CRON_SECRET not configured" }, { status: 503 })
  if ((req.headers.get("authorization") || "") !== `Bearer ${configuredSecret}`) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 })
  }
  const dryRun = new URL(req.url).searchParams.get("dry_run") === "1"
  try {
    const result = await sweepTransport({ dryRun })
    return NextResponse.json({ ok: true, ...result })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
