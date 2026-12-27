import React from 'react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  message,
  confirmLabel = 'Potvrdit',
  cancelLabel = 'Zrušit',
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#090807]/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="nc-window w-full max-w-[380px] p-5 font-mono ui-fade-in">
        <h3 className="text-sm font-bold text-[#fcf9f2]">{title}</h3>
        <p className="mt-2 text-xs leading-relaxed text-[#a69f92]">{message}</p>
        <div className="mt-5 flex justify-end gap-2 border-t border-[#ebe4d6]/16 pt-3.5">
          <button type="button" onClick={onCancel} className="keycap px-3 py-1.5 text-[11px]">
            {cancelLabel}
          </button>
          <button type="button" onClick={onConfirm} className="keycap-red px-3.5 py-1.5 text-[11px]">
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
