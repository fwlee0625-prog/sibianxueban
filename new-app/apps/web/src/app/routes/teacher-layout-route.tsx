import { ClipboardList, LayoutDashboard, Settings, Users } from "lucide-react";
import { Outlet, useLocation } from "react-router-dom";
import { TeacherShell, type TeacherMenuItem } from "../../features/teacher/TeacherShell";
import { useAuth } from "../providers/auth-provider";

/**
 * 教师端布局：左侧功能菜单 + 右侧内容区。
 * 菜单项与激活状态按当前 URL 判定。
 */
export function TeacherLayoutRoute() {
  const location = useLocation();
  const { account, logout } = useAuth();
  const path = location.pathname;

  const items: TeacherMenuItem[] = [
    { to: "/teacher", label: "工作台", hint: "账号与学习概况", icon: LayoutDashboard, active: path === "/teacher" },
    {
      to: "/teacher/accounts",
      label: "账号管理",
      hint: "查看学生账号与重置密码",
      icon: Users,
      active: path.startsWith("/teacher/accounts"),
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
