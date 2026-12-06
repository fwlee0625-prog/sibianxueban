import { BookOpen, ChevronDown } from "lucide-react";
import { Card } from "../../components/ui/card";
import type { LearningRecord } from "../../lib/api";
import { lessons } from "../../lib/lessons";

export function LessonContextBlock({ record }: { record: LearningRecord }) {
  const summary = record.context.length ? `已带入 ${record.context.length} 份成果` : "暂无前课成果";
  return (
    <Card>
      <details>
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-5 py-4">
          <BookOpen size={16} className="text-slate-500" />
          <strong className="text-sm">前课成果</strong>
          <span className="text-xs text-slate-500">{summary}</span>
          <ChevronDown size={14} className="ml-auto text-muted-foreground" />
        </summary>
        <div className="space-y-3 border-t px-5 py-4">
          <p className="text-sm text-slate-500">
            {record.status === "submitted"
              ? "这里保留提交时带入的成果。"
              : "已保存的前课成果会自动带入，供本课学伴参考。"}
          </p>
          {record.context.map(item => (
            <details key={item.recordId} className="app-inset p-3">
              <summary className="cursor-pointer text-sm font-medium">
                第 {item.lessonId} 课 · {lessons[item.lessonId - 1].outcome}
              </summary>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600">{item.summary}</p>
            </details>
          ))}
        </div>
      </details>
    </Card>
  );
}
