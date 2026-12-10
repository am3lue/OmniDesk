import { symbolMeta } from '../lib/format'

export default function SymbolIcon({ symbol, size = 34 }: { symbol: string; size?: number }) {
  const meta = symbolMeta(symbol)
  return (
    <span
      className="symbol-icon"
      style={{
        width: size,
        height: size,
        background: `color-mix(in srgb, ${meta.color} 14%, transparent)`,
        color: meta.color,
        borderColor: `color-mix(in srgb, ${meta.color} 28%, transparent)`,
        fontSize: size * 0.3,
      }}
    >
      {meta.base}
    </span>
  )
}
