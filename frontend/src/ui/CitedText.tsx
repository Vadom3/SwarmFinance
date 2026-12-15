import type { ReactNode } from 'react'

type Props = {
  text: string
  heading: string
  sources?: { title: string; url: string; published_at?: string }[]
  citations?: { at: number; source: number }[]
}

export function CitedText({ text, heading, sources = [], citations = [] }: Props) {
  const links = sources.map(source => {
    try {
      const url = new URL(source.url)
      if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null
      return { title: source.title, href: url.href, host: url.hostname, published: source.published_at }
    } catch { return null }
  })
  // Provider anchors are counted in Unicode code points, not UTF-16 code units.
  const chars = Array.from(text)
  const content: ReactNode[] = []
  let cursor = 0
  for (const { at, source } of citations) {
    const link = links[source]
    if (!link || at < cursor) continue
    content.push(chars.slice(cursor, at).join(''))
    content.push(<a className="citation" key={content.length} href={link.href} title={link.title}
      aria-label={heading + ' ' + (source + 1) + ' · ' + link.host} target="_blank" rel="noopener noreferrer">
      [{source + 1}]
    </a>)
    cursor = at
  }
  return <>
    <p>{content}{chars.slice(cursor).join('')}</p>
    {links.some(Boolean) && <div className="sources">
      <strong>{heading}</strong>
      {links.map((link, index) => link && <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">
        <span>{index + 1} · {link.host} ↗</span>{link.title}
        {link.published && <time dateTime={link.published}> · {new Date(link.published).toLocaleString(
          document.documentElement.lang, { dateStyle: 'medium', timeStyle: 'short' },
        )}</time>}
      </a>)}
    </div>}
  </>
}
