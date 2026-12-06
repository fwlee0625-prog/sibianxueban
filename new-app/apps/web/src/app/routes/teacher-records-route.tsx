import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { TeacherRecordList } from "../../features/teacher/TeacherRecordList";
import { useTeacherSession } from "../providers/teacher-session-provider";

/** 学习记录列表页：进入时按当前筛选加载一次，翻页与筛选由会话层发起。 */
export function TeacherRecordsRoute() {
  const teacher = useTeacherSession();
  const navigate = useNavigate();
  const requested = useRef(false);
  const filterKey = `${teacher.query.trim()}|${teacher.lessonFilter}|${teacher.statusFilter}`;

  useEffect(() => {
    if (!teacher.authenticated) {
      requested.current = false;
      return;
    }
    if (requested.current) return;
    requested.current = true;
    if (teacher.recordsLoadedKey === filterKey && teacher.page) return;
    void teacher.loadRecords(1);
  }, [teacher.authenticated, teacher.recordsLoadedKey, filterKey, teacher.page, teacher.loadRecords]);

  return (
    <TeacherRecordList
      error={teacher.error}
      page={teacher.page}
      query={teacher.query}
      onQueryChange={teacher.setQuery}
      lessonFilter={teacher.lessonFilter}
      onLessonFilterChange={teacher.setLessonFilter}
      statusFilter={teacher.statusFilter}
      onStatusFilterChange={teacher.setStatusFilter}
      onSearch={() => void teacher.loadRecords(1)}
      onPageChange={page => void teacher.loadRecords(page)}
      exportQuery={teacher.exportQuery}
      selectedRecordId={teacher.record?.id ?? ""}
      onOpenRecord={id => navigate(`/teacher/records/${id}`)}
    />
  );
}
