import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  Database,
  Image,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import type { LearningRecord } from "../../lib/api";
import { archivedLesson, lessons, type LessonDefinition } from "../../lib/lessons";
import { ArchivedLessonRecords } from "./ArchivedLessonRecords";

type Props = {
  studentCode: string;
  submittedCount: number;
  nextLesson: LessonDefinition;
  openLesson: (lessonId: number) => void;
  studentRecords: LearningRecord[];
  importFile: (file: File) => void;
};

const lessonIcons = [Search, Database, SlidersHorizontal, Image];
const exportActions = [
  { label: "导出 JSON", query: "", tone: "blue" },
  { label: "导出 CSV", query: "&format=csv", tone: "green" },
];

export function StudentHome({
  studentCode,
  submittedCount,
  nextLesson,
  openLesson,
  studentRecords,
  importFile,
}: Props) {
  const latestByLesson = new Map<number, LearningRecord>();
  for (const record of studentRecords) {
    const latest = latestByLesson.get(record.lessonId);
    if (!latest || record.updatedAt.localeCompare(latest.updatedAt) > 0) {
      latestByLesson.set(record.lessonId, record);
    }
  }
  const allSubmitted = submittedCount === lessons.length;
  const primaryLabel = allSubmitted
    ? "回看学习成果"
    : lessons.some(lesson => latestByLesson.has(lesson.id))
      ? "继续学习"
      : "开启第一课";
  const exportUrl = `/api/student/export?studentCode=${encodeURIComponent(studentCode)}`;

  return (
    <main className="student-home page-home-width">
      <section
        className="student-glass student-home-hero"
        aria-labelledby="student-home-title"
      >
        <img
          className="student-home-illustration"
          src="/images/student-home-search.webp"
          alt=""
          width="720"
          height="540"
        />
        <div className="student-home-intro">
          <p className="student-home-eyebrow">
            七年级信息科技 · 互联网信息检索
          </p>
          <h1 id="student-home-title">
            把一个问题，变成一张<span>有依据的校园科普海报。</span>
          </h1>
          <div className="student-home-cta">
            <Button
              type="button"
              size="lg"
              className="rounded-full px-5"
              onClick={() => openLesson(nextLesson.id)}
            >
              {primaryLabel}
              <ArrowRight
                size={19}
                className="text-[var(--app-highlight)]"
                aria-hidden="true"
              />
            </Button>
            <span>
              第 {nextLesson.id} 课 · {nextLesson.title}
            </span>
          </div>
        </div>
      </section>

      <section
        className="student-glass student-home-progress"
        aria-labelledby="student-progress-title"
      >
        <h2 id="student-progress-title">我的学习进度</h2>
        <div className="student-progress-ring">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle className="student-progress-track" cx="50" cy="50" r="44" />
            <circle
              className="student-progress-value"
              cx="50"
              cy="50"
              r="44"
              pathLength="100"
              strokeDasharray={`${(submittedCount * 100) / lessons.length} 100`}
            />
          </svg>
          <div className="student-progress-label">
            <strong>
              {submittedCount}/{lessons.length}
            </strong>
            <span>课时已提交</span>
          </div>
        </div>
      </section>

      <section className="student-glass" aria-labelledby="student-path-title">
        <h2 id="student-path-title">你的探索路径</h2>
        <ol className="student-lesson-list">
          {lessons.map((lesson, index) => {
            const record = latestByLesson.get(lesson.id);
            const done = record?.status === "submitted";
            const recommended = !allSubmitted && lesson.id === nextLesson.id;
            const LessonIcon = lessonIcons[index] ?? Search;

            return (
              <li key={lesson.id}>
                <button
                  type="button"
                  className="student-lesson"
                  data-recommended={recommended}
                  onClick={() => openLesson(lesson.id)}
                >
                  <span
                    className="app-icon-tile student-lesson-icon"
                    data-tone={
                      ["blue", "green", "blue", "violet"][index]
                    }
                  >
                    <LessonIcon size={20} aria-hidden="true" />
                  </span>
                  <span className="student-lesson-details">
                    <span className="student-lesson-heading">
                      <span>第 {lesson.id} 课</span>
                      <span className="student-lesson-dimension">{lesson.dimension}</span>
                    </span>
                    <strong>{lesson.title}</strong>
                    <span className="student-lesson-meta">
                      <span>{lesson.subtitle}</span>
                      <span>学习成果：{lesson.outcome}</span>
                    </span>
                  </span>
                  {record && (
                    <Badge
                      variant={done ? "success" : "muted"}
                      className={
                        done
                          ? "student-lesson-status"
                          : "student-lesson-status bg-[#e5f4bd] text-[#394520]"
                      }
                    >
                      {done ? "已提交" : "草稿"}
                    </Badge>
                  )}
                  <ArrowRight
                    className="student-lesson-arrow"
                    size={18}
                    aria-hidden="true"
                  />
                </button>
              </li>
            );
          })}
        </ol>
        <ArchivedLessonRecords records={studentRecords.filter(record => record.lessonId === archivedLesson.id)} />
      </section>

      <aside
        className="student-home-aside"
        aria-labelledby="student-code-title"
      >
        <section className="student-glass">
          <h2 id="student-code-title">学习编号</h2>
          {studentCode && <p className="student-code-value">{studentCode}</p>}
          <p className="student-code-help">
            换设备时用同一账号登录即可继续学习；忘记密码请找老师重置。
          </p>
          {studentCode && (
            <div className="student-home-utilities">
              {exportActions.map(({ label, query, tone }) => (
                <a
                  key={label}
                  className="student-home-utility"
                  href={exportUrl + query}
                >
                  <span
                    className="app-icon-tile student-lesson-icon"
                    data-tone={tone}
                  >
                    <ArrowDownToLine size={19} aria-hidden="true" />
                  </span>
                  <span>{label}</span>
                </a>
              ))}
              <label className="student-home-utility">
                <span
                  className="app-icon-tile student-lesson-icon"
                  data-tone="violet"
                >
                  <ArrowUpFromLine size={19} aria-hidden="true" />
                </span>
                <span>导入 JSON 任务副本</span>
                <input
                  className="sr-only"
                  type="file"
                  accept="application/json,.json"
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    if (file) importFile(file);
                    event.currentTarget.value = "";
                  }}
                />
              </label>
            </div>
          )}
        </section>
        <div className="student-glass student-home-privacy">
          <ShieldCheck
            size={19}
            className="shrink-0 text-[#4d6729]"
            aria-hidden="true"
          />
          <p>
            学习过程以学习编号保存。请勿在任务单中填写真实姓名、电话或家庭住址。
          </p>
        </div>
      </aside>
    </main>
  );
}
