import psuSeal from '../assets/psu-seal.png'
import nprcLogo from '../assets/nprc-logo.png'

// Partido State University seal and Natural Products Research Center logo, side by side
export default function Logos({ size = 44, className = '' }) {
  return (
    <span className={`logos ${className}`} style={{ '--logo': `${size}px` }}>
      <span className="logo-tile seal">
        <img src={psuSeal} alt="Partido State University seal" width={size} height={size} />
      </span>
      <span className="logo-tile nprc">
        <img src={nprcLogo} alt="Natural Products Research Center logo" width={size} height={size} />
      </span>
    </span>
  )
}

export function NprcLogo({ size = 40, className = '' }) {
  return <img className={className} src={nprcLogo} alt="Natural Products Research Center logo" width={size} height={size} />
}
