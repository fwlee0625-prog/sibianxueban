import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { TeacherRecordDetail } from "../../features/teacher/TeacherRecordDetail";
import { useTeacherSession } from "../providers/teacher-session-provider";

/** 学习记录详情页：按 URL 中的记录号加载，可直接分享。 */
export function TeacherRecordDetailRoute() {
  const { recordId } = useParams();
  const navigate = useNavigate();
  const teacher = useTeacherSession();
  const loading = Boolean(recordId) && teacher.record?.id !== recordId;

  useEffect(() => {
    if (!recordId) return;
    if (teacher.record?.id === recordId) return;
    void teacher.openRecord(recordId);
  }, [recordId, teacher.record?.id, teacher.openRecord]);

  return (
    <TeacherRecordDetail
      error={teacher.error}
      record={teacher.record}
      loading={loading}
      compareRevisionA={teacher.compareRevisionA}
      onCompareRevisionAChange={teacher.setCompareRevisionA}
      compareRevisionB={teacher.compareRevisionB}
      onCompareRevisionBChange={teacher.setCompareRevisionB}
      revisionA={teacher.revisionA}
      revisionB={teacher.revisionB}
      changedRevisionFields={teacher.changedRevisionFields}
      onBack={() => navigate("/teacher/records")}
    />
  );
}
