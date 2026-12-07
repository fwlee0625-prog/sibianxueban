import { ArrowLeft, Download, Loader2 } from "lucide-react";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import type { LearningRecord } from "../../lib/api";
import { getLessonTitle } from "../../lib/lessons";
import { TeacherPageHeader } from "./TeacherPageHeader";

type Revision = LearningRecord["revisions"][number];

type Props = {
  error: string;
  record: LearningRecord | null;
  loading: boolean;
  compareRevisionA: string;
  onCompareRevisionAChange: (value: string) => void;
  compareRevisionB: string;
  onCompareRevisionBChange: (value: string) => void;
  revisionA: Revision | undefined;
  revisionB: Revision | undefined;
  changedRevisionFields: string[];
  onBack: () => void;
};

/** 学习记录详情：初答、任务单、完整对话、版本对比、事件与前课快照的只读视图。 */
export function TeacherRecordDetail({
  error, record, loading, compareRevisionA, onCompareRevisionAChange, compareRevisionB, onCompareRevisionBChange,
  revisionA, revisionB, changedRevisionFields, onBack,
}: Props) {
  return (
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-6 sm:px-8 sm:py-8">
      <TeacherPageHeader
        eyebrow="教师端"
        title={record && !loading ? `学习编号 ${record.studentCode}` : "学习详情"}
        actions={
          <Button size="sm" variant="outline" onClick={onBack}>
            <ArrowLeft size={14} />返回列表
          </Button>
        }
      />

      {loading && (
        <div className="flex items-center justify-center app-glass py-16 text-sm text-muted-foreground">
          <Loader2 size={15} className="mr-2 animate-spin" />正在加载学习记录……
        </div>
      )}

      {!loading && !record && (
        <div className="app-glass py-16 text-center text-sm text-muted-foreground">
          没有找到这条学习记录，请从学习记录列表重新选择。
        </div>
      )}

      {record && !loading && (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 space-y-4">
            <Card>
              <CardContent className="space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-lg font-semibold">{record.studentCode}</div>
                    <div className="mt-1 text-xs text-slate-500">
                      第{record.lessonId}课 · {getLessonTitle(record.lessonId)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={record.status === "submitted" ? "success" : "muted"}>
                      {record.status === "submitted" ? "已提交" : "草稿"}
                    </Badge>
                    <a
                      className="inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs hover:bg-slate-50"
                      href={`/api/teacher/records/${record.id}/export`}
                    >
                      <Download size={13} />导出此记录
                    </a>
                  </div>
                </div>
                <div className="app-inset p-3">
                  <div className="text-xs font-semibold text-slate-500">独立初答</div>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6">{record.initialAttempt?.text ?? "尚未确认"}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">任务单内容</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {Object.entries(record.fields).map(([key, value]) => (
                  <div key={key} className="border-b pb-2 last:border-0">
                    <div className="text-xs text-muted-foreground">{key}</div>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6">{value || "—"}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">完整对话（{record.messages.length}条）</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="max-h-96 space-y-2 overflow-y-auto">
                  {record.messages.map(message => (
                    <div key={message.id} className="app-inset p-3">
                      <div className="flex justify-between text-[10px] text-muted-foreground">
                        <span>{message.role === "user" ? "学生" : "AI学伴"} · {message.source}</span>
                        <span>{new Date(message.time).toLocaleString()}</span>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-5 text-slate-600">{message.content}</p>
                    </div>
                  ))}
                  {!record.messages.length && <p className="py-6 text-center text-xs text-muted-foreground">这条记录还没有对话。</p>}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="min-w-0 space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">过程版本（{record.revisions.length}）</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {record.revisions.slice().reverse().map(revision => (
                  <div key={revision.id} className="flex justify-between border-b pb-2 text-xs last:border-0">
                    <span>{revision.reason === "submitted" ? "提交" : revision.reason === "reopened" ? "重新修改" : "内容修改"}</span>
                    <span className="text-muted-foreground">{new Date(revision.time).toLocaleString()}</span>
                  </div>
                ))}
                {!record.revisions.length && <p className="text-xs text-muted-foreground">暂无历史版本。</p>}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">版本对比</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {record.revisions.length < 2 ? (
                  <p className="text-xs text-muted-foreground">至少有两个历史版本后才能进行对比。</p>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <Select value={compareRevisionA} onValueChange={onCompareRevisionAChange}>
                        <SelectTrigger size="sm" aria-label="选择对比版本 A">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {record.revisions.map((revision, index) => (
                            <SelectItem key={revision.id} value={revision.id}>
                              版本 {index + 1} · {new Date(revision.time).toLocaleDateString()}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Select value={compareRevisionB} onValueChange={onCompareRevisionBChange}>
                        <SelectTrigger size="sm" aria-label="选择对比版本 B">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {record.revisions.map((revision, index) => (
                            <SelectItem key={revision.id} value={revision.id}>
                              版本 {index + 1} · {new Date(revision.time).toLocaleDateString()}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {changedRevisionFields.length === 0 ? (
                      <p className="text-xs text-muted-foreground">所选版本的任务单字段没有差异。</p>
                    ) : (
                      changedRevisionFields.map(key => (
                        <div key={key} className="space-y-2 border-t pt-2">
                          <div className="text-xs font-medium text-slate-600">{key}</div>
                          <div className="grid grid-cols-2 gap-2">
                            <p className="whitespace-pre-wrap break-words rounded-lg bg-rose-50 p-2 text-xs leading-5 text-slate-600">
                              {revisionA?.fields[key] || "（空）"}
                            </p>
                            <p className="whitespace-pre-wrap break-words rounded-lg bg-emerald-50 p-2 text-xs leading-5 text-slate-600">
                              {revisionB?.fields[key] || "（空）"}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">学习事件（{record.events.length}）</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {record.events.slice().reverse().map(event => (
                  <div key={event.id} className="flex items-start justify-between gap-3 border-b pb-2 text-xs last:border-0">
                    <span>{event.detail || event.type}</span>
                    <span className="shrink-0 text-muted-foreground">{new Date(event.time).toLocaleString()}</span>
                  </div>
                ))}
                {!record.events.length && <p className="text-xs text-muted-foreground">暂无学习事件。</p>}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">前课成果快照（{record.context.length}）</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {record.context.length === 0 ? (
                  <p className="text-xs text-muted-foreground">本课没有引用前课成果。</p>
                ) : (
                  record.context.map(context => (
                    <div key={context.recordId} className="app-inset p-3">
                      <div className="text-xs font-medium">第 {context.lessonId} 课</div>
                      <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-5 text-slate-600">{context.summary}</p>
                      <div className="mt-2 text-[10px] text-muted-foreground">确认时间：{new Date(context.confirmedAt).toLocaleString()}</div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="space-y-3 p-5">
                <div className="border-t-0 text-[11px] leading-5 text-muted-foreground">
                  应用版本 {record.metadata.appVersion} · Prompt {record.metadata.promptVersion} · Policy {record.metadata.policyVersion} · Model {record.metadata.model ?? "未记录"}
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    className="inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs hover:bg-slate-50"
                    href={`/api/teacher/records/${record.id}/export`}
                  >
                    <Download size={13} />导出此记录
                  </a>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {error && <p className="text-sm text-rose-600">{error}</p>}
    </div>
  );
}
