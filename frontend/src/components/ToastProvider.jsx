import React, { useCallback, useState } from "react";
import { AnimatePresence, motion as Motion } from "framer-motion";
import { CheckCircle2, AlertCircle, Info, X, AlertTriangle } from "lucide-react";
import { ToastContext } from "../utils/toastContext";

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = "info") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  const confirmAction = useCallback((message, title = "Confirm Action") => {
    return new Promise((resolve) => {
      setConfirmState({ message, title, resolve });
    });
  }, []);

  const handleConfirmChoice = (accepted) => {
    if (confirmState?.resolve) {
      confirmState.resolve(accepted);
    }
    setConfirmState(null);
  };

  return (
    <ToastContext.Provider value={{ showToast, confirmAction }}>
      {children}

      {/* TOAST STACK */}
      <div className="fixed top-5 right-5 z-[9999] flex flex-col gap-3 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        <AnimatePresence>
          {toasts.map((toast) => {
            const isError = toast.type === "error";
            const isSuccess = toast.type === "success";
            const Icon = isError
              ? AlertCircle
              : isSuccess
              ? CheckCircle2
              : Info;
            const accentClass = isError
              ? "border-[#B84A39]/40 bg-[#FFFFFF] text-[#1C1F1E]"
              : isSuccess
              ? "border-[#1B4332]/40 bg-[#FFFFFF] text-[#1C1F1E]"
              : "border-[#DCD8D0] bg-[#FFFFFF] text-[#1C1F1E]";
            const iconColor = isError
              ? "text-[#B84A39]"
              : isSuccess
              ? "text-[#1B4332]"
              : "text-[#D96B43]";

            return (
              <Motion.div
                key={toast.id}
                initial={{ opacity: 0, y: -12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12, scale: 0.96 }}
                transition={{ duration: 0.18 }}
                className={`pointer-events-auto flex items-start gap-3 p-4 rounded-2xl border shadow-lg ${accentClass}`}
              >
                <Icon size={20} className={`shrink-0 mt-0.5 ${iconColor}`} />
                <p className="text-sm font-medium flex-1 leading-snug">
                  {toast.message}
                </p>
                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  className="text-[#5C6360] hover:text-[#1C1F1E] transition"
                  aria-label="Dismiss notification"
                >
                  <X size={16} />
                </button>
              </Motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* CONFIRMATION MODAL */}
      <AnimatePresence>
        {confirmState && (
          <Motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9999] bg-[#1C1F1E]/40 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <Motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-sm bg-[#FFFFFF] border border-[#DCD8D0] rounded-3xl p-6 shadow-xl space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-[#FDF2F0] text-[#B84A39]">
                  <AlertTriangle size={20} />
                </div>
                <h3 className="text-lg font-bold text-[#1C1F1E]">
                  {confirmState.title}
                </h3>
              </div>
              <p className="text-sm text-[#5C6360]">{confirmState.message}</p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => handleConfirmChoice(false)}
                  className="px-4 py-2 rounded-xl border border-[#DCD8D0] bg-[#F8F7F4] hover:bg-[#EFECE6] text-sm font-semibold text-[#1C1F1E] transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleConfirmChoice(true)}
                  className="px-4 py-2 rounded-xl bg-[#B84A39] hover:bg-[#9E3D2E] text-sm font-semibold text-white transition"
                >
                  Confirm
                </button>
              </div>
            </Motion.div>
          </Motion.div>
        )}
      </AnimatePresence>
    </ToastContext.Provider>
  );
}
