const P: Record<string, string> = {
  cube: 'M12 2 3 7v10l9 5 9-5V7z|m3 7 9 5 9-5M12 12v10',
  top: 'M4 4h16v16H4z|M4 12h16',
  front: 'M4 8h16v12H4z|M8 8V4h8v4',
  side: 'M4 20V8l6-4h10v12l-6 4z|M14 20V8m0 0H4m10 0 6-4',
  fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  ruler: 'm3 17 14-14 4 4L7 21z|m7 13 2 2m1-5 2 2m1-5 2 2',
  cut: 'M3 12h18|M6 6h12v12H6z',
  grid: 'M3 9h18M3 15h18M9 3v18M15 3v18',
  edges: 'M12 2 3 7v10l9 5 9-5V7z',
  send: 'M5 12h13M13 6l6 6-6 6',
  undo: 'M9 14 4 9l5-5|M4 9h11a5 5 0 0 1 0 10h-3',
  redo: 'm15 14 5-5-5-5|M20 9H9a5 5 0 0 0 0 10h3',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  save: 'M5 3h11l3 3v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z|M7 3v6h8V3M7 21v-7h10v7',
  down: 'M12 4v11m-5-5 5 5 5-5M5 20h14',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z|M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  moon: 'M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z|M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z|m20 20-3.5-3.5',
  chev: 'm9 6 6 6-6 6',
  reset: 'M3 12a9 9 0 1 0 3-6.7L3 8|M3 3v5h5',
  check: 'm5 12 5 5 9-10',
  warn: 'M12 3 2 20h20z|M12 10v4m0 3v.5',
  spark: 'M12 3v4m0 10v4M3 12h4m10 0h4M6 6l2.5 2.5m7 7L18 18M6 18l2.5-2.5m7-7L18 6',
  x: 'M6 6l12 12M18 6 6 18',
  lock: 'M6 11h12v10H6z|M8 11V7a4 4 0 0 1 8 0v4',
  unlock: 'M6 11h12v10H6z|M8 11V7a4 4 0 0 1 7.5-2',
  plus: 'M12 5v14M5 12h14',
  layers: 'm12 2 10 5-10 5L2 7z|m2 17 10 5 10-5|m2 12 10 5 10-5',
  compare: 'M12 3v18|M5 7h4v10H5zM15 7h4v10h-4z',
  image: 'M3 5h18v14H3z|m3 16 5-5 4 4 3-3 6 6|M15.5 9.5a1.5 1.5 0 1 0 0-.01',
  measure: 'M4 20 20 4|M4 15v5h5M20 9V4h-5',
  printer: 'M6 9V3h12v6|M6 18H4v-7h16v7h-2|M8 14h8v7H8z',
  template: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z|M12 7v5l3 2',
  file: 'M6 2h9l5 5v15H6z|M14 2v6h6',
  stop: 'M6 6h12v12H6z',
};

export function Icon({ name, size = 16, className = '' }: { name: keyof typeof P | string; size?: number; className?: string }) {
  return (
    <svg className={`i ${className}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {(P[name] ?? '').split('|').map((d, i) => <path key={i} d={d} />)}
    </svg>
  );
}
