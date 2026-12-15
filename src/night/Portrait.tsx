import type { ScenarioId } from '../scenarios'
// Small two-ink portraits for the field terminal.
export function Portrait({ who }: { who: ScenarioId | 'crew' }) {
  const medic = who === 'hospital',
    water = who === 'water',
    radio = who === 'radio'
  const ink = '#182725',
    skin = '#c9b894',
    shadow = '#847e65',
    light = medic
      ? '#cddcbc'
      : water
        ? '#eda95c'
        : radio
          ? '#89bcae'
          : '#c9815d'
  return (
    <svg className="n-face" viewBox="0 0 72 84" aria-hidden>
      <rect width="72" height="84" fill="#435653" />
      <circle cx="36" cy="36" r="32" fill="#63746a" />
      <path
        fill={ink}
        d="M2 84L7 68 23 59 14 55Q4 6 35 6Q66 3 57 56L50 61 67 69 72 84Z"
      />
      <path fill={shadow} d="M27 45H45V64L38 75 28 64Z" />
      <path fill={light} d="M4 84L9 70 26 60 39 76 48 60 65 69 70 84Z" />
      <path
        fill={skin}
        d={
          water
            ? 'M15 27L55 23 54 46 48 57 33 60 21 51Z'
            : 'M18 29L33 13 54 26 51 46 41 57 34 57 22 47Z'
        }
      />
      <path
        fill={shadow}
        d="M42 22L54 25 51 46 41 57 35 57 43 50 46 39 40 33ZM33 35L32 44 38 44Z"
      />
      <path
        stroke={ink}
        strokeWidth="2"
        fill="none"
        d="M22 33L30 32M39 32L47 33M25 36H30M40 36H45M31 49L40 48"
      />
      {medic ? (
        <>
          <path fill={light} d="M16 28L14 12 50 6 55 21Z" />
          <path stroke={ink} strokeWidth="4" d="M34 11V23M28 17H40" />
          <path
            fill="none"
            stroke={ink}
            d="M20 33L32 34 31 40 22 40ZM37 34L49 33 47 40 38 40ZM32 35H37"
          />
        </>
      ) : water ? (
        <>
          <path fill={light} d="M11 25Q13 4 34 6Q54 3 59 23L64 25 13 29Z" />
          <path
            fill={ink}
            d="M19 41L30 50 31 46 40 46 44 50 53 39 52 55 41 63 26 60Z"
          />
          <path stroke={ink} strokeWidth="3" d="M30 7L32 21M40 7L42 21" />
        </>
      ) : radio ? (
        <>
          <path
            stroke={light}
            strokeWidth="4"
            d="M12 37Q8 6 34 6Q62 4 59 37"
            fill="none"
          />
          <path stroke={ink} strokeWidth="8" d="M14 30V45M56 30V45" />
          <path
            stroke={light}
            strokeWidth="2"
            d="M56 37L52 50H41"
            fill="none"
          />
        </>
      ) : (
        <>
          <path fill={light} d="M13 26Q15 6 36 7Q58 8 58 26Z" />
          <path
            fill={ink}
            d="M11 23H63L59 29H11ZM24 48L35 44 48 48 41 51 35 48 30 51Z"
          />
        </>
      )}
      {Array.from({ length: 21 }, (_, i) => (
        <path key={i} d={'M0 ' + i * 4 + 'h72'} stroke={ink} opacity=".2" />
      ))}
    </svg>
  )
}
