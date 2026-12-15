export function ProgressRing({ value, label }: { value: number; label: string }) {
  return <div className="progressRing" role="progressbar" aria-label={label}
    aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="44" />
      <circle cx="50" cy="50" r="44" pathLength="100" strokeDasharray={value + ' 100'} />
    </svg>
    <strong>{value}%</strong>
  </div>
}
