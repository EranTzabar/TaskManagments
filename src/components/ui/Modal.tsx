"use client";

import { useEffect } from "react";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
  /** Corner of the close button. Left suits the Hebrew pages, right the English ones. */
  closeSide?: "left" | "right";
  closeLabel?: string;
}

export default function Modal({
  open,
  onClose,
  children,
  className = "max-w-lg",
  closeSide = "left",
  closeLabel = "סגור",
}: ModalProps) {
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = "";
      };
    }
  }, [open]);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div
        className={`bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl w-full p-6 shadow-xl relative ${className}`}
      >
        <button
          type="button"
          onClick={onClose}
          className={`absolute top-4 ${
            closeSide === "right" ? "right-4" : "left-4"
          } text-slate-400 hover:text-slate-600 dark:hover:text-slate-300`}
          aria-label={closeLabel}
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
        {children}
      </div>
    </div>
  );
}
