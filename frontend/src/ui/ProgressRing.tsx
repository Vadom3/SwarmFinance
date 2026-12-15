export function ProgressRing({ value, label, center }: { value: number; label: string; center?: string }) {
  return <div className="progressRing" role="progressbar" aria-label={label}
    aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} aria-valuetext={center}>
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="44" />
      {value > 0 && <circle cx="50" cy="50" r="44" pathLength="100" strokeDasharray={value + ' 100'} />}
    </svg>
    <strong>{center ?? value + '%'}</strong>
  </div>
}
