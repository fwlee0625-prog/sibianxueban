import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Loader2, UserPlus } from "lucide-react";
import { BrandMark } from "../../components/BrandMark";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { useAuth } from "../providers/auth-provider";

const errorText = (error: unknown) => error instanceof Error ? error.message : "操作失败，请稍后重试。";
export const USERNAME_PATTERN = /^[A-Za-z0-9_-]{3,20}$/;
const RETURN_SECONDS = 3;

type RegisterLocationState = { username?: string } | null;

/**
 * 学生注册页（独立页面）。注册成功后账号为待审核状态，页面提示等待教师审核，
 * 随后自动返回登录页并把刚填的账号密码带回去填好。
 */
export function RegisterRoute() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state ?? null) as RegisterLocationState;
  const { account, ready, register } = useAuth();

  const [username, setUsername] = useState(state?.username ?? "");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [pending, setPending] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(RETURN_SECONDS);

  const backToLogin = useCallback(() => {
    navigate("/login", {
      state: { registered: true, username: username.trim(), password },
    });
  }, [navigate, username, password]);

  useEffect(() => {
    if (!pending) return;
    if (secondsLeft <= 0) { backToLogin(); return; }
    const timer = setTimeout(() => setSecondsLeft(value => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [pending, secondsLeft, backToLogin]);

  if (ready && account) return <Navigate to={account.role === "teacher" ? "/teacher" : "/"} replace />;

  async function submitRegister() {
    const name = username.trim();
    if (!USERNAME_PATTERN.test(name)) { setError("账号需为3–20位字母、数字、下划线或连字符。"); return; }
    if (!displayName.trim()) { setError("请填写姓名或昵称，方便教师审核。"); return; }
    if (password.length < 8) { setError("密码至少需要8位。"); return; }
    if (password !== confirmPassword) { setError("两次输入的密码不一致。"); return; }
    setBusy(true);
    setError("");
    try {
      await register(name, displayName.trim(), password);
      setPending(true);
      setSecondsLeft(RETURN_SECONDS);
    } catch (submitError) {
      setError(errorText(submitError));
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
            <CardTitle className="text-lg">{pending ? "注册已提交" : "注册学生账号"}</CardTitle>
          </CardHeader>
          <CardContent>
            {pending ? (
              <div className="space-y-4">
                <div className="flex items-start gap-3 rounded-xl bg-emerald-50 px-4 py-3 text-emerald-800">
                  <CheckCircle2 size={18} className="mt-0.5 shrink-0"/>
                  <div className="space-y-1 text-sm">
                    <p className="font-medium">账号「{username.trim()}」已创建，正在等待教师审核。</p>
                    <p className="text-emerald-700">教师在后台审核通过后，就可以用这个账号和密码登录。</p>
                  </div>
                </div>
                <p className="text-sm text-slate-500">{secondsLeft} 秒后自动返回登录页，账号和密码已为你填好。</p>
                <Button className="w-full" onClick={backToLogin}>立即返回登录</Button>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label htmlFor="register-username" className="mb-1.5 block text-sm font-medium">账号</label>
                  <Input id="register-username" value={username} onChange={event => setUsername(event.target.value)} autoComplete="username" placeholder="3–20位字母、数字、下划线或连字符"/>
                  <p className="mt-1 text-xs text-muted-foreground">账号大写后即你的学习编号，例如 zhangsan → ZHANGSAN。</p>
                </div>
                <div>
                  <label htmlFor="register-display-name" className="mb-1.5 block text-sm font-medium">姓名或昵称</label>
                  <Input id="register-display-name" value={displayName} onChange={event => setDisplayName(event.target.value)} placeholder="方便教师审核时核对" maxLength={30}/>
                </div>
                <div>
                  <label htmlFor="register-password" className="mb-1.5 block text-sm font-medium">密码</label>
                  <Input id="register-password" type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete="new-password" placeholder="至少8位"/>
                </div>
                <div>
                  <label htmlFor="register-confirm" className="mb-1.5 block text-sm font-medium">确认密码</label>
                  <Input id="register-confirm" type="password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} autoComplete="new-password" placeholder="再输入一次密码" onKeyDown={event => { if (event.key === "Enter") void submitRegister(); }}/>
                </div>
                {error && <p className="text-sm text-rose-600">{error}</p>}
                <Button className="w-full" disabled={busy} onClick={() => void submitRegister()}>
                  {busy ? <Loader2 size={15} className="animate-spin"/> : <UserPlus size={15}/>}提交注册
                </Button>
                <p className="text-xs leading-5 text-muted-foreground">提交后需要教师在后台审核通过，账号才能登录使用。</p>
                <Button variant="ghost" className="w-full" asChild>
                  <Link to="/login"><ArrowLeft size={15}/>返回登录</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">思辨学伴 · 七年级《互联网信息检索》</p>
      </div>
    </main>
  );
}
