// Chat apps fetching a shared link to build its preview (2027-01-02). They get
// a small page saying what the link is for (app/api/link-preview); everyone
// else gets the normal page. Matched here, not in middleware, so ordinary
// visits cost nothing. Messages on iPhone/Mac identifies itself as
// facebookexternalhit. An app not listed just shows "Element Happenings".
const CHAT_APPS = '.*(facebookexternalhit|Facebot|WhatsApp|Twitterbot|TelegramBot|Slackbot|LinkedInBot|Discordbot|SkypeUriPreview|MicrosoftPreview|Viber|Google-PageRenderer).*'
const SHARED_LINKS = [
  ['/swap', 'listing'],
  ['/info/documents', 'doc'],
  ['/:path((?!api/|_next/).*)', 'event'],
  ['/:path((?!api/|_next/).*)', 'sb'],
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The lint gate runs as an explicit CI step (npm run lint) so it fails fast
  // in the Data Integrity job, before the expensive Playwright build. Keeping
  // it out of `next build` avoids Next's eslint integration needing
  // eslint-config-next and keeps the gate deterministic and controllable.
  eslint: { ignoreDuringBuilds: true },
  async rewrites() {
    return {
      beforeFiles: SHARED_LINKS.map(([source, key]) => ({
        source,
        has: [{ type: 'query', key }, { type: 'header', key: 'user-agent', value: CHAT_APPS }],
        destination: '/api/link-preview',
      })),
    }
  },
}
module.exports = nextConfig
