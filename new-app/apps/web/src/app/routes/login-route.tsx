import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { CheckCircle2, GraduationCap, Loader2, ShieldCheck, UserPlus } from "lucide-react";
import { BrandMark } from "../../components/BrandMark";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { Tabs } from "../../components/ui/tabs";
import { cn } from "../../lib/utils";
import { useAuth } from "../providers/auth-provider";

const errorText = (error: unknown) => error instanceof Error ? error.message : "操作失败，请稍后重试。";
const NOTICE_HOLD_MS = 3800;
const NOTICE_FADE_MS = 500;

type LoginLocationState = { registered?: boolean; username?: string; password?: string } | null;

/**
 * 登录页：上方切换学生/教师登录；学生标签下方进入独立注册页。
 * 注册成功后跳回本页时，会把刚填的账号密码带回来填好并提示等待审核。
 */
export function LoginRoute() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state ?? null) as LoginLocationState;
  const { account, ready, login, teacherConfigured } = useAuth();

  const [role, setRole] = useState<"student" | "teacher">("student");
  const [username, setUsername] = useState(state?.registered ? state.username ?? "" : "");
  const [password, setPassword] = useState(state?.registered ? state.password ?? "" : "");
  const [fromRegister, setFromRegister] = useState(Boolean(state?.registered));
  const [noticeFading, setNoticeFading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // 回填的密码只留在内存里的路由状态中，读完立即清掉，避免留在浏览器历史里。
  useEffect(() => {
    if (!state?.registered) return;
    setRole("student");
    setUsername(state.username ?? "");
    setPassword(state.password ?? "");
    setFromRegister(true);
    navigate("/login", { replace: true, state: null });
  }, [state, navigate]);

  // 注册成功提示只出现一次：停留片刻后淡出，不再常驻在登录表单上方。
  useEffect(() => {
    if (!fromRegister) return;
    const fadeTimer = setTimeout(() => setNoticeFading(true), NOTICE_HOLD_MS);
    const hideTimer = setTimeout(() => setFromRegister(false), NOTICE_HOLD_MS + NOTICE_FADE_MS);
    return () => { clearTimeout(fadeTimer); clearTimeout(hideTimer); };
  }, [fromRegister]);

  const switchRole = (next: string) => {
    setRole(next === "teacher" ? "teacher" : "student");
    setError("");
    setFromRegister(false);
  };

  if (ready && account) return <Navigate to={account.role === "teacher" ? "/teacher" : "/"} replace />;

  async function submitLogin() {
    if (!username.trim() || !password) { setError("请输入账号和密码。"); return; }
    setBusy(true);
    setError("");
    try {
      const loggedIn = await login(role, username.trim(), password);
      setPassword("");
      setFromRegister(false);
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
                {fromRegister && role === "student" && (
                  <div className={cn(
                    "flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800 transition-opacity duration-500",
                    noticeFading ? "opacity-0" : "opacity-100",
                  )}>
                    <CheckCircle2 size={16} className="mt-0.5 shrink-0"/>
                    <span>注册已提交，请等待教师审核通过后再登录。账号和密码已为你填好。</span>
                  </div>
                )}
                <div>
                  <label htmlFor="login-username" className="mb-1.5 block text-sm font-medium">账号</label>
                  <Input id="login-username" value={username} onChange={event => setUsername(event.target.value)} autoComplete="username" placeholder={role === "teacher" ? "教师账号" : "学生账号"}/>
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
