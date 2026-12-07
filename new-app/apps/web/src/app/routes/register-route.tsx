import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { ArrowLeft, Loader2, UserPlus } from "lucide-react";
import { BrandMark } from "../../components/BrandMark";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { useAuth } from "../providers/auth-provider";

const errorText = (error: unknown) => error instanceof Error ? error.message : "操作失败，请稍后重试。";
type RegisterLocationState = { username?: string } | null;

export function RegisterRoute() {
  const location = useLocation();
  const state = (location.state ?? null) as RegisterLocationState;
  const { account, ready, register } = useAuth();

  const [username, setUsername] = useState(state?.username ?? "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (ready && account) return <Navigate to={account.role === "teacher" ? "/teacher" : "/"} replace />;

  async function submitRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || busy) return;
    const name = username.trim();
    if (!name) { setError("请输入你的座位号。"); return; }
    if (password.length < 8) { setError("密码至少需要8位。"); return; }
    if (password !== confirmPassword) { setError("两次输入的密码不一致。"); return; }
    setBusy(true);
    setError("");
    try {
      await register(name, password);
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
            <CardTitle className="text-lg">注册学生账号</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={submitRegister}>
              <div>
                <label htmlFor="register-username" className="mb-1.5 block text-sm font-medium">账号</label>
                <Input id="register-username" value={username} onChange={event => setUsername(event.target.value)} autoComplete="username" placeholder="请输入座位号，例如 07" aria-describedby="register-username-hint"/>
                <p id="register-username-hint" className="mt-1 text-xs text-muted-foreground">座位号也用作你的学习编号。</p>
              </div>
              <div>
                <label htmlFor="register-password" className="mb-1.5 block text-sm font-medium">密码</label>
                <Input id="register-password" type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete="new-password" placeholder="至少8位"/>
              </div>
              <div>
                <label htmlFor="register-confirm" className="mb-1.5 block text-sm font-medium">确认密码</label>
                <Input id="register-confirm" type="password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} autoComplete="new-password" placeholder="再输入一次密码"/>
              </div>
              {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
              <Button type="submit" className="w-full" disabled={!ready || busy}>
                {busy ? <Loader2 size={15} className="animate-spin"/> : <UserPlus size={15}/>}注册并进入学习
              </Button>
              <Button variant="ghost" className="w-full" asChild>
                <Link to="/login"><ArrowLeft size={15}/>返回登录</Link>
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">思辨学伴 · 七年级《互联网信息检索》</p>
      </div>
    </main>
  );
}
