export function GET(req) {
  return new Response(
    'User-agent: *\nAllow: /\nDisallow: /staff\nDisallow: /confirmation\nDisallow: /coins\nDisallow: /api/\nSitemap: ' +
      new URL(req.url).origin +
      '/sitemap.xml',
  )
}
