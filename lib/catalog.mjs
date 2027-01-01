export const OPEN = '2027-01-01',
  noon = OPEN + 'T12:00:00+05:30',
  street =
    "MKR Plaza, 2nd floor, 86/3 Sarjapura Main Road, opposite St Theresa's Church, Thigala Chowdadenahalli",
  address = street + ', Bengaluru, Karnataka 562125',
  maps =
    'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent(address),
  insta = 'https://www.instagram.com/ctrl_sarjapura/',
  help = (id = '') =>
    'https://wa.me/919999912509?text=' +
    encodeURIComponent(
      id
        ? 'Hi CTRL, I need help with booking ' + id
        : 'Hi CTRL, I have a question',
    )
export const money = (n) => '₹' + Number(n).toLocaleString('en-IN')
export const ist = (date = Date.now()) =>
  new Date(date + 19800000).toISOString()
export const today = () => ist().slice(0, 10)
export const first = () => (today() < OPEN ? OPEN : today())
export const untilOpening = (now = Date.now()) =>
  Math.max(0, Date.parse(noon) - now)
export const dateLabel = (day) =>
  new Date(day + 'T12:00:00+05:30').toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
export const clock = (t) =>
  (Math.floor(t / 60) % 12 || 12) +
  ':' +
  String(t % 60).padStart(2, '0') +
  (t % 1440 < 720 ? ' am' : ' pm')
export const minutes = (t) =>
  t === 0 ? 'Day pass' : t % 60 === 0 ? t / 60 + ' hr' : t + ' min'
export const groups = [
  ['pro', 'Pro Esports PC · 300Hz', 4, [60, 120, 180, 300], 'pc'],
  ['am', 'Standard PC · 100Hz', 1, [60, 120, 180, 300], 'pc'],
  ['ps', 'PlayStation 5 · 1–2 players', 1, [60, 120, 180], 'ps5'],
  ['gta', 'PlayStation 5 · GTA 6', 1, [60, 120, 180], 'ps5'],
  ['sim', 'Racing simulator · Force feedback', 2, [30, 60], 'race'],
  ['pool', 'Pool table · Standard 8-ball', 1, [30, 60, 90, 120], 'race'],
  ['desk', 'Co-working desk', 1, [60, 240, 600], 'desk'],
  ['chair', 'Zero-gravity massage chair · Full body', 1, [20], 'reset'],
  ['foot', 'Deep-tissue foot massager', 1, [15], 'reset'],
]
export const resource = (key) => (key === 'gta' ? 'ps' : key)
export const recovery = (key) => ['foot', 'chair'].includes(key)
export const rupeesPerCoin = 2
export const coinPolicy = `For example, 10 CTRL Coins give you ₹${10 * rupeesPerCoin} in wallet credit to use on your next visit at Coco Café.`
export const weekend = (day) =>
  [0, 6].includes(new Date(day + 'T12:00:00+05:30').getUTCDay())
export const group = (k) => groups.find((g) => g[0] === k)
// The start time in Bengaluru sets the rate for the entire session.
export const happy = (day, start) => {
  const weekday = new Date(day + 'T12:00:00+05:30').getUTCDay()
  return weekday >= 1 && weekday <= 5 && start >= 600 && start < 1020
}
export const passName = (k, d, bundle) =>
  bundle
    ? 'Gamer bundle · 3 hr + Classic Cold Coffee'
    : k === 'desk' && d === 240
      ? 'Sprint · Up to 4 hr + chai or Americano'
      : k === 'desk' && d === 600
        ? 'Full day · Up to 10 hr + ₹200 café credit'
        : minutes(d)
export function rate(cfg, k, d, day, start, items = []) {
  const r = cfg.rates
  if (k === 'desk') return d === 600 ? r.fullDay : d === 240 ? r.sprint : r.desk
  if (recovery(k) && fullDay(items))
    return k === 'foot' ? r.unwind : r.unwindChair
  if (
    k === 'pro' &&
    d === 180 &&
    items.some((i) => i.key === 'pro' && i.bundle)
  )
    return r.bundle
  const key = k === 'sim' && d === 60 ? 'sim60' : k
  const units =
    k === 'pool' ? d / 30 : ['pro', 'am', 'ps', 'gta'].includes(k) ? d / 60 : 1
  return r[key + (happy(day, start) ? 'Happy' : '')] * units
}
export const itemText = (items) =>
  items
    .map(
      (i) =>
        i.qty +
        ' × ' +
        group(i.key)[1] +
        ' (' +
        passName(i.key, i.duration, i.bundle) +
        ')',
    )
    .join(', ')
