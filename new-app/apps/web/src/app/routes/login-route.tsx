import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { GraduationCap, Loader2, ShieldCheck, UserPlus } from "lucide-react";
import { BrandMark } from "../../components/BrandMark";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { Tabs } from "../../components/ui/tabs";
import { useAuth } from "../providers/auth-provider";

const errorText = (error: unknown) => error instanceof Error ? error.message : "操作失败，请稍后重试。";

export function LoginRoute() {
  const navigate = useNavigate();
  const { account, ready, login, teacherConfigured } = useAuth();

  const [role, setRole] = useState<"student" | "teacher">("student");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const switchRole = (next: string) => {
    setRole(next === "teacher" ? "teacher" : "student");
    setError("");
  };

  if (ready && account) return <Navigate to={account.role === "teacher" ? "/teacher" : "/"} replace />;

  async function submitLogin() {
    if (!username.trim() || !password) { setError("请输入账号和密码。"); return; }
    setBusy(true);
    setError("");
    try {
      const loggedIn = await login(role, username.trim(), password);
      setPassword("");
      navigate(loggedIn.role === "teacher" ? "/teacher" : "/", { replace: true });
    } catch (loginError) {
      setError(errorText(loginError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <BrandMark className="size-12 rounded-2xl" />
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">思辨学伴</h1>
          <p className="mt-1 text-xs tracking-[.18em] text-muted-foreground">SIBIAN LEARNING COMPANION</p>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">登录</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs
              value={role}
              onValueChange={switchRole}
              items={[
                { value: "student", label: "学生登录", icon: <GraduationCap size={15}/> },
                { value: "teacher", label: "教师登录", icon: <ShieldCheck size={15}/> },
              ]}
            >
              <div className="space-y-3">
                <div>
                  <label htmlFor="login-username" className="mb-1.5 block text-sm font-medium">账号</label>
                  <Input id="login-username" value={username} onChange={event => setUsername(event.target.value)} autoComplete="username" placeholder={role === "teacher" ? "教师账号" : "请输入座位号，例如 07"}/>
                </div>
                <div>
                  <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium">密码</label>
                  <Input id="login-password" type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" placeholder="请输入密码" onKeyDown={event => { if (event.key === "Enter") void submitLogin(); }}/>
                </div>
                {error && <p className="text-sm text-rose-600">{error}</p>}
                {role === "teacher" && !teacherConfigured && <p className="text-sm text-amber-700">教师账号尚未初始化，请先在服务端运行 pnpm setup。</p>}
                <Button className="w-full" disabled={busy || !username.trim() || !password} onClick={() => void submitLogin()}>
                  {busy && <Loader2 size={15} className="animate-spin"/>}登录
                </Button>
              </div>

              {role === "student" && (
                <div className="mt-5 border-t pt-4">
                  <Button variant="outline" className="w-full" asChild>
                    <Link to="/register" state={{ username: username.trim() }}><UserPlus size={15}/>还没有账号？注册</Link>
                  </Button>
                </div>
              )}
            </Tabs>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">思辨学伴 · 七年级《互联网信息检索》</p>
      </div>
    </main>
  );
}
