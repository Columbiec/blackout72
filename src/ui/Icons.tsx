import type { SVGProps } from 'react'

const paths: Record<string, string> = {
  source: 'M13 2 4.5 13H11l-1 9 9.5-12H13z',
  power: 'M12 2v9M6.3 5.6a8 8 0 1 0 11.4 0',
  hospital: 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z',
  homes: 'M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6',
  water: 'M12 3s-6 7-6 11a6 6 0 0 0 12 0c0-4-6-11-6-11ZM9 15a3 3 0 0 0 3 3',
  relay: 'M3 12h5m8 0h5M8 7h8v10H8zM12 4v3m0 10v3',
  battery: 'M2 7h18v10H2zM20 10h2v4h-2M6 10v4m4-4v4m4-4v4',
  warehouse: 'M3 11 12 5l9 6v9H3zM7 20v-6h10v6m-10-3h10',
  comms: 'M12 13v8M9 21h6m-4-10h2v2h-2zM6 7a7 7 0 0 0 0 10M18 7a7 7 0 0 1 0 10M3 4a11 11 0 0 0 0 16M21 4a11 11 0 0 1 0 16',
  fire: 'M13 3c3 5-.9 6 1 8 2 0 3-2 3-2 4 5 1 12-5 12-5 0-8-4-6-8 1 1 2 1 2 1-1-5 4-6 5-11Z',
  shelter: 'M12 3 3 7l2 9c2 3 5 5 7 6 2-1 5-3 7-6l2-9zM8 12l3 3 5-5',
  fuel: 'M4 20V4h10v16M3 20h13M6 7h6v5H6zm8 7h2c2 0 1 5 3 5s2-2 2-3v-6l-3-3',
  parts: 'm14 6 3 3 4-4c1 4-2 7-6 7l-7 8-4-4 8-7c0-4 3-7 7-6z',
  actions: 'M3 12h18m-14-5h10M7 17h10M6 10v4m6-4v4m6-4v4',
  stability: 'M2 12h5l3-7 4 14 3-7h5',
  trust: 'M4 5h16v12h-9l-5 4v-4H4zM8 11h.01m4 0h.01m4 0h.01',
  settings: 'M3 6h18M3 12h18M3 18h18M8 3v6m8 0v6m-6 0v6',
  undo: 'm8 5-5 5 5 5M3 10h11a5 5 0 0 1 0 10h-2',
  next: 'M3 12h17m-7-7 7 7-7 7',
  close: 'm5 5 14 14m0-14L5 19',
  check: 'm5 12 4 4L19 6',
  alert: 'M12 3 2 21h20ZM12 9v5m0 3h.01',
  signal: 'M4 20v-3m5 3v-7m5 7V9m5 11V4',
  move: 'M12 3v18M3 12h18M9 6l3-3 3 3M6 9l-3 3 3 3m9 3-3 3-3-3m9-9 3 3-3 3',
  link: 'M9 15 15 9M6 11l-3 3a4 4 0 0 0 6 6l3-3m0-10 3-3a4 4 0 0 1 6 6l-3 3',
  book: 'M4 4h7v16H4zm9 0h7v16h-7z',
  menu: 'M4 6h16M4 12h16M4 18h16',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18ZM3 12h18m-9-9c4 5 4 13 0 18m0-18c-4 5-4 13 0 18',
}

export function Icon({ name, ...props }: SVGProps<SVGSVGElement> & { name: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d={paths[name] ?? paths.relay}/>
    </svg>
  )
}

export function Logo({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
    <path d="M1 1h46v46H1z" fill="none" stroke="currentColor" strokeWidth="2"/>
    <path d="M6 12h9l5 8h7l5-8h10M6 36h9l5-8h7l5 8h10" stroke="currentColor" strokeWidth="2" fill="none"/>
    <path d="m27 6-9 19h8l-5 17 12-22h-9z" fill="currentColor"/>
  </svg>
}
