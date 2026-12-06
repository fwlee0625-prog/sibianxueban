import { RouterProvider } from "react-router-dom";
import { router } from "./router";
import { NoticeProvider } from "./providers/notice-provider";
import { AuthProvider } from "./providers/auth-provider";
import { AppStatusProvider } from "./providers/app-status-provider";
import { StudentSessionProvider } from "./providers/student-session-provider";
import { TeacherSessionProvider } from "./providers/teacher-session-provider";

/**
 * 应用入口：先装配跨路由共享的状态层，再交给 react-router 渲染路由树。
 * Provider 放在 RouterProvider 之外，切换路由时登录态、学生会话与教师会话状态不会重置。
 */
export default function App() {
  return (
    <NoticeProvider>
      <AuthProvider>
        <AppStatusProvider>
          <StudentSessionProvider>
            <TeacherSessionProvider>
              <RouterProvider router={router} />
            </TeacherSessionProvider>
          </StudentSessionProvider>
        </AppStatusProvider>
      </AuthProvider>
    </NoticeProvider>
  );
}
