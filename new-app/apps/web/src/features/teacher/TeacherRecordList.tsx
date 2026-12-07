import { Download, RefreshCw, Search } from "lucide-react";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import type { TeacherPage } from "../../lib/api";
import { archivedLesson, getLessonTitle, lessons } from "../../lib/lessons";
import { TeacherPageHeader } from "./TeacherPageHeader";

type Props = {
  error: string;
  page: TeacherPage | null;
  query: string;
  onQueryChange: (value: string) => void;
  lessonFilter: string;
  onLessonFilterChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  onSearch: () => void;
  onPageChange: (page: number) => void;
  exportQuery: string;
  selectedRecordId: string;
  onOpenRecord: (id: string) => void;
};

/** 学习记录列表：服务端分页的只读列表，支持搜索、课时与状态筛选，并可导出当前筛选结果。 */
export function TeacherRecordList({
  error, page, query, onQueryChange, lessonFilter, onLessonFilterChange, statusFilter, onStatusFilterChange,
  onSearch, onPageChange, exportQuery, selectedRecordId, onOpenRecord,
}: Props) {
  return (
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-6 sm:px-8 sm:py-8">
      <TeacherPageHeader
        eyebrow="教师端"
        title="学习记录"
        actions={
          <span className="flex items-center gap-3 text-xs text-muted-foreground">
            <a className="inline-flex items-center gap-1 hover:text-slate-800" href={`/api/teacher/export?${exportQuery}`}>
              <Download size={13} />导出筛选记录（JSON）
            </a>
            <a className="inline-flex items-center gap-1 hover:text-slate-800" href={`/api/teacher/export?${exportQuery}&format=csv`}>CSV</a>
          </span>
        }
      />

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_160px_140px_auto]">
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="pl-9"
                value={query}
                onChange={event => onQueryChange(event.target.value)}
                placeholder="搜索学习编号或记录内容"
                onKeyDown={event => { if (event.key === "Enter") onSearch(); }}
              />
            </div>
            <Select value={lessonFilter} onValueChange={onLessonFilterChange}>
              <SelectTrigger aria-label="按课时筛选学习记录">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部课时</SelectItem>
                {lessons.map(item => <SelectItem key={item.id} value={String(item.id)}>第{item.id}课</SelectItem>)}
                <SelectItem value={String(archivedLesson.id)}>旧版第 5 课</SelectItem>
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={onStatusFilterChange}>
              <SelectTrigger aria-label="按任务状态筛选学习记录">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部状态</SelectItem>
                <SelectItem value="draft">草稿</SelectItem>
                <SelectItem value="submitted">已提交</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={onSearch}>
              <RefreshCw size={14} />筛选
            </Button>
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>共 {page?.total ?? 0} 条学习记录</span>
          </div>

          <div className="app-table-frame">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b text-xs text-muted-foreground">
                  <th className="px-3 py-3 font-medium">学习编号</th>
                  <th className="px-3 py-3 font-medium">课程</th>
                  <th className="px-3 py-3 font-medium">初答</th>
                  <th className="px-3 py-3 font-medium">消息数</th>
                  <th className="px-3 py-3 font-medium">提示</th>
                  <th className="px-3 py-3 font-medium">状态</th>
                  <th className="px-3 py-3 font-medium">更新时间</th>
                </tr>
              </thead>
              <tbody>
                {page?.records.map(record => (
                  <tr
                    key={record.id}
                    onClick={() => onOpenRecord(record.id)}
                    data-interactive
                    data-selected={selectedRecordId === record.id}
                    className="cursor-pointer border-b last:border-0"
                  >
                    <td className="px-3 py-3 font-medium">
                      <button type="button" className="rounded underline-offset-4 hover:underline focus-visible:underline"
                        onClick={event => { event.stopPropagation(); onOpenRecord(record.id); }}
                        aria-label={`查看 ${record.studentCode} 的第 ${record.lessonId} 课记录`}>
                        {record.studentCode}
                      </button>
                    </td>
                    <td className="px-3 py-3">{getLessonTitle(record.lessonId)}</td>
                    <td className="px-3 py-3">{record.initialAttempt ? "已确认" : "未确认"}</td>
                    <td className="px-3 py-3 tabular-nums">{record.messageCount}</td>
                    <td className="px-3 py-3">{record.level}/3</td>
                    <td className="px-3 py-3">
                      <Badge variant={record.status === "submitted" ? "success" : "muted"}>
                        {record.status === "submitted" ? "已提交" : "草稿"}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-500">{new Date(record.updatedAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!page?.records.length && <div className="py-12 text-center text-sm text-muted-foreground">没有符合条件的学习记录</div>}

          <div className="flex items-center justify-between border-t pt-3">
            <span className="text-xs text-muted-foreground">第 {page?.page ?? 1} / {page?.totalPages ?? 1} 页</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={!page || page.page <= 1} onClick={() => onPageChange((page?.page ?? 1) - 1)}>
                上一页
              </Button>
              <Button size="sm" variant="outline" disabled={!page || page.page >= page.totalPages} onClick={() => onPageChange((page?.page ?? 1) + 1)}>
                下一页
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {error && <p className="text-sm text-rose-600">{error}</p>}
    </div>
  );
}
