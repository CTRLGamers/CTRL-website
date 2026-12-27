export function loungePlayer(win, update) {
  const doc = win.document
  const muteKey = 'ctrl:music:muted'
  const positionKey = 'ctrl:music'
  let audio, attempt = 0, enabled = true, blocked = false

  const gestures = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']

  function stop() {
    attempt++
    audio?.pause()
  }

  function play() {
    if (!enabled || doc.hidden) return
    const id = ++attempt
    blocked = false
    if (!audio) {
      audio = new win.Audio('/media/ctrl-loop.mp3')
      audio.loop = true
      audio.volume = 0.55
      audio.onpause = () => {
        if (enabled && !doc.hidden && audio?.paused) {
          enabled = false
          update('off')
        }
      }
    }
    update('starting')
    audio.play().then(() => {
      if (attempt === id && !audio.paused) update('on')
    }, (error) => {
      if (attempt !== id) return
      blocked = error.name === 'NotAllowedError'
      enabled = blocked
      if (!blocked) audio = null
      update(blocked ? 'blocked' : 'error')
    })
  }

  function toggle() {
    enabled = blocked || !enabled
    blocked = false
    try { win.localStorage.setItem(muteKey, enabled ? '0' : '1') } catch {}
    if (enabled) play()
    else {
      stop()
      update('off')
    }
  }

  function unlock(event) {
    if (!blocked || event.target.closest?.('.soundtrack')) return
    // Mouse activation happens on press. Touch and pen activate on release.
    if (event.type === 'pointerdown' && event.pointerType !== 'mouse') return
    if (event.type === 'pointerup' && event.pointerType === 'mouse') return
    if (event.type === 'keydown' &&
        (event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
         ['Tab', 'Escape', 'Shift', 'Control', 'Alt', 'Meta'].includes(event.key))) return
    play()
  }

  function visibility() {
    if (doc.hidden) stop()
    else if (!blocked && (!audio || audio.paused)) play()
  }

  function leave() {
    if (enabled && audio) {
      try {
        win.sessionStorage.setItem(positionKey, JSON.stringify({
          time: audio.currentTime, at: Date.now(),
        }))
      } catch {}
    }
    enabled = blocked = false
    stop()
  }

  function restore() {
    enabled = true
    try { enabled = win.localStorage.getItem(muteKey) !== '1' } catch {}
    if (!enabled) return update('off')
    let saved
    try {
      saved = JSON.parse(win.sessionStorage.getItem(positionKey))
      win.sessionStorage.removeItem(positionKey)
    } catch {}
    play()
    if (audio && saved && Date.now() - saved.at < 30000 &&
        doc.referrer.startsWith(win.location.origin + '/') && Number.isFinite(saved.time)) {
      audio.currentTime = saved.time
    }
  }

  function pageshow(event) {
    if (event.persisted) restore()
  }

  restore()
  doc.addEventListener('visibilitychange', visibility)
  for (const type of gestures) doc.addEventListener(type, unlock, true)
  win.addEventListener('pagehide', leave)
  win.addEventListener('pageshow', pageshow)
  return {
    toggle,
    dispose() {
      enabled = false
      stop()
      doc.removeEventListener('visibilitychange', visibility)
      for (const type of gestures) doc.removeEventListener(type, unlock, true)
      win.removeEventListener('pagehide', leave)
      win.removeEventListener('pageshow', pageshow)
    },
  }
}
