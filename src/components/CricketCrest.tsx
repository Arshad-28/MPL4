interface CricketCrestProps {
  className?: string
}

export function CricketCrest({ className = 'w-12 h-12' }: CricketCrestProps) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="mplGold" x1="12" y1="8" x2="108" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE17D" />
          <stop offset="45%" stopColor="#F5B700" />
          <stop offset="100%" stopColor="#B87D00" />
        </linearGradient>
        <linearGradient id="mplNavy" x1="20" y1="12" x2="100" y2="108" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#17274A" />
          <stop offset="100%" stopColor="#070D1B" />
        </linearGradient>
      </defs>
      {/* Outer Shield */}
      <path
        d="M60 6L106 22V56C106 84 86 104 60 114C34 104 14 84 14 56V22L60 6Z"
        fill="url(#mplNavy)"
        stroke="url(#mplGold)"
        strokeWidth="4"
      />
      <path
        d="M60 14L98 27V55C98 79 81 96 60 105C39 96 22 79 22 55V27L60 14Z"
        stroke="url(#mplGold)"
        strokeOpacity="0.35"
        strokeWidth="1.5"
      />
      {/* Crossed Bats */}
      <g stroke="url(#mplGold)" strokeWidth="4.5" strokeLinecap="round">
        <line x1="35" y1="82" x2="80" y2="33" />
        <line x1="85" y1="82" x2="40" y2="33" />
      </g>
      <g stroke="#FDE68A" strokeWidth="7" strokeLinecap="round" strokeOpacity="0.9">
        <line x1="39" y1="77" x2="54" y2="61" />
        <line x1="81" y1="77" x2="66" y2="61" />
      </g>
      {/* Center Cricket Ball */}
      <circle cx="60" cy="54" r="15" fill="url(#mplGold)" stroke="#070D1B" strokeWidth="3" />
      <path
        d="M51 43C57 50 57 58 51 65M69 43C63 50 63 58 69 65"
        stroke="#0B1324"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Crown Stars */}
      <path
        d="M60 22L62.2 26.8L67.5 27.3L63.5 30.8L64.7 36L60 33.2L55.3 36L56.5 30.8L52.5 27.3L57.8 26.8L60 22Z"
        fill="url(#mplGold)"
      />
    </svg>
  )
}
