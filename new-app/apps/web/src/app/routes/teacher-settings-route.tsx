import { useAppStatus } from "../providers/app-status-provider";
import { TeacherSettings } from "../../features/teacher/TeacherSettings";

export function TeacherSettingsRoute() {
  const { refreshStatus } = useAppStatus();
  return <TeacherSettings onSettingsChange={refreshStatus} />;
}
