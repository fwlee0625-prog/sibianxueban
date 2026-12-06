import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { fetchStatus } from "../../lib/api";
import { useNotice } from "./notice-provider";

type AppStatusValue = {
  aiConfigured: boolean;
  ready: boolean;
  refreshStatus: () => Promise<void>;
};

const AppStatusContext = createContext<AppStatusValue | null>(null);

/** 服务端状态：AI 是否可用。全应用只请求一次 /api/status。 */
export function AppStatusProvider({ children }: { children: ReactNode }) {
  const [aiConfigured, setAiConfigured] = useState(false);
  const [ready, setReady] = useState(false);
  const { setError } = useNotice();

  const refreshStatus = useCallback(async () => {
    try {
      const result = await fetchStatus();
      setAiConfigured(result.data.aiConfigured);
    } catch (error) {
      setError(error instanceof Error ? error.message : "操作失败，请稍后重试。");
    } finally {
      setReady(true);
    }
  }, [setError]);

  useEffect(() => { void refreshStatus(); }, [refreshStatus]);

  const value = useMemo<AppStatusValue>(
    () => ({ aiConfigured, ready, refreshStatus }),
    [aiConfigured, ready, refreshStatus],
  );
  return <AppStatusContext.Provider value={value}>{children}</AppStatusContext.Provider>;
}

export function useAppStatus(): AppStatusValue {
  const value = useContext(AppStatusContext);
  if (!value) throw new Error("useAppStatus 必须在 AppStatusProvider 内使用。");
  return value;
}
