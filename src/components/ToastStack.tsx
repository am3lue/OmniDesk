import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { useApp } from '../state/AppContext'

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
}

export default function ToastStack() {
  const { toasts, dismissToast } = useApp()
  return (
    <div className="toast-stack">
      {toasts.map((t) => {
        const Icon = ICONS[t.kind]
        return (
          <div key={t.id} className={`toast ${t.kind}`}>
            <Icon size={17} />
            <div>
              <strong>{t.title}</strong>
              {t.message && <p>{t.message}</p>}
            </div>
            <button className="icon-btn" onClick={() => dismissToast(t.id)} aria-label="Dismiss">
              <X size={13} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
