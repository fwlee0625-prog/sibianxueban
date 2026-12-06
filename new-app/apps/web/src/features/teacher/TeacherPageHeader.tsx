import type { ReactNode } from "react";

type Props = {
  eyebrow: string;
  title: string;
  actions?: ReactNode;
};

/** 教师端页面标题区：统一的眉标、标题与右侧操作位，保持各模块信息层级一致。 */
export function TeacherPageHeader({ eyebrow, title, actions }: Props) {
  return (
    <header className="app-glass-light flex flex-wrap items-center justify-between gap-x-6 gap-y-4 px-5 py-5 sm:px-7 sm:py-6">
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          <span aria-hidden="true" className="h-3.5 w-1 rounded-full bg-[#9bbd42]" />{eyebrow}
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
