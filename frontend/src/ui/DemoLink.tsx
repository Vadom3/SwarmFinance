import { Play } from 'lucide-react'

export function DemoLink({ label = 'Watch demo' }: { label?: string }) {
  return <a className="demo-link" href="/demo/" target="_blank" rel="noopener noreferrer"
    aria-label={label} title={label}>
    <Play size={16} fill="currentColor" aria-hidden="true" />
    <span>{label}</span>
  </a>
}
