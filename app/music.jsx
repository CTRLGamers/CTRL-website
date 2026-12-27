'use client'

import { useEffect, useRef, useState } from 'react'
import { Music, Pause } from 'lucide-react'
import { loungePlayer } from '../lib/lounge-player.mjs'

export default function MusicButton() {
  const player = useRef(null)
  const [state, setState] = useState('off')
  useEffect(() => {
    const control = loungePlayer(window, setState)
    player.current = control
    return control.dispose
  }, [])
  const active = state === 'on'
  const label = active ? 'Pause background music' : 'Play background music'
  return (
    <button type="button" className="circle soundtrack" aria-label={label}
      title={label} data-active={active} onClick={() => player.current?.toggle()}>
      {active ? <Pause aria-hidden /> : <Music aria-hidden />}
      <span role="status">
        {state === 'error' && 'Music unavailable. Tap to retry.'}
      </span>
    </button>
  )
}
