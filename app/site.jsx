import { runtime, localDemo } from '../lib/database.mjs'
import { current, emailReady, smsReady } from '../lib/auth.mjs'
import { bootstrap } from '../lib/service.mjs'
import { remote } from '../lib/edge.mjs'
import { photo, maps, defaultCfg } from '../lib/catalog.mjs'
import Screen from './screen'
import { headers } from 'next/headers'
import { cache } from 'react'
export async function origin() {
  const host = (await headers()).get('host')
  return (
    (host.startsWith('localhost') || host.startsWith('127.0.0.1')
      ? 'http://'
      : 'https://') + host
  )
}
const load = cache(async () => {
  try {
    const env = await runtime()
    const state = env.remote
      ? await remote({ action: 'bootstrap' })
      : await bootstrap(env, await current(env))
    return { ...state, online: true }
  } catch (e) {
    if (e.status !== 401)
      console.error('CTRL database unavailable', e.code || e.name)
    return {
      cfg: defaultCfg,
      online: false,
      expired: e.status === 401,
      admin: false,
      owner: false,
      email: '',
      phone: '',
      signed: false,
    }
  }
})
export async function meta(page) {
  const { cfg, online } = await load(),
    url = await origin()
  const title =
    {
      launch: 'Events at CTRL | Sarjapura',
      book: 'Book a session | CTRL Sarjapura',
      coins: 'CTRL Coins | Your profile',
      staff: 'CTRL Staff',
      policies: 'Policies | CTRL',
      confirmation: 'Your booking | CTRL',
    }[page] || 'CTRL | Gaming Café & Co-working Space in Sarjapura, Bengaluru'
  const description =
    page === 'launch'
      ? 'Join the offer and tournament lists for CTRL Sarjapura.'
      : 'Book gaming PCs, PS5, sim racing and co-working at CTRL Sarjapura, Bengaluru.'
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: url + '/' + page,
      images: [new URL(photo(cfg, 'hero'), url).href],
    },
    robots:
      !online || ['staff', 'coins', 'confirmation'].includes(page)
        ? { index: false }
        : undefined,
    verification: process.env.CTRL_GOOGLE_VERIFY
      ? { google: process.env.CTRL_GOOGLE_VERIFY }
      : undefined,
  }
}
export default async function Site({ page }) {
  const { cfg, online, ...account } = await load()
  const data = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: 'CTRL Gamers & Creators Lounge',
    url: await origin(),
    telephone: '+919999912509',
    hasMap: maps,
    address: {
      '@type': 'PostalAddress',
      streetAddress:
        'MKR Plaza, 2nd floor, 86/2, Sarjapur–Marathahalli Road, Dommasandra',
      addressLocality: 'Bengaluru',
      addressRegion: 'Karnataka',
      postalCode: '562125',
      addressCountry: 'IN',
    },
    openingHours: 'Mo-Su 10:00-24:00',
  }
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(data).replaceAll('<', '\\u003c'),
        }}
      />
      <Screen
        {...{
          page,
          cfg,
          online,
          preview: localDemo(),
          canSignIn: online && emailReady(),
          canText: online && smsReady(),
          ...account,
          ga: process.env.CTRL_GA || '',
          pixel: process.env.CTRL_PIXEL || '',
        }}
      />
    </>
  )
}
