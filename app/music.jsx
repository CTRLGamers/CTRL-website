'use client'

import { useEffect, useRef, useState } from 'react'
import { VolumeX, Volume2 } from 'lucide-react'
import { loungePlayer } from '../lib/lounge-player.mjs'

export default function MusicButton() {
  const player = useRef(null)
  const [state, setState] = useState('off')
  useEffect(() => {
    const control = loungePlayer(window, setState)
    player.current = control
    return control.dispose
  }, [])
  const active = state === 'on' || state === 'starting'
  const label = state === 'blocked' ? 'Start background music' : active ? 'Mute background music' : 'Unmute background music'
  return (
    <button type="button" className="circle soundtrack" aria-label={label}
      title={label} data-active={active} onClick={() => player.current?.toggle()}>
      {active ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}
      <span role="status">
        {state === 'blocked' && 'Tap for music'}
        {state === 'error' && 'Music unavailable. Tap to retry.'}
      </span>
    </button>
  )
}
