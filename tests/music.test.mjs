import test from 'node:test'
import assert from 'node:assert/strict'
import { loungePlayer } from '../lib/lounge-player.mjs'

function tab() {
  const win = new EventTarget()
  win.document = new EventTarget()
  win.location = { origin: 'https://ctrl.test' }
  win.document.referrer = ''
  const saved = new Map()
  win.sessionStorage = {
    getItem: k => saved.get(k) ?? null,
    setItem: (k,v) => saved.set(k,v),
    removeItem: k => saved.delete(k),
  }
  win.localStorage = win.sessionStorage
  win.Audio = class {
    constructor(src) {
      assert.equal(src, '/media/ctrl-loop.mp3')
      win.track = this
    }
    play() {
      if (win.block) return Promise.reject({ name: 'NotAllowedError' })
      this.paused = false
      return Promise.resolve()
    }
    pause() { this.paused = true; this.onpause() }
  }
  win.mount = () => loungePlayer(win, state => { win.state = state })
  win.hide = hidden => {
    win.document.hidden = hidden
    win.document.dispatchEvent(new Event('visibilitychange'))
  }
  return win
}

test('autoplays, loops, respects visibility and manual pause', async () => {
  const w = tab(), player = w.mount()
  await Promise.resolve()
  assert.equal(w.state, 'on')
  assert.ok(w.track.loop && w.track.volume < 1)
  w.hide(true)
  assert.ok(w.track.paused)
  w.hide(false)
  assert.equal(w.track.paused, false)
  player.toggle()
  w.hide(true)
  w.hide(false)
  assert.equal(w.state, 'off')
  assert.ok(w.track.paused)
  player.dispose()
})

test('internal navigation restores position and blocked playback can be retried', async () => {
  const w = tab(), first = w.mount()
  w.track.currentTime = 11
  w.dispatchEvent(new Event('pagehide'))
  first.dispose()
  w.document.referrer = w.location.origin + '/'
  const next = w.mount()
  assert.equal(w.track.currentTime, 11)
  await Promise.resolve()
  assert.equal(w.state, 'on')
  next.toggle()
  w.block = true
  next.toggle()
  await Promise.resolve()
  assert.equal(w.state, 'blocked')
  w.block = false
  next.toggle()
  await Promise.resolve()
  assert.equal(w.state, 'on')
  next.dispose()
  assert.ok(w.track.paused)
})

test('blocked autoplay retries on first click and mute survives navigation', async () => {
  const w = tab()
  w.block = true
  const player = w.mount()
  await Promise.resolve()
  assert.equal(w.state, 'blocked')
  w.block = false
  w.document.dispatchEvent(new Event('click'))
  await Promise.resolve()
  assert.equal(w.state, 'on')
  player.toggle()
  player.dispose()
  const next = w.mount()
  w.document.dispatchEvent(new Event('click'))
  assert.equal(w.state, 'off')
  assert.ok(w.track.paused)
  next.toggle()
  await Promise.resolve()
  assert.equal(w.state, 'on')
  next.dispose()
})

test('keyboard interaction unlocks playback unless aimed at the sound button', async () => {
  const w = tab()
  w.block = true
  const player = w.mount()
  await Promise.resolve()
  w.block = false
  w.document.closest = () => true
  w.document.dispatchEvent(new Event('keydown'))
  assert.equal(w.state, 'blocked')
  w.document.closest = () => false
  w.document.dispatchEvent(new Event('keydown'))
  await Promise.resolve()
  assert.equal(w.state, 'on')
  player.dispose()
})

for (const [type, pointerType] of [['pointerdown', 'mouse'], ['pointerup', 'touch'], ['touchend', '']]) {
  test('unlocks on ' + type + ' without waiting for click', async () => {
    const w = tab()
    w.block = true
    const player = w.mount()
    await Promise.resolve()
    assert.equal(w.state, 'blocked')
    w.block = false
    w.document.dispatchEvent(Object.assign(new Event(type), { pointerType }))
    await Promise.resolve()
    assert.equal(w.state, 'on')
    player.dispose()
  })
}
