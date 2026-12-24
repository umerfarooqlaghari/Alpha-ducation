export function HeroArt() {
  return (
    <svg
      viewBox="0 0 560 440"
      role="img"
      aria-label="A video lesson playing on a laptop, with a certificate beside it"
      className="w-full font-sans"
    >
      <circle cx="300" cy="225" r="205" fill="#005a38" />
      <path d="M60 96c10-14 22-20 36-22M46 124c8-6 16-9 26-10M84 58c6-10 14-16 24-19" fill="none" stroke="#ff6242" strokeWidth="7" strokeLinecap="round" />

      <rect x="86" y="112" width="390" height="250" rx="16" fill="#0b1f18" />
      <rect x="102" y="128" width="358" height="218" rx="5" fill="#fff" />
      <rect x="102" y="128" width="238" height="164" fill="#ff6242" />
      <circle cx="221" cy="210" r="37" fill="#fff" />
      <path d="M210 191v38l32-19z" fill="#0b1f18" />
      <rect x="118" y="308" width="206" height="9" rx="4.500" fill="#c9d9d0" />
      <rect x="118" y="308" width="128" height="9" rx="4.500" fill="#00794c" />
      <circle cx="246" cy="312.500" r="9" fill="#00794c" />
      {[150, 186, 222, 258].map((y, i) => (
        <g key={y}>
          <circle cx="363" cy={y + 5} r="9" fill={i < 2 ? "#00794c" : "#c9d9d0"} />
          {i < 2 && <path d={`m358.500 ${y + 5} 3.300 3.500 6-7`} fill="none" stroke="#fff" strokeWidth="2.500" strokeLinecap="round" />}
          <rect x="382" y={y} width={[62, 50, 64, 44][i]} height="10" rx="5" fill={i === 2 ? "#0b1f18" : "#c9d9d0"} />
        </g>
      ))}
      <path d="M40 362h482l-22 26a14 14 0 0 1-11 5H73a14 14 0 0 1-11-5z" fill="#ffc91f" />
      <path d="M236 362h90l-7 11h-76z" fill="#0b1f18" />

      <g transform="rotate(5 440 330)">
        <rect x="346" y="262" width="196" height="138" rx="4" fill="#fff" />
        <rect x="355" y="271" width="178" height="120" fill="none" stroke="#00794c" strokeWidth="3" />
        <text x="370" y="298" fontSize="13" fontWeight="700" fill="#00794c">Certificate</text>
        <rect x="368" y="327" width="122" height="11" fill="#ffc91f" />
        <text x="370" y="335" fontSize="22" fontWeight="800" fill="#0b1f18">Your name</text>
        <rect x="370" y="358" width="84" height="7" rx="3.500" fill="#c9d9d0" />
        <circle cx="507" cy="364" r="15" fill="#ff6242" />
      </g>

      <circle cx="452" cy="82" r="66" fill="#ffc91f" />
      <text x="452" y="68" textAnchor="middle" fontSize="17" fontWeight="600" fill="#0b1f18">First courses</text>
      <text x="452" y="93" textAnchor="middle" fontSize="23" fontWeight="800" fill="#0b1f18">coming</text>
      <text x="452" y="117" textAnchor="middle" fontSize="23" fontWeight="800" fill="#0b1f18">soon</text>
      <path d="M368 48c-30-16-66-8-80 24m-10-16 9 18 18-9" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
