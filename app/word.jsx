export const Word = () => (
  <svg viewBox="0 0 436 224" className="word">
    <defs>
      <linearGradient id="spectrum" x1="0%" x2="98%" y1="62%" y2="30%">
        <stop stopColor="#20f7ff" />
        <stop offset=".32" stopColor="#47c1ff" />
        <stop offset=".63" stopColor="#ac7bff" />
        <stop offset="1" stopColor="#ff54df" />
      </linearGradient>
    </defs>
    <g transform="translate(20 1) skewX(-5)">
      <g fill="#fcfcff">
        <path
          fillRule="evenodd"
          d="M1 1H109L103 24H67V99H40V24H1Z M80 99L122 1H157L200 99H171L164 82H114L107 99ZM122 61H156L139 20Z M208 1H234V38H247L281 1H313L267 48L315 99H281L247 61H234V99H208Z M319 1H414V23H345V39H405V60H345V77H414V99H319Z"
        />
      </g>
      <g transform="translate(0 113) scale(1.04 1.09)" fill="url(#spectrum)">
        <path d="M101 1H50a49 49 0 0 0 0 98h60L92 77H51a27 27 0 0 1 0-54h35Z M112 1h90l-15 22h-29v76h-25V23H97Z M214 1h49c42 0 51 49 18 62l33 36h-33l-29-33h-27v33h-24V45h61c15 0 15-22 0-22h-63Z M310 1h25v68q0 8 8 8h40l18 22h-61q-30 0-30-29Z" />
      </g>
    </g>
  </svg>
)
export const Ribbon = () => (
  <div className="ribbon">
    <span className="val">
      <svg viewBox="0 0 34 28">
        <path d="M0 0l23 28H12L0 13Zm34 0v13l-5 6H18Z" />
      </svg>
      VALORANT
    </span>
    <span className="cs">
      COUNTER<span>STRIKE</span>
      <b>2</b>
    </span>
    <span className="dota">
      <svg viewBox="0 0 28 28">
        <path
          d="M0 0h28v28H0z M3 4l6 11 15 9-8-13Zm10 0 10 5 1-6Zm-9 13-1 7h8Z"
          fillRule="evenodd"
        />
      </svg>
      DOTA 2
    </span>
    <span className="tek">TEKKEN 8</span>
    <span className="war">
      <small>CALL OF DUTY</small>WARZONE
    </span>
    <span className="elden">ELDEN RING</span>
    <span className="mar">
      <small>MARVEL</small> RIVALS
    </span>
  </div>
)
