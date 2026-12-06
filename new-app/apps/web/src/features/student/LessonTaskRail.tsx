import { BookOpen, ChevronDown, Flag } from "lucide-react";
import type { LessonDefinition } from "../../lib/lessons";

/** 左侧任务栏：本课要做什么，以及可展开的成果要求与知识提示。 */
export function LessonTaskRail({ lesson }: { lesson: LessonDefinition }) {
  return (
    <aside className="xl:sticky xl:top-6">
      <div className="app-glass p-5">
        <div className="text-xs font-semibold tracking-wide text-[var(--app-icon-blue-ink)]">本课要做什么</div>
        <h2 className="mt-2 text-sm font-medium leading-6 text-slate-700">{lesson.task}</h2>
        <details className="group mt-4 border-t border-border pt-3">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900">
            <span>查看成果要求与知识提示</span>
            <ChevronDown size={15} aria-hidden="true" className="ml-auto shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
          </summary>
          <p className="mt-3 text-xs leading-6 text-slate-500">{lesson.overview}</p>
          <h3 className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-slate-700"><Flag size={14} />你要留下的成果</h3>
          <ul className="mt-2 space-y-1.5">
            {lesson.deliverables.map((item, index) => (
              <li key={item} className="flex gap-2 text-xs leading-5 text-slate-600">
                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-secondary text-[10px] text-muted-foreground">{index + 1}</span>
                {item}
              </li>
            ))}
          </ul>
          <h3 className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-slate-700"><BookOpen size={14} />知识小卡</h3>
          <div className="mt-2 space-y-2">
            {lesson.concepts.map(item => <p key={item} className="text-xs leading-6 text-slate-500">{item}</p>)}
          </div>
        </details>
      </div>
    </aside>
  );
}
