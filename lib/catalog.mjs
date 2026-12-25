export const OPEN = '2027-01-01',
  noon = '2027-01-01T12:00:00+05:30',
  address =
    'MKR Plaza, 2nd floor, 86/2, Sarjapur–Marathahalli Road, opposite St Mary’s Church, Dommasandra, Karnataka 562125',
  maps = 'https://maps.app.goo.gl/ofv9f5DB8T6STvWe7',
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
  ['pro', 'Pro PC', 4, [60, 180, 300], 'pc'],
  ['am', 'Amateur PC', 1, [60, 180, 300], 'pc'],
  ['ps', 'PlayStation 5', 1, [60, 120, 180], 'ps5'],
  ['sim', 'Racing simulator', 2, [30, 60, 90], 'race'],
  ['pool', 'Pool table', 1, [30, 60, 90], 'race'],
  ['desk', 'Co-working desk', 1, [0], 'desk'],
  ['chair', 'Massage chair', 1, [15, 30], 'reset'],
  ['foot', 'Foot massager', 1, [15, 30], 'reset'],
]
export const group = (k) => groups.find((g) => g[0] === k)
export const rate = (cfg, k, d) =>
  ['pro', 'am'].includes(k)
    ? cfg.rates[k + String(d)]
    : cfg.rates[k] * (d ? d / group(k)[3][0] : 1)
export const itemText = (items) =>
  items
    .map(
      (i) => i.qty + ' × ' + group(i.key)[1] + ' (' + minutes(i.duration) + ')',
    )
    .join(', ')
export const defaultCfg = {
  rates: {
    pro60: 200,
    pro180: 450,
    pro300: 799,
    am60: 200,
    am180: 450,
    am300: 799,
    ps: 249,
    sim: 249,
    desk: 399,
    chair: 99,
    pool: 149,
    foot: 79,
  },
  feedback: 0,
  social: 0,
  offer:
    'Join the opening list for launch offers. We’ll email the details when CTRL confirms the dates and discounts.',
  tournament:
    'Register your interest in the first CTRL tournament. We’ll email the game, rules, entry limit and prizes when the schedule is ready.',
  menu: 'Coffee | 70\nMasala chai | 40\nCold coffee | 110\nInstant noodles | 75\nChips | 30\nChocolate | 50\nEnergy drink | 125',
  pc: 'Counter-Strike 2, VALORANT, Dota 2, Call of Duty: Warzone, Marvel Rivals',
  ps5: 'God of War Ragnarök, Ghost of Yōtei, Tekken 8, Elden Ring',
  race: 'Formula racing, Time trials',
  specs: 'High-refresh monitors, mechanical keyboards and low-latency fibre.',
  cancellation:
    'For changes or cancellations, contact the lounge with your booking ID before your session. Ask staff about late arrivals. You pay at the counter, so the site takes no deposit.',
  age: 'Please check with the lounge before booking for younger players or late evenings. Staff may ask for age verification for restricted titles.',
  images: {},
  demo: true,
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
export const configKeys = ['feedback', 'social']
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

export const earn = (paid) => Math.floor(paid / 100) * 10
