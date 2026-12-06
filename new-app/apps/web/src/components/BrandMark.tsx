import { BookOpen } from "lucide-react";
import { cn } from "../lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground", className)}>
      <BookOpen className="size-1/2" aria-hidden="true" />
    </span>
  );
}
