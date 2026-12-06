import { useEffect, useState, type FormEvent } from "react";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { fetchDeepSeekSettings, removeDeepSeekSettings, saveDeepSeekSettings, type DeepSeekSettings } from "../../lib/api";
import { TeacherPageHeader } from "./TeacherPageHeader";

const sourceLabels = {
  none: "未配置",
  environment: "已配置 · 服务端环境变量",
  teacher: "已配置 · 教师端",
};

type Props = { onSettingsChange: () => Promise<void> };

export function TeacherSettings({ onSettingsChange }: Props) {
  const [settings, setSettings] = useState<DeepSeekSettings>();
  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void fetchDeepSeekSettings(controller.signal).then(setSettings).catch((cause: unknown) => {
      if (!controller.signal.aborted) {
        setError(cause instanceof Error ? cause.message : "无法读取系统设置，请刷新页面重试。");
      }
    });
    return () => controller.abort();
  }, []);

  async function updateSettings(action: "save" | "remove") {
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const updated = action === "save" ? await saveDeepSeekSettings(apiKey) : await removeDeepSeekSettings();
      setSettings(updated);
      setApiKey("");
      setFeedback(action === "save" ? "密钥已保存。" : "密钥已移除。");
      await onSettingsChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "操作失败，请稍后重试。");
    } finally {
      setBusy(false);
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (settings && !busy && apiKey.trim()) void updateSettings("save");
  }

  function remove() {
    if (window.confirm("移除密钥后，学生将暂时无法使用 AI 学伴对话。确定移除吗？")) {
      void updateSettings("remove");
    }
  }

  const configured = settings !== undefined && settings.source !== "none";
  return (
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-6 sm:px-8 sm:py-8">
      <TeacherPageHeader eyebrow="教师端" title="系统设置" />
      <Card className="max-w-xl">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">AI 学伴</h2>
            {settings && <Badge variant={configured ? "success" : "muted"}>{sourceLabels[settings.source]}</Badge>}
          </div>
          <CardDescription>配置 DeepSeek API Key 后，全校学生可使用 AI 学伴对话。</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={save}>
            <div className="space-y-2">
              <label htmlFor="deepseek-api-key" className="block text-sm font-medium">DeepSeek API Key</label>
              <Input
                id="deepseek-api-key"
                type="password"
                autoComplete="new-password"
                spellCheck={false}
                maxLength={512}
                placeholder={configured ? "输入新密钥以替换" : "输入 DeepSeek API Key"}
                value={apiKey}
                onChange={event => setApiKey(event.target.value)}
                disabled={!settings || busy}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={!settings || busy || !apiKey.trim()}>{configured ? "更换密钥" : "保存密钥"}</Button>
              {configured && <Button type="button" variant="outline" onClick={remove} disabled={busy}>移除密钥</Button>}
            </div>
            {!settings && !error && <p role="status" className="text-sm text-slate-500">正在读取配置…</p>}
            {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
            {feedback && <p role="status" className="text-sm text-emerald-700">{feedback}</p>}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
