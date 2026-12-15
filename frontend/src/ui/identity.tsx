export function Brand() {
  return <div className="brand flex items-center gap-3">
    <span className="mark flex items-end gap-1" aria-hidden="true"><i /><i /><i /></span>
    SwarmFinance
  </div>
}

export function Robot({ index }: { index: number }) {
  return <span aria-hidden className="robot" style={{ backgroundPosition: (index % 2 * 100) + '% ' + (index > 1 ? 100 : 0) + '%' }} />
}
