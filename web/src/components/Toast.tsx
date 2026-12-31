"use client";

export type ToastItem = {
  id: string;
  message: string;
  seconds?: number;
  actionLabel?: string;
  onAction?: () => void;
};

export function ToastStack({ items }: { items: ToastItem[] }) {
  if (items.length === 0) return null;
  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {items.map((item) => (
        <div key={item.id} className="toast">
          <span className="toast-message">{item.message}</span>
          {typeof item.seconds === "number" ? (
            <span className="toast-timer" aria-label={"Осталось секунд: " + item.seconds}>{item.seconds}</span>
          ) : null}
          {item.actionLabel && item.onAction ? (
            <button type="button" className="toast-action" onClick={item.onAction}>
              {item.actionLabel}
            </button>
          ) : null}
        </div>
      ))}
    </div>
  );
}
