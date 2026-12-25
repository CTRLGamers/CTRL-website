export function GET(req) {
  const root = new URL(req.url).origin
  return new Response(
    '<?xml version="1.0" encoding="utf-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      ['', 'book', 'launch', 'policies']
        .map((s) => '<url><loc>' + root + '/' + s + '</loc></url>')
        .join('') +
      '</urlset>',
    { headers: { 'content-type': 'application/xml' } },
  )
}
