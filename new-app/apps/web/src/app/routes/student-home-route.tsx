import { useNavigate } from "react-router-dom";
import { StudentHome } from "../../features/student/StudentHome";
import { useStudentSession } from "../providers/student-session-provider";

/** 学生首页：学习进度与四课入口。 */
export function StudentHomeRoute() {
  const navigate = useNavigate();
  const session = useStudentSession();

  return <StudentHome
    studentCode={session.studentCode}
    submittedCount={session.submittedCount}
    nextLesson={session.nextLesson}
    openLesson={lessonId => navigate(`/lesson/${lessonId}`)}
    studentRecords={session.studentRecords}
    importFile={file => void session.importFile(file)}
  />;
}
