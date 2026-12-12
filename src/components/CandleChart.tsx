import { useId } from 'react'
import type { Candle } from '../types'
import { fmtPrice } from '../lib/format'
import { useElementWidth } from '../lib/useElementWidth'

export interface ChartMarker {
  i: number
  price: number
  kind: 'entry' | 'exit'
  side: 'long' | 'short'
}

export default function CandleChart({
  candles,
  height = 320,
  markers = [],
  showAxis = true,
}: {
  candles: Candle[]
  height?: number
  markers?: ChartMarker[]
  showAxis?: boolean
}) {
  const rawId = useId().replace(/:/g, '')
  const [ref, measured] = useElementWidth<HTMLDivElement>()
  const H = height
  const W = Math.max(320, Math.round(measured || 1000))
  const padL = 6
  const padR = showAxis ? 66 : 10
  const padT = 12
  const padB = showAxis ? 22 : 8

  if (candles.length < 3) {
    return (
      <div ref={ref} className="chart-empty" style={{ height }}>
        Waiting for candles…
      </div>
    )
  }

  const lo = Math.min(...candles.map((c) => c.l))
  const hi = Math.max(...candles.map((c) => c.h))
  const span = hi - lo || 1
  const innerW = W - padL - padR
  const step = innerW / candles.length
  const bodyW = Math.max(1.2, Math.min(7, step * 0.62))
  const x = (i: number) => padL + i * step + step / 2
  const y = (v: number) => padT + (1 - (v - lo) / span) * (H - padT - padB)
  const last = candles[candles.length - 1]
  const axis = [0, 0.25, 0.5, 0.75, 1]
  const timeIdx = [0, Math.floor(candles.length / 3), Math.floor((2 * candles.length) / 3), candles.length - 1]

  return (
    <div ref={ref} className="chart-box" style={{ height }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="candle-chart" preserveAspectRatio="xMidYMid meet" aria-hidden>
        <defs>
          <linearGradient id={`last-${rawId}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#c8ff5e" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#c8ff5e" stopOpacity="0.15" />
          </linearGradient>
        </defs>

        {showAxis &&
          axis.map((g) => {
            const val = hi - span * g
            const yy = padT + g * (H - padT - padB)
            return (
              <g key={g}>
                <line
                  x1={padL}
                  x2={W - padR}
                  y1={yy}
                  y2={yy}
                  stroke="rgba(255,255,255,0.05)"
                  strokeDasharray={g === 0 || g === 1 ? '0' : '3 6'}
                />
                <text x={W - padR + 8} y={yy + 3.5} className="chart-tick">
                  {fmtPrice(val)}
                </text>
              </g>
            )
          })}

        {candles.map((c, i) => {
          const up = c.c >= c.o
          const color = up ? '#3ddc97' : '#fb7185'
          const cx = x(i)
          const top = y(Math.max(c.o, c.c))
          const bottom = y(Math.min(c.o, c.c))
          return (
            <g key={`${c.t}-${i}`}>
              <line x1={cx} x2={cx} y1={y(c.h)} y2={y(c.l)} stroke={color} strokeWidth="1" opacity="0.85" />
              <rect
                x={cx - bodyW / 2}
                y={top}
                width={bodyW}
                height={Math.max(1.1, bottom - top)}
                fill={color}
                opacity={up ? 0.92 : 0.88}
                rx="0.6"
              />
            </g>
          )
        })}

        {markers.map((m, idx) => {
          const cx = x(Math.max(0, Math.min(candles.length - 1, m.i)))
          const cy = y(m.price)
          const col = m.kind === 'entry' ? (m.side === 'long' ? '#3ddc97' : '#fb7185') : '#8b98a5'
          return (
            <g key={`${m.kind}-${idx}`}>
              <circle cx={cx} cy={cy} r="4.2" fill="#080a0c" stroke={col} strokeWidth="1.6" />
              <text x={cx} y={cy + 3} textAnchor="middle" fontSize="7" fill={col} fontWeight="700">
                {m.kind === 'entry' ? 'E' : 'X'}
              </text>
            </g>
          )
        })}

        <line
          x1={padL}
          x2={W - padR}
          y1={y(last.c)}
          y2={y(last.c)}
          stroke={`url(#last-${rawId})`}
          strokeWidth="1"
          strokeDasharray="4 4"
        />

        {showAxis &&
          timeIdx.map((i) => (
            <text
              key={i}
              x={x(i)}
              y={H - 6}
              textAnchor={i === 0 ? 'start' : i === candles.length - 1 ? 'end' : 'middle'}
              className="chart-tick"
            >
              {new Date(candles[i].t).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
            </text>
          ))}
      </svg>
    </div>
  )
}
