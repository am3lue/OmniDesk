import { useId } from 'react'
import { fmtCompact } from '../lib/format'
import { useElementWidth } from '../lib/useElementWidth'

export default function AreaChart({
  data,
  color = '#c8ff5e',
  height = 220,
  showAxis = true,
  baseline,
  className,
}: {
  data: number[]
  color?: string
  height?: number
  showAxis?: boolean
  baseline?: number
  className?: string
}) {
  const rawId = useId().replace(/:/g, '')
  const [ref, measured] = useElementWidth<HTMLDivElement>()
  const H = height
  const W = Math.max(240, Math.round(measured || 800))
  const padL = 8
  const padR = showAxis ? 62 : 8
  const padT = 14
  const padB = showAxis ? 20 : 8

  if (data.length < 2) {
    return (
      <div ref={ref} className={`chart-empty ${className ?? ''}`} style={{ height }}>
        Not enough data yet
      </div>
    )
  }

  let min = Math.min(...data, baseline ?? Infinity)
  let max = Math.max(...data, baseline ?? -Infinity)
  // A perfectly flat series would otherwise collapse onto the bottom edge.
  if (max - min < 1e-9) {
    const pad = Math.abs(max) * 0.01 || 1
    min -= pad
    max += pad
  }
  // Near-flat series (e.g. a two-point equity curve) get amplified into a
  // misleading cliff by a tiny auto-scaled range. Give the domain a floor
  // relative to the price level so small moves read as small moves.
  const mid = (min + max) / 2
  const domainFloor = Math.max(Math.abs(mid) * 0.004, 1e-9)
  if (max - min < domainFloor) {
    min = mid - domainFloor / 2
    max = mid + domainFloor / 2
  }
  const span = max - min || 1
  const x = (i: number) => padL + (i / (data.length - 1)) * (W - padL - padR)
  const y = (v: number) => padT + (1 - (v - min) / span) * (H - padT - padB)
  const line = data.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(2)},${y(v).toFixed(2)}`).join(' ')
  const area = `${line} L${x(data.length - 1).toFixed(2)},${H - padB} L${padL},${H - padB} Z`
  const grid = [0, 0.25, 0.5, 0.75, 1]
  const axisVals = grid.map((g) => min + span * (1 - g))

  return (
    <div ref={ref} className={`chart-box ${className ?? ''}`} style={{ height }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="area-chart" preserveAspectRatio="xMidYMid meet" aria-hidden>
        <defs>
          <linearGradient id={`area-${rawId}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.26" />
            <stop offset="70%" stopColor={color} stopOpacity="0.04" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {showAxis &&
          grid.map((g, i) => (
            <g key={g}>
              <line
                x1={padL}
                x2={W - padR}
                y1={padT + g * (H - padT - padB)}
                y2={padT + g * (H - padT - padB)}
                stroke="rgba(255,255,255,0.055)"
                strokeDasharray={i === 0 || i === grid.length - 1 ? '0' : '3 5'}
              />
              <text x={W - padR + 8} y={padT + g * (H - padT - padB) + 3} className="chart-tick">
                {fmtCompact(axisVals[i])}
              </text>
            </g>
          ))}
        {baseline !== undefined && (
          <line
            x1={padL}
            x2={W - padR}
            y1={y(baseline)}
            y2={y(baseline)}
            stroke="rgba(255,255,255,0.18)"
            strokeDasharray="4 5"
          />
        )}
        <path d={area} fill={`url(#area-${rawId})`} />
        <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(data.length - 1)} cy={y(data[data.length - 1])} r="3.2" fill={color} />
      </svg>
    </div>
  )
}
