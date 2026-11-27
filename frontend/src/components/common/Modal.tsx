import React, { useEffect } from "react";
import { X } from "lucide-react";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  maxWidth?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  maxWidth = "560px",
  children,
  footer,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full overflow-hidden rounded-2xl bg-white shadow-2xl border border-[#EBE5DF]"
        style={{ maxWidth }}
      >
        {title && (
          <div className="flex items-center justify-between border-b border-[#EBE5DF] px-5 py-4 bg-[#FAF6F2]">
            <h3 className="m-0 text-lg font-extrabold text-[#3B1A14]">{title}</h3>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng hộp thoại"
              className="rounded-lg p-1.5 text-[#786F6A] hover:bg-[#EBE5DF]/60 hover:text-[#3B1A14] cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        )}
        <div className="p-5 max-h-[80vh] overflow-y-auto">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-[#EBE5DF] px-5 py-3.5 bg-[#FAF6F2]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

