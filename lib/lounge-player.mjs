// Only carry playback across navigations in this tab, never a fresh visit.
export function loungePlayer(win, update) {
  const doc = win.document
  const key = 'ctrl:music'
  let audio, wanted = false, attempt = 0

  function stop() {
    attempt++
    audio?.pause()
  }

  function play() {
    if (doc.hidden || !wanted) return
    const id = ++attempt
    update('on')
    audio.play().catch((error) => {
      if (attempt !== id) return
      wanted = false
      update(error.name === 'NotAllowedError' ? 'off' : 'error')
      audio = null
    })
  }

  function toggle(position = 0) {
    wanted = !wanted
    if (!wanted) {
      stop()
      update('off')
      return
    }
    if (!audio) {
      audio = new win.Audio('/media/ctrl-loop.mp3')
      audio.loop = true
      audio.volume = 0.55
      if (position > 0) audio.currentTime = position
      audio.onpause = () => {
        if (wanted && !doc.hidden && audio?.paused) {
          wanted = false
          update('off')
        }
      }
    }
    play()
  }

  function visibility() {
    if (doc.hidden) stop()
    else if (audio?.paused) play()
  }

  function leave() {
    if (wanted) {
      try { win.sessionStorage.setItem(key, JSON.stringify({ time: audio.currentTime, at: Date.now() })) } catch {}
    }
    wanted = false
    stop()
    update('off')
  }

  function restore() {
    let saved
    try {
      saved = JSON.parse(win.sessionStorage.getItem(key))
      win.sessionStorage.removeItem(key)
    } catch { return }
    if (saved && Date.now() - saved.at < 30000 && !wanted && doc.referrer.startsWith(win.location.origin + '/')) {
      audio = null
      toggle(saved.time)
    }
  }

  restore()
  doc.addEventListener('visibilitychange', visibility)
  win.addEventListener('pagehide', leave)
  win.addEventListener('pageshow', restore)
  return {
    toggle,
    dispose() {
      wanted = false
      stop()
      doc.removeEventListener('visibilitychange', visibility)
      win.removeEventListener('pagehide', leave)
      win.removeEventListener('pageshow', restore)
    },
  }
}
