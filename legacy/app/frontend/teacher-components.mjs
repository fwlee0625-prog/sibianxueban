import { jsxRuntime, React } from './vendor/react.mjs';
import {
  ShieldCheckIcon,
  FileClockIcon,
  Clock3Icon,
  Link2Icon,
  LayersIcon,
} from './icons.mjs';
import { COURSES } from './courses.mjs';
import {
  REVISION_LABELS,
  TEACHER_EVENT_LABELS,
  describeIntervention,
} from './teacher-exports.mjs';
const formatShortTime = (e) => {
  let t = new Date(e);
  return Number.isFinite(t.getTime())
    ? t.toLocaleString(`zh-CN`, {
        month: `numeric`,
        day: `numeric`,
        hour: `2-digit`,
        minute: `2-digit`,
        second: `2-digit`,
      })
    : `未记录`;
};
function TeacherInitialAttempt({ record: e }) {
  let t = e.initialAttempt;
  return jsxRuntime.jsxs(`section`, {
    className: `teacher-initial-card ${t?.provenance === `legacy` ? `legacy` : ``}`,
    children: [
      jsxRuntime.jsxs(`h3`, {
        children: [
          jsxRuntime.jsx(ShieldCheckIcon, {
            size: 17,
          }),
          t?.provenance === `before_ai` ? `AI 帮助前的初答快照` : `初答快照`,
        ],
      }),
      t
        ? jsxRuntime.jsxs(jsxRuntime.Fragment, {
            children: [
              jsxRuntime.jsxs(`span`, {
                className: `teacher-process-meta`,
                children: [
                  formatShortTime(t.time),
                  ` · `,
                  t.kind === `difficulty` ? `具体困难描述` : `初步回答`,
                ],
              }),
              jsxRuntime.jsx(`p`, {
                children: t.text,
              }),
              t.provenance === `legacy` &&
                jsxRuntime.jsx(`small`, {
                  children: `这是历史补记，不能作为 AI 帮助前的独立初答。`,
                }),
            ],
          })
        : jsxRuntime.jsx(`p`, {
            className: `teacher-empty-text`,
            children: `这条记录尚未保存可核验的初答快照。`,
          }),
    ],
  });
}
function TeacherRevisionComparison({ record: e }) {
  let t = e.revisions || [],
    [n, r] = React.useState(Math.max(0, t.length - 2)),
    [i, a] = React.useState(Math.max(0, t.length - 1)),
    o = t[n],
    s = t[i],
    c = COURSES[e.lessonId - 1]?.fields || [],
    l = (e.events || []).slice().sort((e, t) => e.time.localeCompare(t.time));
  return jsxRuntime.jsxs(`div`, {
    className: `teacher-process-layout`,
    children: [
      jsxRuntime.jsxs(`section`, {
        className: `teacher-version-section`,
        children: [
          jsxRuntime.jsxs(`div`, {
            className: `teacher-process-title`,
            children: [
              jsxRuntime.jsxs(`h3`, {
                children: [
                  jsxRuntime.jsx(FileClockIcon, {
                    size: 17,
                  }),
                  `任务单版本对照`,
                ],
              }),
              jsxRuntime.jsxs(`span`, {
                children: [t.length, ` 个保存版本`],
              }),
            ],
          }),
          t.length
            ? jsxRuntime.jsxs(jsxRuntime.Fragment, {
                children: [
                  jsxRuntime.jsxs(`div`, {
                    className: `teacher-version-selectors`,
                    children: [
                      jsxRuntime.jsxs(`label`, {
                        children: [
                          `对照版本`,
                          jsxRuntime.jsx(`select`, {
                            'aria-label': `选择对照版本`,
                            value: n,
                            onChange: (e) => r(Number(e.target.value)),
                            children: t.map((e, t) =>
                              jsxRuntime.jsxs(
                                `option`,
                                {
                                  value: t,
                                  children: [
                                    `版本 `,
                                    t + 1,
                                    ` · `,
                                    REVISION_LABELS[e.reason] || e.reason,
                                    ` · `,
                                    formatShortTime(e.time),
                                  ],
                                },
                                e.id,
                              ),
                            ),
                          }),
                        ],
                      }),
                      jsxRuntime.jsxs(`label`, {
                        children: [
                          `查看版本`,
                          jsxRuntime.jsx(`select`, {
                            'aria-label': `选择查看版本`,
                            value: i,
                            onChange: (e) => a(Number(e.target.value)),
                            children: t.map((e, t) =>
                              jsxRuntime.jsxs(
                                `option`,
                                {
                                  value: t,
                                  children: [
                                    `版本 `,
                                    t + 1,
                                    ` · `,
                                    REVISION_LABELS[e.reason] || e.reason,
                                    ` · `,
                                    formatShortTime(e.time),
                                  ],
                                },
                                e.id,
                              ),
                            ),
                          }),
                        ],
                      }),
                    ],
                  }),
                  o &&
                    s &&
                    jsxRuntime.jsxs(`div`, {
                      className: `teacher-version-comparison`,
                      children: [
                        jsxRuntime.jsxs(`div`, {
                          className: `teacher-version-column-head`,
                          children: [
                            jsxRuntime.jsxs(`span`, {
                              children: [
                                `版本 `,
                                n + 1,
                                ` · `,
                                o.status === `submitted` ? `已提交` : `草稿`,
                              ],
                            }),
                            jsxRuntime.jsxs(`span`, {
                              children: [
                                `版本 `,
                                i + 1,
                                ` · `,
                                s.status === `submitted` ? `已提交` : `草稿`,
                              ],
                            }),
                          ],
                        }),
                        c.map((e) => {
                          let t = o.fields[e.key] || ``,
                            n = s.fields[e.key] || ``;
                          return jsxRuntime.jsxs(
                            `section`,
                            {
                              className: `teacher-version-field ${t === n ? `` : `changed`}`,
                              children: [
                                jsxRuntime.jsxs(`h4`, {
                                  children: [
                                    e.label,
                                    t !== n &&
                                      jsxRuntime.jsx(`small`, {
                                        children: `内容有修改`,
                                      }),
                                  ],
                                }),
                                jsxRuntime.jsxs(`div`, {
                                  children: [
                                    jsxRuntime.jsx(`p`, {
                                      children: t || `未填写`,
                                    }),
                                    jsxRuntime.jsx(`p`, {
                                      children: n || `未填写`,
                                    }),
                                  ],
                                }),
                              ],
                            },
                            e.key,
                          );
                        }),
                        jsxRuntime.jsxs(`section`, {
                          className: `teacher-version-field ${JSON.stringify(o.context) === JSON.stringify(s.context) ? `` : `changed`}`,
                          children: [
                            jsxRuntime.jsx(`h4`, {
                              children: `当时带入的前课成果`,
                            }),
                            jsxRuntime.jsx(`div`, {
                              children: [o, s].map((e, t) =>
                                jsxRuntime.jsx(
                                  `p`,
                                  {
                                    children:
                                      e.context === void 0
                                        ? `本版本未记录前课成果快照`
                                        : e.context.length
                                          ? e.context.map(
                                              (e) =>
                                                `第 ${e.lessonId} 课：${e.summary}\n确认：${formatShortTime(e.confirmedAt)}${e.sourceUpdatedAt ? `\n来源版本：${formatShortTime(e.sourceUpdatedAt)}` : ``}`,
                                            ).join(`

`)
                                          : `本版本未带入前课成果`,
                                  },
                                  t,
                                ),
                              ),
                            }),
                          ],
                        }),
                      ],
                    }),
                  jsxRuntime.jsx(`p`, {
                    className: `teacher-process-note`,
                    children: `这里展示保存时的任务单快照。初答原文在“任务与对话”中单独保留，后续修改不会覆盖它。`,
                  }),
                ],
              })
            : jsxRuntime.jsx(`p`, {
                className: `teacher-empty-text`,
                children: `尚无任务单版本。旧记录的过去修改过程不会自动补造。`,
              }),
        ],
      }),
      jsxRuntime.jsxs(`section`, {
        className: `teacher-events-section`,
        children: [
          jsxRuntime.jsxs(`div`, {
            className: `teacher-process-title`,
            children: [
              jsxRuntime.jsxs(`h3`, {
                children: [
                  jsxRuntime.jsx(Clock3Icon, {
                    size: 17,
                  }),
                  `操作过程`,
                ],
              }),
              jsxRuntime.jsxs(`span`, {
                children: [l.length, ` 条事件`],
              }),
            ],
          }),
          l.length
            ? jsxRuntime.jsx(`ol`, {
                className: `teacher-event-list`,
                children: l.map((e) =>
                  jsxRuntime.jsxs(
                    `li`,
                    {
                      children: [
                        jsxRuntime.jsx(`time`, {
                          children: formatShortTime(e.time),
                        }),
                        jsxRuntime.jsxs(`div`, {
                          children: [
                            jsxRuntime.jsx(`strong`, {
                              children: TEACHER_EVENT_LABELS[e.type] || e.type,
                            }),
                            describeIntervention(e) &&
                              jsxRuntime.jsx(`p`, {
                                children: describeIntervention(e),
                              }),
                          ],
                        }),
                      ],
                    },
                    e.id,
                  ),
                ),
              })
            : jsxRuntime.jsx(`p`, {
                className: `teacher-empty-text`,
                children: `尚无独立操作事件。旧版对话中的按钮文字不会被自动改写成事件。`,
              }),
          jsxRuntime.jsx(`p`, {
            className: `teacher-process-note`,
            children: `事件时间用于还原操作顺序，不直接等同于有效学习时长或能力分数。`,
          }),
        ],
      }),
    ],
  });
}
function TeacherContext({ record: e }) {
  let t = e.context || [],
    n = e.metadata,
    r = Array.from(
      new Set(
        e.messages
          .filter(
            (e) =>
              e.source === `ai` &&
              (e.model || e.appVersion || e.promptVersion || e.policyVersion),
          )
          .map((e) =>
            JSON.stringify({
              model: e.model || `未记录`,
              appVersion: e.appVersion || `未记录`,
              promptVersion: e.promptVersion || `未记录`,
              policyVersion: e.policyVersion || `未记录`,
            }),
          ),
      ),
    ).map((e) => JSON.parse(e));
  return jsxRuntime.jsxs(`div`, {
    className: `teacher-context-layout`,
    children: [
      jsxRuntime.jsxs(`section`, {
        children: [
          jsxRuntime.jsxs(`h3`, {
            children: [
              jsxRuntime.jsx(Link2Icon, {
                size: 17,
              }),
              `前课成果`,
            ],
          }),
          jsxRuntime.jsx(`p`, {
            className: `teacher-process-note`,
            children: `以下是学生确认带入本课的成果摘要。`,
          }),
          t.length
            ? t.map((e) =>
                jsxRuntime.jsxs(
                  `article`,
                  {
                    className: `teacher-context-card`,
                    children: [
                      jsxRuntime.jsxs(`h4`, {
                        children: [
                          `第 `,
                          e.lessonId,
                          ` 课 · `,
                          COURSES[e.lessonId - 1]?.title || `前课成果`,
                        ],
                      }),
                      jsxRuntime.jsxs(`span`, {
                        className: `teacher-process-meta`,
                        children: [
                          `确认时间：`,
                          formatShortTime(e.confirmedAt),
                          e.sourceUpdatedAt &&
                            jsxRuntime.jsxs(jsxRuntime.Fragment, {
                              children: [
                                ` · 来源版本：`,
                                formatShortTime(e.sourceUpdatedAt),
                              ],
                            }),
                        ],
                      }),
                      jsxRuntime.jsx(`p`, {
                        children: e.summary,
                      }),
                    ],
                  },
                  `${e.lessonId}:${e.recordId}`,
                ),
              )
            : jsxRuntime.jsx(`p`, {
                className: `teacher-empty-text`,
                children: `本课尚未确认带入前课成果。`,
              }),
        ],
      }),
      jsxRuntime.jsxs(`section`, {
        children: [
          jsxRuntime.jsxs(`h3`, {
            children: [
              jsxRuntime.jsx(LayersIcon, {
                size: 17,
              }),
              `干预版本`,
            ],
          }),
          jsxRuntime.jsxs(`dl`, {
            className: `teacher-intervention-grid`,
            children: [
              jsxRuntime.jsxs(`div`, {
                children: [
                  jsxRuntime.jsx(`dt`, {
                    children: `软件版本`,
                  }),
                  jsxRuntime.jsx(`dd`, {
                    children: n?.appVersion || `旧版未记录`,
                  }),
                ],
              }),
              jsxRuntime.jsxs(`div`, {
                children: [
                  jsxRuntime.jsx(`dt`, {
                    children: `引导规则版本`,
                  }),
                  jsxRuntime.jsx(`dd`, {
                    children: n?.promptVersion || `旧版未记录`,
                  }),
                ],
              }),
              jsxRuntime.jsxs(`div`, {
                children: [
                  jsxRuntime.jsx(`dt`, {
                    children: `支架规则版本`,
                  }),
                  jsxRuntime.jsx(`dd`, {
                    children: n?.policyVersion || `旧版未记录`,
                  }),
                ],
              }),
              jsxRuntime.jsxs(`div`, {
                children: [
                  jsxRuntime.jsx(`dt`, {
                    children: `模型`,
                  }),
                  jsxRuntime.jsx(`dd`, {
                    children: n?.model || `尚未记录实际调用`,
                  }),
                ],
              }),
              jsxRuntime.jsxs(`div`, {
                children: [
                  jsxRuntime.jsx(`dt`, {
                    children: `数据格式版本`,
                  }),
                  jsxRuntime.jsx(`dd`, {
                    children: e.version,
                  }),
                ],
              }),
              jsxRuntime.jsxs(`div`, {
                children: [
                  jsxRuntime.jsx(`dt`, {
                    children: `稳定学习者 ID`,
                  }),
                  jsxRuntime.jsx(`dd`, {
                    children: e.learnerId || `旧版待关联`,
                  }),
                ],
              }),
            ],
          }),
          !!r.length &&
            jsxRuntime.jsxs(`div`, {
              className: `teacher-model-history`,
              children: [
                jsxRuntime.jsx(`h4`, {
                  children: `AI 回复中记录的版本组合`,
                }),
                r.map((e, t) =>
                  jsxRuntime.jsxs(
                    `p`,
                    {
                      children: [
                        e.model,
                        ` · 软件 `,
                        e.appVersion,
                        ` · 引导 `,
                        e.promptVersion,
                        ` · 支架 `,
                        e.policyVersion,
                      ],
                    },
                    t,
                  ),
                ),
              ],
            }),
        ],
      }),
    ],
  });
}
export {
  formatShortTime,
  TeacherInitialAttempt,
  TeacherRevisionComparison,
  TeacherContext,
};
