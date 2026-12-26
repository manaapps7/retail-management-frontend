import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '../ui.jsx'

function ReceiptMascot() {
  return (
    <div className="nf-scene" aria-hidden="true">
      <span className="nf-digit">4</span>

      <svg className="nf-cartoon" viewBox="0 0 240 240" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="nfPaper" x1="60" y1="30" x2="180" y2="195" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#e0f2fe" />
          </linearGradient>
          <linearGradient id="nfSky" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#0284c7" />
          </linearGradient>
          <linearGradient id="nfOrange" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fb923c" />
            <stop offset="100%" stopColor="#ea580c" />
          </linearGradient>
          <linearGradient id="nfLens" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#bae6fd" stopOpacity="0.45" />
          </linearGradient>
        </defs>

        {/* Soft breathing floor shadow */}
        <ellipse className="nf-shadow" cx="120" cy="214" rx="54" ry="10" fill="#0284c7" opacity="0.16" />

        {/* Floating question bubbles */}
        <g className="nf-q1">
          <circle cx="42" cy="54" r="15" fill="#e0f2fe" stroke="#bae6fd" strokeWidth="2" />
          <text x="42" y="60" textAnchor="middle" fill="#0284c7" fontFamily="Outfit, sans-serif" fontWeight="800" fontSize="18">?</text>
        </g>
        <g className="nf-q2">
          <circle cx="198" cy="48" r="12" fill="#ffedd5" stroke="#fed7aa" strokeWidth="2" />
          <text x="198" y="53" textAnchor="middle" fill="#ea580c" fontFamily="Outfit, sans-serif" fontWeight="800" fontSize="14">?</text>
        </g>

        {/* Twinkling sparkles */}
        <path className="nf-spark s1" d="M204 108l3 8 8 3-8 3-3 8-3-8-8-3 8-3 3-8z" fill="#f97316" />
        <path className="nf-spark s2" d="M36 126l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5z" fill="#0284c7" />
        <circle className="nf-dot" cx="182" cy="142" r="4" fill="#38bdf8" />
        <circle className="nf-dot d2" cx="56" cy="92" r="3.5" fill="#fb923c" />

        {/* Main bouncing cartoon character */}
        <g className="nf-hero">
          {/* Left waving arm */}
          <g className="nf-arm-l">
            <path d="M68 122 C 48 118, 38 104, 34 88" stroke="#0f172a" strokeWidth="6" strokeLinecap="round" fill="none" />
            <circle cx="33" cy="85" r="7.5" fill="#fb923c" stroke="#0f172a" strokeWidth="3.5" />
          </g>

          {/* Legs & cute sneakers */}
          <g className="nf-leg-l">
            <path d="M100 176 L 96 196" stroke="#0f172a" strokeWidth="6" strokeLinecap="round" />
            <rect x="80" y="193" width="24" height="12" rx="6" fill="url(#nfOrange)" stroke="#0f172a" strokeWidth="3.5" />
            <line x1="87" y1="199" x2="96" y2="199" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
          </g>
          <g className="nf-leg-r">
            <path d="M140 176 L 144 196" stroke="#0f172a" strokeWidth="6" strokeLinecap="round" />
            <rect x="136" y="193" width="24" height="12" rx="6" fill="url(#nfSky)" stroke="#0f172a" strokeWidth="3.5" />
            <line x1="144" y1="199" x2="153" y2="199" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
          </g>

          {/* Receipt body with zig-zag bottom */}
          <path
            d="M72 48 C72 40 78 34 86 34 H154 C162 34 168 40 168 48 V174 L156 164 L144 176 L132 164 L120 176 L108 164 L96 176 L84 164 L72 174 Z"
            fill="url(#nfPaper)"
            stroke="#0f172a"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />

          {/* Top accent header strip (looks like a real ManaBill receipt) */}
          <path
            d="M74.5 50 C74.5 42.5 80 36.5 87.5 36.5 H152.5 C160 36.5 165.5 42.5 165.5 50 V61 H74.5 Z"
            fill="url(#nfSky)"
          />
          <rect x="92" y="45" width="38" height="7" rx="3.5" fill="#ffffff" opacity="0.9" />
          <circle cx="146" cy="48.5" r="4" fill="#fb923c" />

          {/* Cheeky blush */}
          <ellipse cx="91" cy="112" rx="7" ry="4.5" fill="#fb923c" opacity="0.32" />
          <ellipse cx="149" cy="112" rx="7" ry="4.5" fill="#fb923c" opacity="0.32" />

          {/* Blinking cartoon eyes */}
          <g className="nf-eyes">
            <circle cx="102" cy="96" r="10.5" fill="#ffffff" stroke="#0f172a" strokeWidth="3.5" />
            <circle cx="138" cy="96" r="10.5" fill="#ffffff" stroke="#0f172a" strokeWidth="3.5" />
            <g className="nf-pupils">
              <circle cx="105" cy="95" r="4.8" fill="#0f172a" />
              <circle cx="107" cy="93" r="1.7" fill="#ffffff" />
              <circle cx="141" cy="95" r="4.8" fill="#0f172a" />
              <circle cx="143" cy="93" r="1.7" fill="#ffffff" />
            </g>
          </g>

          {/* Expressive raised eyebrows */}
          <path d="M92 80 Q101 74 110 79" stroke="#0f172a" strokeWidth="3.5" strokeLinecap="round" fill="none" />
          <path d="M130 80 Q139 73 148 79" stroke="#0f172a" strokeWidth="3.5" strokeLinecap="round" fill="none" />

          {/* Cute puzzled "o" mouth */}
          <ellipse cx="120" cy="115" rx="6" ry="5" fill="#0f172a" />
          <ellipse cx="120" cy="116.5" rx="3.2" ry="2.2" fill="#fb923c" />

          {/* Printed receipt lines at bottom */}
          <rect x="88" y="135" width="42" height="5" rx="2.5" fill="#bae6fd" />
          <rect x="136" y="135" width="16" height="5" rx="2.5" fill="#7dd3fc" />
          <rect x="88" y="146" width="32" height="5" rx="2.5" fill="#bae6fd" />
          <rect x="128" y="146" width="24" height="5" rx="2.5" fill="#fed7aa" />

          {/* Right arm holding animated magnifying glass */}
          <g className="nf-arm-r">
            <path d="M170 124 C 186 122, 192 114, 194 102" stroke="#0f172a" strokeWidth="6" strokeLinecap="round" fill="none" />
            <line x1="184" y1="112" x2="171" y2="128" stroke="#0f172a" strokeWidth="7" strokeLinecap="round" />
            <line x1="183" y1="113" x2="173" y2="126" stroke="url(#nfOrange)" strokeWidth="4" strokeLinecap="round" />
            <circle cx="195" cy="95" r="20" fill="url(#nfLens)" stroke="#0f172a" strokeWidth="4.5" />
            <circle cx="195" cy="95" r="15" stroke="#0284c7" strokeWidth="2.5" opacity="0.55" />
            <path d="M185 88 C188 83, 194 82, 199 84" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="192" cy="108" r="6.5" fill="#fb923c" stroke="#0f172a" strokeWidth="3.2" />
          </g>
        </g>
      </svg>

      <span className="nf-digit">4</span>
    </div>
  )
}

export default function NotFound({ fullScreen = false, homeTo = '/dashboard', homeLabel = 'Back to Dashboard' }) {
  const navigate = useNavigate()

  const content = (
    <div className="nf-card card">
      <div className="nf-badge">Error 404</div>
      <ReceiptMascot />
      <h1>
        Oops! Page <span className="text-gradient">not found</span>
      </h1>
      <p className="nf-sub">
        Looks like this receipt wandered off the counter. The page you are looking for doesn&apos;t exist or has moved.
      </p>
      <div className="nf-actions">
        <Link to={homeTo} className="btn primary">
          <Icon name="dashboard" size={16} />
          {homeLabel}
        </Link>
        <button
          type="button"
          className="btn"
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate(homeTo))}
        >
          <Icon name="refresh" size={15} />
          Go back
        </button>
      </div>
    </div>
  )

  return <div className={'nf-wrap' + (fullScreen ? ' full' : '')}>{content}</div>
}
