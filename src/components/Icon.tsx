const P: Record<string, string[]> = {
  home: ['M4 12l8-8 8 8', 'M6 10.5v8.5a1 1 0 001 1h3.5v-5h3v5H17a1 1 0 001-1v-8.5'],
  calendar: ['M4 5.5A1.5 1.5 0 015.5 4h13A1.5 1.5 0 0120 5.5v13a1.5 1.5 0 01-1.5 1.5h-13A1.5 1.5 0 014 18.5z', 'M8 2v4M16 2v4M4 9h16'],
  pill: ['M6 10.5a4.5 4.5 0 014.5-4.5h3a4.5 4.5 0 010 9h-3A4.5 4.5 0 016 10.5z', 'M13.5 6v9'],
  flask: ['M9 3h6M10 3v5.5L5 18a2 2 0 002 3h10a2 2 0 002-3l-5-9.5V3'],
  menu: ['M4 6h16M4 12h16M4 18h16'],
  plus: ['M12 5v14M5 12h14'],
  close: ['M6 6l12 12M18 6L6 18'],
  chevronR: ['M9 6l6 6-6 6'],
  chevronL: ['M15 6l-6 6 6 6'],
  lock: ['M7 11V7a5 5 0 0110 0v4', 'M5 11h14a1 1 0 011 1v8a1 1 0 01-1 1H5a1 1 0 01-1-1v-8a1 1 0 011-1z'],
  shield: ['M12 3L4 7v5c0 5.25 3.38 9.5 8 11 4.62-1.5 8-5.75 8-11V7z'],
  check: ['M5 12l5 5L20 7'],
  search: ['M11 19a8 8 0 100-16 8 8 0 000 16z', 'M21 21l-4.35-4.35'],
  user: ['M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2', 'M12 3a4 4 0 100 8 4 4 0 000-8z'],
  edit: ['M17 3a2.12 2.12 0 013 3L7.5 18.5 2 22l1.5-5.5z'],
  trash: ['M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2', 'M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6'],
  alert: ['M12 9v4m0 4h.01', 'M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z'],
  clock: ['M12 21a9 9 0 110-18 9 9 0 010 18z', 'M12 7v5l3 3'],
  refresh: ['M1 4v6h6m16 10v-6h-6', 'M20.49 9A9 9 0 005.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 013.51 15'],
  archive: ['M21 8v13H3V8', 'M1 3h22v5H1z', 'M10 12h4'],
  download: ['M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4', 'M7 10l5 5 5-5', 'M12 15V3'],
  chart: ['M3 3v18h18', 'M7 15l4-5 3 3 5-7'],
  fingerprint: ['M12 11a4 4 0 00-4 4v3', 'M12 11a4 4 0 014 4v1', 'M12 7a8 8 0 00-8 8v1', 'M12 7a8 8 0 018 8', 'M12 15v5'],
}

export type IconName = keyof typeof P

export function Icon({
  name,
  size = 24,
  className = '',
}: {
  name: string
  size?: number
  className?: string
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {P[name]?.map((d, i) => <path key={i} d={d} />)}
    </svg>
  )
}
