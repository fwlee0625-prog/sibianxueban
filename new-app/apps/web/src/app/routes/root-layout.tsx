import { Loader2, LogOut, UserRound } from "lucide-react";
import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { BrandMark } from "../../components/BrandMark";
import { Button } from "../../components/ui/button";
import { Toast } from "../../components/ui/toast";
import { useAuth } from "../providers/auth-provider";
import { useNotice } from "../providers/notice-provider";
import "../../features/student/student-home.css";

/** 应用外壳：登录守卫、顶栏、提示条与子路由出口。教师端改由左侧功能菜单外壳承载。 */
export function RootLayout() {
  const location = useLocation();
  const { notice, clearNotice } = useNotice();
  const { account, ready, logout } = useAuth();

  if (!ready) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground"><Loader2 size={16} className="mr-2 animate-spin"/>正在确认登录状态……</div>;
  }
  if (!account) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  const teacherArea = location.pathname.startsWith("/teacher");
  if (teacherArea && account.role !== "teacher") return <Navigate to="/" replace />;
  if (!teacherArea && account.role === "teacher") return <Navigate to="/teacher" replace />;

  const noticeLayer = notice && (
    <div className="app-notice-layer pointer-events-none fixed inset-x-0 top-20 z-30 flex justify-center px-4 sm:justify-end sm:px-6">
      <div className="pointer-events-auto w-full max-w-md animate-in fade-in slide-in-from-top-2 duration-200">
        <Toast tone={notice.tone} onClose={clearNotice}>{notice.message}</Toast>
      </div>
    </div>
  );

  // 教师端使用左侧功能菜单外壳，品牌、账号与退出入口都在侧栏中，不再重复顶栏与页脚。
  if (teacherArea) {
    return <>
      {noticeLayer}
      <Outlet />
    </>;
  }

  return (
    <div className="student-home-shell">
      <header className="student-home-header page-home-width">
        <Link to="/" className="student-home-brand">
          <BrandMark className="size-9 sm:size-11" />
          思辨学伴
        </Link>
        <div className="student-home-account">
          <span className="student-home-identity" title={account.displayName}>
            <UserRound size={16} aria-hidden="true" /><span>{account.displayName}</span><span>学生</span>
          </span>
          <Button type="button" variant="ghost" className="rounded-full px-3" onClick={() => void logout()}>
            <LogOut size={16} aria-hidden="true" />退出登录
          </Button>
        </div>
      </header>

      {noticeLayer}

      <div className="flex min-h-0 flex-1 flex-col">
        <Outlet />
      </div>
    </div>
  );
}
