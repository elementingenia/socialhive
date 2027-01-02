import sharp from "sharp"
import { loadPreview } from "@/lib/linkPreviewServer"

// GET ?listing=<id> | ?event=<id> -- the picture for a shared link's preview,
// as a small JPEG: WhatsApp drops large pictures, and stored photos are big
// webp files. Takes an id, never an address, so it can't be used to fetch
// anything else.
export const dynamic = "force-dynamic"

export async function GET(req) {
  try {
    const { image } = await loadPreview(new URL(req.url).searchParams)
    if (!image || !/^https?:\/\//.test(image)) return new Response(null, { status: 404 })
    const res = await fetch(image, { signal: AbortSignal.timeout(8000), cache: "no-store" })
    if (!res.ok) return new Response(null, { status: 404 })
    const jpeg = await sharp(Buffer.from(await res.arrayBuffer())).rotate()
      .resize({ width: 800, height: 800, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" }).jpeg({ quality: 78 }).toBuffer()
    return new Response(jpeg, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=3600, s-maxage=3600" } })
  } catch (err) {
    console.error("link-preview image", err.message)
    return new Response(null, { status: 404 })
  }
}
