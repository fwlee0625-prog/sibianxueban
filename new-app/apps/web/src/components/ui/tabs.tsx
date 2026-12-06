import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

type TabItem = { value: string; label: string; icon?: ReactNode };

type Props = {
  value: string;
  onValueChange: (value: string) => void;
  items: TabItem[];
  children: ReactNode;
  className?: string;
};

/** 轻量标签页：分段按钮切换内容，无额外依赖，键盘与点击行为保持一致。 */
export function Tabs({ value, onValueChange, items, children, className }: Props) {
  return (
    <div className={cn("space-y-5", className)}>
      <div role="tablist" className="grid grid-cols-2 gap-1 rounded-full border border-white/80 bg-muted p-1">
        {items.map(item => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={value === item.value}
            onClick={() => onValueChange(item.value)}
            className={cn(
              "flex h-10 items-center justify-center gap-2 rounded-full text-sm font-medium motion-safe:transition-colors",
              value === item.value ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-white/80 hover:text-foreground",
            )}
          >
            {item.icon}{item.label}
          </button>
        ))}
      </div>
      <div role="tabpanel">{children}</div>
    </div>
  );
}
