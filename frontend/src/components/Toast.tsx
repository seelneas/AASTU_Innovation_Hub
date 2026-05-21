import { X, CheckCircle, AlertCircle, AlertTriangle, Info } from 'lucide-react';
import type { Toast as ToastType } from '@/hooks/useToast';

const icons = {
  success: CheckCircle,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info
};

const styles = {
  success: 'border-l-green-500 bg-card shadow-lg',
  error: 'border-l-red-500 bg-card shadow-lg',
  warning: 'border-l-primary bg-card shadow-lg',
  info: 'border-l-blue-500 bg-card shadow-lg'
};

export function ToastItem({ toast, onRemove }: { toast: ToastType; onRemove: (id: string) => void }) {
  const Icon = icons[toast.type];
  return (
    <div className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-lg border-l-4 shadow-lg animate-slide-up ${styles[toast.type]}`}>
      <Icon className={`w-5 h-5 flex-shrink-0 ${toast.type === 'success' ? 'text-green-500' : toast.type === 'error' ? 'text-red-500' : toast.type === 'warning' ? 'text-primary' : 'text-blue-500'}`} />
      <p className="text-sm text-foreground flex-1">{toast.message}</p>
      <button onClick={() => onRemove(toast.id)} className="p-1 hover:bg-secondary rounded">
        <X className="w-4 h-4 text-muted-foreground" />
      </button>
    </div>
  );
}

export function ToastContainer({ toasts, removeToast }: { toasts: ToastType[]; removeToast: (id: string) => void }) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed top-20 right-4 sm:right-6 z-[9999] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map(toast => (
        <ToastItem key={toast.id} toast={toast} onRemove={removeToast} />
      ))}
    </div>
  );
}
