import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { TeacherOverview } from "../../features/teacher/TeacherOverview";
import { useTeacherSession } from "../providers/teacher-session-provider";

/** 教师端工作台：待办数量与学习概况，入口跳转到左侧功能菜单对应模块。 */
export function TeacherOverviewRoute() {
  const teacher = useTeacherSession();
  const navigate = useNavigate();
  const requested = useRef(false);

  useEffect(() => {
    if (!teacher.authenticated) {
      requested.current = false;
      return;
    }
    if (requested.current) return;
    requested.current = true;
    void teacher.loadRecords(1);
    void teacher.loadAccounts();
  }, [teacher.authenticated, teacher.loadAccounts, teacher.loadRecords]);

  const filterSummary = teacher.lessonFilter === "all" && teacher.statusFilter === "all" && !teacher.query.trim()
    ? "全部记录"
    : [
      teacher.query.trim() ? `关键词「${teacher.query.trim()}」` : "",
      teacher.lessonFilter !== "all" ? `第${teacher.lessonFilter}课` : "",
      teacher.statusFilter === "draft" ? "草稿" : teacher.statusFilter === "submitted" ? "已提交" : "",
    ].filter(Boolean).join(" · ");

  return (
    <TeacherOverview
      accounts={teacher.accounts}
      page={teacher.page}
      filterSummary={filterSummary || "全部记录"}
      onOpenAccounts={() => navigate("/teacher/accounts")}
      onOpenRecords={() => navigate("/teacher/records")}
    />
  );
}
