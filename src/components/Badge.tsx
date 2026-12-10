import type { ReactNode } from 'react'
import { cx } from '../lib/format'

type Tone = 'green' | 'red' | 'amber' | 'blue' | 'neutral' | 'accent' | 'violet'

export default function Badge({
  children,
  tone = 'neutral',
  dot,
  className,
}: {
  children: ReactNode
  tone?: Tone
  dot?: boolean
  className?: string
}) {
  return (
    <span className={cx('badge', `badge-${tone}`, className)}>
      {dot && <i className="dot" />}
      {children}
    </span>
  )
}

export function sideTone(side: 'long' | 'short'): Tone {
  return side === 'long' ? 'green' : 'red'
}

export function statusTone(status: string): Tone {
  switch (status) {
    case 'open':
      return 'blue'
    case 'partial':
      return 'amber'
    case 'closed':
      return 'green'
    case 'stopped':
      return 'red'
    case 'watch':
      return 'violet'
    default:
      return 'neutral'
  }
}