export const defaultCfg = {
  rates: {
    am: 109,
    amHappy: 79,
    pro: 159,
    proHappy: 119,
    ps: 199,
    psHappy: 149,
    gta: 249,
    gtaHappy: 199,
    unwindChair: 99,
    sim: 249,
    simHappy: 199,
    sim60: 449,
    sim60Happy: 349,
    pool: 299,
    poolHappy: 199,
    chair: 199,
    chairHappy: 149,
    foot: 69,
    footHappy: 49,
    desk: 99,
    sprint: 249,
    fullDay: 449,
    unwind: 49,
    bundle: 399,
  },
  repeatVisit: 0,
  feedback: 0,
  social: 0,
  offer:
    'Join the list for CTRL offers. We’ll share the details when dates and discounts are confirmed.',
  tournament:
    'Register your interest in the first CTRL tournament. We’ll email the game, rules, entry limit and prizes when the schedule is ready.',
  menu: `Ready-to-order combos / Co-Worker’s Quick Lunch · Crispy Paneer Wrap + Fries + Iced Tea · Save ₹58 | 299
Ready-to-order combos / Gamer’s Fuel Box · Double-Cheese Burger + Fries + Cold Coffee · Save ₹60 | 347
Ready-to-order combos / Complete Coffee Break · Cappuccino + Croissant + Cookie · Save ₹49 | 279
Ready-to-order combos / Hangout for Two · 2 Mains + Garlic Bread + 2 Iced Teas · Save ₹107 | 649
Cold & hot brews / Hazelnut Cold Brew | 219
Cold & hot brews / Classic Cold Coffee · Customer favourite | 179
Cold & hot brews / Iced Belgian Mocha | 229
Cold & hot brews / Cappuccino | 169
Cold & hot brews / Iced Tea (Lemon or Peach) | 139
Cold & hot brews / Masala Chai (Kadak Adrak) | 89
Quick bites / Peri-Peri Fries | 139
Quick bites / Loaded Nachos | 189
Quick bites / 4-Cheese Garlic Bread | 159
Quick bites / Tangy Sweet Corn Chaat | 169
Quick bites / Schezwan Maggi | 119
Sandwiches & wraps / Bombay Masala | 149
Sandwiches & wraps / Tandoori Paneer Tikka · Bestseller | 189
Sandwiches & wraps / Cheese Chilli Toast | 159
Sandwiches & wraps / Corn Herb Cheese | 159
Sandwiches & wraps / Veggie Club | 199
Sandwiches & wraps / Peri-Peri Paneer Wrap | 189
Artisan mains / 48-Hr Sourdough Margherita | 279
Artisan mains / Smoked Paneer Sourdough | 329
Artisan mains / Creamy Alfredo Penne | 269
Artisan mains / Fiery Arrabiata Penne | 269
Artisan mains / Complete meal upgrade · Add garlic bread + beverage | 99
The sweet reset / Warm Brownie & Ice Cream · Saturday & Sunday only | 189
The sweet reset / Hot Choco Donut | 120`,
  pc: 'Counter-Strike 2, VALORANT, Dota 2, Call of Duty: Warzone, Marvel Rivals',
  ps5: 'GTA 6 (separate rate), God of War Ragnarök, Ghost of Yōtei, Tekken 8, Elden Ring',
  race: 'Formula racing, Time trials',
  specs: 'High-refresh monitors, mechanical keyboards and low-latency fibre.',
  cancellation:
    'For changes or cancellations, contact the lounge with your booking ID before your session. Ask staff about late arrivals. You pay at the counter, so the site takes no deposit.',
  age: 'Guests aged 12 and above may visit independently. Children under 12 must be accompanied by a guardian throughout their visit. Staff may ask for age verification for restricted titles.',
  images: {},
  demo: false,
}
export const tasks = [
  'Coco Café feedback',
  'Gaming feedback',
  'Hospitality feedback',
  'Social follow',
  'Post like and comment',
  'Friend tag',
]
export const prices = Object.keys(defaultCfg.rates)
export const configKeys = ['feedback', 'social', 'repeatVisit']
export const photos = [
  'hero',
  'pool',
  'pc',
  'ps5',
  'race',
  'desk',
  'cafe',
  'reset',
]
export const photo = (cfg, k) => cfg.images[k] || '/media/' + k + '.webp'

export const fullDay = (items) =>
  items.some((i) => i.key === 'desk' && i.duration === 600)
export const passValue = 200
export const earn = (paid) => Math.floor(paid / 100) * 10
