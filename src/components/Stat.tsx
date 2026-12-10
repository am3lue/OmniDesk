import type { ReactNode } from 'react'
import { cx } from '../lib/format'
import Sparkline from './Sparkline'

export default function Stat({
  label,
  value,
  sub,
  tone,
  icon,
  spark,
  sparkColor,
  className,
}: {
  label: string
  value: ReactNode
  sub?: ReactNode
  tone?: 'up' | 'down' | 'neutral'
  icon?: ReactNode
  spark?: number[]
  sparkColor?: string
  className?: string
}) {
  return (
    <div className={cx('stat', className)}>
      <div className="stat-head">
        <span className="stat-label">{label}</span>
        {icon && <span className="stat-icon">{icon}</span>}
      </div>
      <div className={cx('stat-value', tone && `tone-${tone}`)}>{value}</div>
      <div className="stat-foot">
        {sub && <span className={cx('stat-sub', tone && `tone-${tone}`)}>{sub}</span>}
        {spark && spark.length > 1 && (
          <Sparkline data={spark} width={92} height={28} color={sparkColor ?? '#c8ff5e'} />
        )}
      </div>
    </div>
  )
}
