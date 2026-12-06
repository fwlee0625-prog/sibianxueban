import { useEffect, useRef } from "react";
import { ClipboardList, LayoutDashboard, Settings, UserCheck } from "lucide-react";
import { Outlet, useLocation } from "react-router-dom";
import { TeacherShell, type TeacherMenuItem } from "../../features/teacher/TeacherShell";
import { useAuth } from "../providers/auth-provider";
import { useTeacherSession } from "../providers/teacher-session-provider";

/**
 * 教师端布局：左侧功能菜单 + 右侧内容区。
 * 菜单项与激活状态按当前 URL 判定，角标取待审核账号数量。
 */
export function TeacherLayoutRoute() {
  const location = useLocation();
  const { account, logout } = useAuth();
  const teacher = useTeacherSession();
  const path = location.pathname;
  const accountsRequested = useRef(false);

  // 首次进入教师端时拉取一次账号列表，供左侧菜单的待审核角标使用。
  useEffect(() => {
    if (!teacher.authenticated) {
      accountsRequested.current = false;
      return;
    }
    if (accountsRequested.current) return;
    accountsRequested.current = true;
    void teacher.loadAccounts();
  }, [teacher.authenticated, teacher.loadAccounts]);

  const items: TeacherMenuItem[] = [
    { to: "/teacher", label: "工作台", hint: "待办与学习概况", icon: LayoutDashboard, active: path === "/teacher" },
    {
      to: "/teacher/accounts",
      label: "账号审核",
      hint: "学生注册申请处理",
      icon: UserCheck,
      active: path.startsWith("/teacher/accounts"),
      badge: teacher.accounts?.pendingTotal ?? 0,
    },
    {
      to: "/teacher/records",
      label: "学习记录",
      hint: "记录列表与学习详情",
      icon: ClipboardList,
      active: path.startsWith("/teacher/records"),
    },
    {
      to: "/teacher/settings",
      label: "系统设置",
      hint: "管理 AI 学伴的 DeepSeek API Key",
      icon: Settings,
      active: path === "/teacher/settings",
    },
  ];

  return (
    <TeacherShell
      items={items}
      userName={account?.displayName ?? "教师"}
      roleLabel="教师"
      onLogout={() => void logout()}
    >
      <Outlet />
    </TeacherShell>
  );
}
