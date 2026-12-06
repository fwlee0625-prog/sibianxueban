import * as React from "react";
import { X } from "lucide-react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const toastVariants = cva("flex w-full items-start gap-3 rounded-2xl border px-4 py-3 text-sm shadow-lg backdrop-blur-md", {
  variants: {
    tone: {
      info: "border-amber-200 bg-amber-50/95 text-amber-900",
      error: "border-rose-200 bg-rose-50/95 text-rose-900",
    },
  },
  defaultVariants: { tone: "info" },
});

export interface ToastProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof toastVariants> {
  onClose: () => void;
}

/** 轻量消息提示：info 自动消失，error 保留到用户手动关闭。 */
export function Toast({ className, tone, onClose, children, ...props }: ToastProps) {
  return <div role={tone === "error" ? "alert" : "status"} className={cn(toastVariants({ tone }), className)} {...props}>
    <span className="min-w-0 flex-1 leading-6">{children}</span>
    <button type="button" onClick={onClose} aria-label="关闭提示" className="shrink-0 rounded-md p-1 opacity-50 transition hover:opacity-100"><X size={14}/></button>
  </div>;
}
