import { loadPreview } from "@/lib/linkPreviewServer"
import { linkKind, genericPreview, previewHtml } from "@/lib/linkPreview"

// GET -- the title and picture a chat app shows for a shared link. Reached only
// through the rewrite in next.config.js (chat apps fetching a shared link); no
// sign-in, so see lib/linkPreview.js for what it may say.
export const dynamic = "force-dynamic"

export async function GET(req) {
  const params = new URL(req.url).searchParams
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host")
  const origin = `${req.headers.get("x-forwarded-proto")?.split(",")[0] || "https"}://${host}`
  // A preview failing must never break the link: fall back to the app's name.
  const p = await loadPreview(params).catch(err => { console.error("link-preview", err.message); return genericPreview() })
  const link = linkKind(params)
  const html = previewHtml({
    ...p, origin,
    imageUrl: p.image && link ? `${origin}/api/link-preview/image?${link.kind}=${encodeURIComponent(link.id)}` : null,
  })
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      // Never cached: it shares its address with the real page.
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  })
}
