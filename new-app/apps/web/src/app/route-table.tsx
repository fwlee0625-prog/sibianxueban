import type { RouteObject } from "react-router-dom";
import { RootLayout } from "./routes/root-layout";
import { StudentHomeRoute } from "./routes/student-home-route";
import { LessonRoute } from "./routes/lesson-route";
import { TeacherLayoutRoute } from "./routes/teacher-layout-route";
import { TeacherOverviewRoute } from "./routes/teacher-overview-route";
import { TeacherAccountsRoute } from "./routes/teacher-accounts-route";
import { TeacherRecordsRoute } from "./routes/teacher-records-route";
import { TeacherRecordDetailRoute } from "./routes/teacher-record-detail-route";
import { TeacherSettingsRoute } from "./routes/teacher-settings-route";
import { LoginRoute } from "./routes/login-route";
import { RegisterRoute } from "./routes/register-route";
import { NotFoundRoute } from "./routes/not-found-route";

/**
 * 浏览器端路由表。单独抽出纯数据，便于在没有 DOM 的环境里校验 URL 约定。
 * - /login                 登录页（学生 / 教师切换）
 * - /register              学生注册页（注册后直接进入学生首页）
 * - /                      学生首页
 * - /lesson/:lessonId      课程工作区（固定四课）
 * - /teacher               教师端工作台（左侧功能菜单 + 右侧内容区）
 * - /teacher/accounts      学生账号管理
 * - /teacher/records       学习记录列表
 * - /teacher/records/:id   教师端单条记录详情，可直接分享
 * - /teacher/settings      AI 学伴设置
 */
export const routeTable: RouteObject[] = [
  { path: "/login", element: <LoginRoute /> },
  { path: "/register", element: <RegisterRoute /> },
  {
    path: "/",
    element: <RootLayout />,
    children: [
      { index: true, element: <StudentHomeRoute /> },
      { path: "lesson/:lessonId", element: <LessonRoute /> },
      {
        path: "teacher",
        element: <TeacherLayoutRoute />,
        children: [
          { index: true, element: <TeacherOverviewRoute /> },
          { path: "accounts", element: <TeacherAccountsRoute /> },
          { path: "records", element: <TeacherRecordsRoute /> },
          { path: "records/:recordId", element: <TeacherRecordDetailRoute /> },
          { path: "settings", element: <TeacherSettingsRoute /> },
        ],
      },
      { path: "*", element: <NotFoundRoute /> },
    ],
  },
];
