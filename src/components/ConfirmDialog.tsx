import { AlertTriangle } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[1200] bg-[#111111]/75 flex items-center justify-center p-4">
      <div
        role="alertdialog"
        aria-label={title}
        className="nb-card bg-white dark:bg-[#202020] max-w-sm w-full p-5 space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 bg-[#FF5A36] border-[3px] border-[#111111] flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-[#111111]" strokeWidth={2.5} />
          </div>
          <h3 className="font-display text-lg uppercase">{title}</h3>
        </div>
        <p className="text-sm leading-relaxed">{message}</p>
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="nb-btn bg-white text-[#111111] font-bold uppercase text-xs px-4 py-2.5"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="nb-btn bg-[#FF5A36] text-[#111111] font-bold uppercase text-xs px-4 py-2.5"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
