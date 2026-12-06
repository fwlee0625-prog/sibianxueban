import { useEffect, useRef, useState, type ReactNode } from "react";
import { LogOut, Menu, UserRound, X, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { BrandMark } from "../../components/BrandMark";
import { Button } from "../../components/ui/button";
import { cn } from "../../lib/utils";

export type TeacherMenuItem = {
  to: string;
  label: string;
  hint: string;
  icon: LucideIcon;
  /** 当前是否处于该功能下，由路由层根据 URL 判定。 */
  active?: boolean;
  /** 待办数量角标，例如待审核账号数。 */
  badge?: number;
};

type Props = {
  items: TeacherMenuItem[];
  userName: string;
  roleLabel: string;
  onLogout: () => void;
  children: ReactNode;
};

/**
 * 教师端外壳：左侧功能菜单 + 右侧内容区。
 * 菜单项、激活态与角标由路由层传入，功能组件本身不读取 URL，便于在路由之外复用。
 */
export function TeacherShell({ items, userName, roleLabel, onLogout, children }: Props) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const menuClose = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (mobileOpen) menuClose.current?.focus();
  }, [mobileOpen]);

  function closeMenu() {
    setMobileOpen(false);
    menuTrigger.current?.focus();
  }

  const menu = (
    <nav className="flex flex-1 flex-col gap-1.5 px-3 py-4" aria-label="教师端功能菜单">
      {items.map(item => {
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={() => setMobileOpen(false)}
            title={item.hint}
            aria-current={item.active ? "location" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-3 rounded-full px-3 py-2.5 text-sm motion-safe:transition-colors",
              item.active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <Icon size={17} className={item.active ? "text-[var(--app-highlight)]" : "text-muted-foreground"} aria-hidden="true" />
            <span className="flex-1 truncate font-medium">{item.label}</span>
            {typeof item.badge === "number" && item.badge > 0 && (
              <span className={cn(
                "rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
                "bg-[var(--app-highlight)] text-[var(--app-highlight-ink)]",
              )}>{item.badge}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  const identity = (
    <div className="app-inset mx-3 mt-auto px-3 py-3">
      <div className="flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--app-icon-blue)] text-[var(--app-icon-blue-ink)]">
          <UserRound size={17} />
        </span>
        <div className="min-w-0">
          <div className="truncate text-sm font-medium text-slate-900">{userName}</div>
          <div className="text-xs text-muted-foreground">{roleLabel}</div>
        </div>
      </div>
      <Button variant="outline" size="sm" className="mt-3 w-full" onClick={onLogout}>
        <LogOut size={14} />退出登录
      </Button>
    </div>
  );

  return (
    <div className="min-h-screen md:flex md:h-dvh md:gap-3 md:overflow-hidden md:p-4">
      <header className="app-glass-strong sticky top-2 z-30 mx-3 mt-2 flex min-h-14 items-center justify-between px-3 md:hidden">
        <Link to="/teacher" className="flex items-center gap-2">
          <BrandMark className="size-9" />
          <span className="text-sm font-semibold tracking-tight">思辨学伴 · 教师端</span>
        </Link>
        <Button ref={menuTrigger} variant="ghost" size="icon" aria-label="打开功能菜单" aria-expanded={mobileOpen} aria-controls="teacher-sidebar" onClick={() => setMobileOpen(true)}>
          <Menu size={18} aria-hidden="true" />
        </Button>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-slate-900/40 md:hidden" aria-hidden="true" onClick={closeMenu} />
      )}

      <aside
        id="teacher-sidebar"
        onKeyDown={event => { if (mobileOpen && event.key === "Escape") closeMenu(); }}
        className={cn(
          "app-glass-strong fixed inset-y-2 left-2 z-50 flex w-60 flex-col overflow-y-auto pb-3 motion-safe:transition-transform md:visible md:static md:z-auto md:w-56 md:shrink-0 md:translate-x-0 lg:w-60",
          mobileOpen ? "translate-x-0" : "invisible -translate-x-full",
        )}
      >
        <div className="flex min-h-16 items-center justify-between gap-2 border-b px-4">
          <Link to="/teacher" onClick={() => setMobileOpen(false)} className="flex items-center gap-3">
            <BrandMark />
            <span>
              <span className="block text-sm font-semibold tracking-tight">思辨学伴</span>
              <span className="block text-xs text-muted-foreground">教师端</span>
            </span>
          </Link>
          <Button ref={menuClose} variant="ghost" size="icon" className="md:hidden" aria-label="关闭功能菜单" onClick={closeMenu}>
            <X size={18} />
          </Button>
        </div>

        {menu}

        {identity}
      </aside>

      <main className="min-w-0 flex-1 md:overflow-y-auto">{children}</main>
    </div>
  );
}
