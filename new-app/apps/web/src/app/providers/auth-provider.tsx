import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { fetchAuthMe, loginAccount, logoutAccount, registerStudent, type Account } from "../../lib/api";

type AuthValue = {
  account: Account | null;
  teacherConfigured: boolean;
  ready: boolean;
  login: (role: "student" | "teacher", username: string, password: string) => Promise<Account>;
  register: (username: string, displayName: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

/** 登录态：进入系统时先确认当前账号，未登录一律跳转登录页。 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null);
  const [teacherConfigured, setTeacherConfigured] = useState(true);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const result = await fetchAuthMe();
      setAccount(result.account);
      setTeacherConfigured(result.teacherConfigured);
    } catch {
      setAccount(null);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const login = useCallback(async (role: "student" | "teacher", username: string, password: string) => {
    const result = await loginAccount(role, username, password);
    setAccount(result.account);
    return result.account;
  }, []);

  const register = useCallback(async (username: string, displayName: string, password: string) => {
    await registerStudent(username, displayName, password);
  }, []);

  const logout = useCallback(async () => {
    await logoutAccount().catch(() => undefined);
    setAccount(null);
  }, []);

  const value = useMemo<AuthValue>(
    () => ({ account, teacherConfigured, ready, login, register, logout, refresh }),
    [account, teacherConfigured, ready, login, register, logout, refresh],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth 必须在 AuthProvider 内使用。");
  return value;
}
