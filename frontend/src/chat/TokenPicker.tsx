import { useState } from 'react'
import type { Labels } from '../models'
import { useAssets, reference } from '../useAssets'
import { Modal } from '../ui/Modal'
import { Button, Field } from '../ui/controls'

type Props = { t: Labels; onPick: (text: string) => void; onDismiss: () => void }

export function TokenPicker({ t, onPick, onDismiss }: Props) {
  const [query, setQuery] = useState('')
  const { rows, error, retry } = useAssets(query.trim())
  return <Modal title={t.pickToken} closeLabel={t.close} onDismiss={onDismiss} sheet className="picker tokens">
    <Field label={t.findToken} value={query} type="search" autoComplete="off" maxLength={255}
      onChange={event => setQuery(event.target.value)} />
    {error ? <Button onClick={retry}>{t.reload}</Button> : !rows ? <p>…</p> :
      !rows.length ? <p>{query.trim() ? t.noToken : t.emptyCharts}</p> :
        rows.map(asset => <Button key={asset.coin_id} onClick={() => onPick(reference(asset))}>
          <span><strong>{asset.symbol}</strong> · {asset.name}
            {asset.listed && <em> · {t.charts}</em>}
            <small>{asset.mint || asset.coin_id}</small>
          </span>
        </Button>)}
  </Modal>
}
