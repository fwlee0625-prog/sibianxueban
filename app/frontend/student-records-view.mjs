import { jsxRuntime } from './vendor/react.mjs';
import {
  BookOpenIcon,
  ChevronRightIcon,
  ClipboardListIcon,
  ShieldCheckIcon,
  ArrowRightIcon,
  CloudOffIcon,
  XIcon,
  CloudIcon,
  ArrowDownToLineIcon,
  DownloadIcon,
  FileCheckCornerIcon,
  MessageCircleIcon,
  SearchIcon,
  PlusIcon,
  FileTextIcon,
} from './icons.mjs';
import { COURSES } from './courses.mjs';
import { countStudentMessages, hasLearningContent } from './records.mjs';
function renderStudentRecords({
  LEVEL_LABELS,
  busy,
  error,
  exportStudentRecords,
  filteredRecords,
  formatRecordTime,
  importRecords,
  openLesson,
  recordSearch,
  setError,
  setRecordSearch,
  syncStatus,
}) {
  return jsxRuntime.jsxs(jsxRuntime.Fragment, {
    children: [
      jsxRuntime.jsxs(`div`, {
        className: `page-heading`,
        children: [
          jsxRuntime.jsxs(`div`, {
            children: [
              jsxRuntime.jsx(`p`, {
                className: `eyebrow`,
                children: `每一次修改，都值得留下`,
              }),
              jsxRuntime.jsxs(`h1`, {
                children: [
                  `看见你的思考轨迹`,
                  jsxRuntime.jsx(`span`, {
                    children: `。`,
                  }),
                ],
              }),
              jsxRuntime.jsx(`p`, {
                children: `回看初步想法、学伴提示和修改理由，也可以导出研究记录。`,
              }),
            ],
          }),
          jsxRuntime.jsxs(`div`, {
            className: `export-actions`,
            children: [
              jsxRuntime.jsxs(`button`, {
                className: `button`,
                onClick: () => exportStudentRecords(`csv`),
                children: [
                  jsxRuntime.jsx(ArrowDownToLineIcon, {
                    size: 16,
                  }),
                  `导出 CSV`,
                ],
              }),
              jsxRuntime.jsxs(`button`, {
                className: `button primary`,
                onClick: () => exportStudentRecords(`json`),
                children: [
                  jsxRuntime.jsx(DownloadIcon, {
                    size: 16,
                  }),
                  `完整 JSON`,
                ],
              }),
            ],
          }),
        ],
      }),
      jsxRuntime.jsxs(`div`, {
        className: `record-stats`,
        children: [
          jsxRuntime.jsxs(`div`, {
            children: [
              jsxRuntime.jsx(ClipboardListIcon, {}),
              jsxRuntime.jsxs(`span`, {
                children: [
                  `学习记录`,
                  jsxRuntime.jsx(`strong`, {
                    children: filteredRecords.length,
                  }),
                ],
              }),
            ],
          }),
          jsxRuntime.jsxs(`div`, {
            children: [
              jsxRuntime.jsx(FileCheckCornerIcon, {}),
              jsxRuntime.jsxs(`span`, {
                children: [
                  `已提交任务`,
                  jsxRuntime.jsx(`strong`, {
                    children: filteredRecords.filter(
                      (e) => e.status === `submitted`,
                    ).length,
                  }),
                ],
              }),
            ],
          }),
          jsxRuntime.jsxs(`div`, {
            children: [
              jsxRuntime.jsx(MessageCircleIcon, {}),
              jsxRuntime.jsxs(`span`, {
                children: [
                  `自主表达`,
                  jsxRuntime.jsx(`strong`, {
                    children: filteredRecords.reduce(
                      (e, t) => e + countStudentMessages(t),
                      0,
                    ),
                  }),
                ],
              }),
            ],
          }),
          jsxRuntime.jsxs(`div`, {
            children: [
              jsxRuntime.jsx(CloudIcon, {}),
              jsxRuntime.jsxs(`span`, {
                children: [
                  `保存状态`,
                  jsxRuntime.jsx(`strong`, {
                    className: `sync-text`,
                    children: syncStatus,
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      error &&
        jsxRuntime.jsxs(`div`, {
          className: `inline-error`,
          children: [
            jsxRuntime.jsx(CloudOffIcon, {
              size: 16,
            }),
            error,
            jsxRuntime.jsx(`button`, {
              onClick: () => setError(``),
              'aria-label': `关闭提示`,
              children: jsxRuntime.jsx(XIcon, {
                size: 15,
              }),
            }),
          ],
        }),
      filteredRecords.some((e) =>
        e.messages.some((e) => e.role === `user` && !e.source),
      ) &&
        jsxRuntime.jsxs(`p`, {
          className: `legacy-message-note`,
          children: [
            `另有 `,
            filteredRecords.reduce(
              (e, t) =>
                e +
                t.messages.filter((e) => e.role === `user` && !e.source).length,
              0,
            ),
            ` 条旧版未分类发言，未混入“自主表达”统计。`,
          ],
        }),
      jsxRuntime.jsxs(`section`, {
        className: `records-card`,
        children: [
          jsxRuntime.jsxs(`div`, {
            className: `records-toolbar`,
            children: [
              jsxRuntime.jsx(`span`, {
                className: `personal-record-label`,
                children: `我的学习记录`,
              }),
              jsxRuntime.jsxs(`label`, {
                className: `search-field`,
                children: [
                  jsxRuntime.jsx(SearchIcon, {
                    size: 16,
                  }),
                  jsxRuntime.jsx(`input`, {
                    'aria-label': `搜索学习记录`,
                    value: recordSearch,
                    onChange: (e) => setRecordSearch(e.target.value),
                    placeholder: `搜索编号或课程`,
                  }),
                ],
              }),
            ],
          }),
          jsxRuntime.jsx(`div`, {
            className: `table-scroll`,
            children: jsxRuntime.jsxs(`table`, {
              children: [
                jsxRuntime.jsx(`thead`, {
                  children: jsxRuntime.jsxs(`tr`, {
                    children: [
                      jsxRuntime.jsx(`th`, {
                        children: `学习者`,
                      }),
                      jsxRuntime.jsx(`th`, {
                        children: `课程任务`,
                      }),
                      jsxRuntime.jsx(`th`, {
                        children: `状态`,
                      }),
                      jsxRuntime.jsx(`th`, {
                        children: `自主表达`,
                      }),
                      jsxRuntime.jsx(`th`, {
                        children: `提示等级`,
                      }),
                      jsxRuntime.jsx(`th`, {
                        children: `最近更新`,
                      }),
                      jsxRuntime.jsx(`th`, {}),
                    ],
                  }),
                }),
                jsxRuntime.jsx(`tbody`, {
                  children: filteredRecords
                    .sort((e, t) => t.updatedAt.localeCompare(e.updatedAt))
                    .map((e) =>
                      jsxRuntime.jsxs(
                        `tr`,
                        {
                          children: [
                            jsxRuntime.jsxs(`td`, {
                              children: [
                                jsxRuntime.jsx(`span`, {
                                  className: `table-avatar`,
                                  children: e.studentCode.slice(0, 1),
                                }),
                                e.studentCode,
                              ],
                            }),
                            jsxRuntime.jsxs(`td`, {
                              children: [
                                jsxRuntime.jsxs(`small`, {
                                  children: [`第 `, e.lessonId, ` 课`],
                                }),
                                jsxRuntime.jsx(`strong`, {
                                  children: COURSES[e.lessonId - 1]?.title,
                                }),
                              ],
                            }),
                            jsxRuntime.jsx(`td`, {
                              children: jsxRuntime.jsx(`span`, {
                                className:
                                  e.status === `submitted`
                                    ? `complete-pill`
                                    : `draft-pill`,
                                children:
                                  e.status === `submitted`
                                    ? `已提交`
                                    : hasLearningContent(e)
                                      ? `未提交`
                                      : `尚未填写`,
                              }),
                            }),
                            jsxRuntime.jsxs(`td`, {
                              children: [countStudentMessages(e), ` 次`],
                            }),
                            jsxRuntime.jsx(`td`, {
                              children: LEVEL_LABELS[e.level],
                            }),
                            jsxRuntime.jsx(`td`, {
                              className: `date-cell`,
                              children: formatRecordTime(e.updatedAt),
                            }),
                            jsxRuntime.jsx(`td`, {
                              children: jsxRuntime.jsxs(`button`, {
                                className: `text-button`,
                                onClick: () => openLesson(e.lessonId, true),
                                children: [
                                  `查看`,
                                  jsxRuntime.jsx(ChevronRightIcon, {
                                    size: 14,
                                  }),
                                ],
                              }),
                            }),
                          ],
                        },
                        e.id,
                      ),
                    ),
                }),
              ],
            }),
          }),
          !filteredRecords.length &&
            jsxRuntime.jsxs(`div`, {
              className: `empty`,
              children: [
                jsxRuntime.jsx(BookOpenIcon, {
                  size: 36,
                }),
                jsxRuntime.jsx(`h3`, {
                  children: `思考的轨迹，从第一课开始`,
                }),
                jsxRuntime.jsx(`p`, {
                  children: `完成一次尝试，你的对话和任务单就会出现在这里。`,
                }),
                jsxRuntime.jsxs(`button`, {
                  className: `button primary`,
                  onClick: () => openLesson(1),
                  children: [
                    `开始学习`,
                    jsxRuntime.jsx(ArrowRightIcon, {
                      size: 16,
                    }),
                  ],
                }),
              ],
            }),
          jsxRuntime.jsxs(`div`, {
            className: `records-bottom`,
            children: [
              jsxRuntime.jsxs(`span`, {
                children: [
                  jsxRuntime.jsx(ShieldCheckIcon, {
                    size: 14,
                  }),
                  `记录不包含真实姓名和联系方式`,
                ],
              }),
              jsxRuntime.jsxs(`label`, {
                className: `text-button import-label`,
                children: [
                  jsxRuntime.jsx(PlusIcon, {
                    size: 15,
                  }),
                  `导入任务副本`,
                  jsxRuntime.jsx(`input`, {
                    type: `file`,
                    accept: `.json,application/json`,
                    disabled: busy,
                    onChange: async (e) => {
                      let t = e.currentTarget,
                        n = t.files?.[0];
                      n && (await importRecords(n));
                      t.value = ``;
                    },
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      jsxRuntime.jsxs(`div`, {
        className: `export-note`,
        children: [
          jsxRuntime.jsx(FileTextIcon, {
            size: 19,
          }),
          jsxRuntime.jsxs(`p`, {
            children: [
              jsxRuntime.jsx(`strong`, {
                children: `CSV 便于统计，JSON 保留完整过程。`,
              }),
              jsxRuntime.jsx(`br`, {}),
              `记录包含稳定学习者标识、独立初答、学生表达、按钮操作、版本历史、提示等级和教学版本。此处不对高阶思维能力自动评分。`,
            ],
          }),
        ],
      }),
    ],
  });
}
export { renderStudentRecords };
