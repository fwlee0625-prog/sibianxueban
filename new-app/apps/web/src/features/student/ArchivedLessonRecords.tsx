import type { LearningRecord } from "../../lib/api";
import { archivedLesson } from "../../lib/lessons";
import { LessonContextBlock } from "./LessonContextBlock";

function ArchivedTaskFields({ fields }: { fields: Record<string, string> }) {
  return (
    <dl className="space-y-2">
      {archivedLesson.fields.map(field => (
        <div key={field.key}>
          <dt className="font-medium">{field.label}</dt>
          <dd className="whitespace-pre-wrap break-words text-muted-foreground">{fields[field.key] || "尚未填写"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ArchivedLessonRecords({ records }: { records: LearningRecord[] }) {
  if (!records.length) return null;

  return (
    <details className="mt-4 border-t border-border pt-3 text-sm">
      <summary className="cursor-pointer font-medium">{archivedLesson.title}</summary>
      <p className="mt-2 text-muted-foreground">可以回看以前写下的内容。四课的学习进度在上方显示。</p>
      <div className="mt-3 space-y-3">
        {records.map(record => (
          <details key={record.id} className="app-inset p-3">
            <summary className="cursor-pointer font-medium">
              {record.status === "submitted" ? "已提交" : "草稿"} · <time dateTime={record.updatedAt}>{new Date(record.updatedAt).toLocaleString()}</time>
            </summary>
            <div className="mt-3 space-y-4">
              <ArchivedTaskFields fields={record.initialAttempt ? { ...record.fields, initial: record.initialAttempt.text } : record.fields} />
              {record.context.length > 0 && <LessonContextBlock record={record} archived />}
              {record.messages.length > 0 && (
                <details>
                  <summary className="cursor-pointer font-medium">查看学伴对话</summary>
                  <ol className="mt-2 space-y-2">
                    {record.messages.map(message => (
                      <li key={message.id} className="whitespace-pre-wrap break-words text-muted-foreground">
                        <strong className="text-foreground">{message.role === "user" ? "我：" : "学伴："}</strong>
                        {message.source === "imported" && <span>（导入）</span>}
                        {message.content}
                      </li>
                    ))}
                  </ol>
                </details>
              )}
              {record.revisions.length > 0 && (
                <details>
                  <summary className="cursor-pointer font-medium">查看任务单的修改历史</summary>
                  <div className="mt-2 space-y-2">
                    {record.revisions.map((revision, index) => (
                      <details key={revision.id} className="rounded-lg border p-2">
                        <summary className="cursor-pointer">
                          第 {index + 1} 版 · <time dateTime={revision.time}>{new Date(revision.time).toLocaleString()}</time>
                        </summary>
                        <ArchivedTaskFields fields={revision.fields} />
                      </details>
                    ))}
                  </div>
                </details>
              )}
            </div>
          </details>
        ))}
      </div>
    </details>
  );
}
