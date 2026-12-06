import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

export type NoticeTone = "info" | "error";
export type Notice = { message: string; tone: NoticeTone };

type NoticeValue = {
  notice: Notice | null;
  setNotice: (message: string) => void;
  setError: (message: string) => void;
  clearNotice: () => void;
};

const NoticeContext = createContext<NoticeValue | null>(null);
const INFO_TTL = 5000;

/** 应用级消息提示：普通回执自动消失，出错提示保留到用户关闭。 */
export function NoticeProvider({ children }: { children: ReactNode }) {
  const [notice, setNoticeState] = useState<Notice | null>(null);
  const timer = useRef<number | null>(null);

  const clearNotice = useCallback(() => {
    if (timer.current !== null) { window.clearTimeout(timer.current); timer.current = null; }
    setNoticeState(null);
  }, []);

  const show = useCallback((message: string, tone: NoticeTone) => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    setNoticeState({ message, tone });
    if (tone === "info") {
      timer.current = window.setTimeout(() => { timer.current = null; setNoticeState(null); }, INFO_TTL);
    } else {
      timer.current = null;
    }
  }, []);

  const setNotice = useCallback((message: string) => show(message, "info"), [show]);
  const setError = useCallback((message: string) => show(message, "error"), [show]);

  useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current); }, []);

  const value = useMemo<NoticeValue>(
    () => ({ notice, setNotice, setError, clearNotice }),
    [notice, setNotice, setError, clearNotice],
  );
  return <NoticeContext.Provider value={value}>{children}</NoticeContext.Provider>;
}

export function useNotice(): NoticeValue {
  const value = useContext(NoticeContext);
  if (!value) throw new Error("useNotice 必须在 NoticeProvider 内使用。");
  return value;
}
