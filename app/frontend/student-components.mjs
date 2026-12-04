import { jsxRuntime } from './vendor/react.mjs';
import {
  LockKeyholeIcon,
  ChevronDownIcon,
  CheckIcon,
  ClipboardListIcon,
  BookOpenIcon,
  XIcon,
  RotateCcwClockIcon,
  MessageCircleIcon,
  ShieldCheckIcon,
} from './icons.mjs';
import { COURSES } from './courses.mjs';
import { readOutcome } from './records.mjs';
const formatEventTime = (e) => new Date(e).toLocaleString(`zh-CN`);
const EVENT_LABELS = {
  initial_confirmed: `确认初答`,
  hint_requested: `请求提示`,
  support_requested: `申请减少提示`,
  scaffold_changed: `调整支持`,
  scaffold_increase: `增加一层提示`,
  scaffold_fade: `减少提示`,
  support_reduced: `减少提示`,
  stage_changed: `切换学习阶段`,
  submitted: `提交任务`,
  reopened: `重新修改`,
  context_confirmed: `确认前课成果`,
  version_saved: `保存修改版本`,
  message_sent: `表达想法`,
};
function describeEvent(e, t) {
  if (t.type !== `message_sent`) return t.detail || `已记录本次学习操作`;
  let n = e.messages
    .find((e) => e.id === t.detail)
    ?.content.replace(/\s+/g, ` `)
    .trim();
  return n ? (n.length > 80 ? n.slice(0, 80) + `…` : n) : `已保存一次想法`;
}
function InitialAttemptCard({
  record: e,
  kind: t,
  onKind: n,
  onText: r,
  onConfirm: i,
  busy: a,
}) {
  let o = e.initialAttempt;
  if (o)
    return jsxRuntime.jsxs(`details`, {
      className: `initial-saved`,
      children: [
        jsxRuntime.jsxs(`summary`, {
          children: [
            jsxRuntime.jsx(LockKeyholeIcon, {
              size: 15,
            }),
            o.provenance === `before_ai` ? `已保留独立初答` : `已保留历史补记`,
            jsxRuntime.jsx(`span`, {
              children: formatEventTime(o.time),
            }),
            jsxRuntime.jsx(ChevronDownIcon, {
              size: 14,
            }),
          ],
        }),
        jsxRuntime.jsx(`p`, {
          children: o.text,
        }),
        jsxRuntime.jsx(`small`, {
          children:
            o.provenance === `before_ai`
              ? `这份原文会保留。后续修改请写入任务单中的完善方案。`
              : `旧记录已有学伴回复，本次补记不计作获得帮助前的独立表现。`,
        }),
      ],
    });
  let s = e.messages.some(
    (e) => e.role === `assistant` && e.source !== `starter`,
  );
  return jsxRuntime.jsxs(`section`, {
    className: `initial-card`,
    children: [
      jsxRuntime.jsxs(`div`, {
        className: `initial-card-title`,
        children: [
          jsxRuntime.jsx(`span`, {
            children: jsxRuntime.jsx(InitialAttemptIcon, {}),
          }),
          jsxRuntime.jsxs(`div`, {
            children: [
              jsxRuntime.jsx(`strong`, {
                children: s ? `补记这次的初步想法` : `先留下自己的第一步`,
              }),
              jsxRuntime.jsx(`p`, {
                children: s
                  ? `这份旧记录还没有初答快照，补记后可继续学习。`
                  : `先独立尝试，再与学伴交流。还没有思路也可以具体说明卡在哪里。`,
              }),
            ],
          }),
        ],
      }),
      jsxRuntime.jsxs(`div`, {
        className: `initial-kind`,
        children: [
          jsxRuntime.jsxs(`label`, {
            children: [
              jsxRuntime.jsx(`input`, {
                type: `radio`,
                name: `initial-kind`,
                checked: t === `answer`,
                onChange: () => n(`answer`),
                disabled: a,
              }),
              `我的初步想法`,
            ],
          }),
          jsxRuntime.jsxs(`label`, {
            children: [
              jsxRuntime.jsx(`input`, {
                type: `radio`,
                name: `initial-kind`,
                checked: t === `difficulty`,
                onChange: () => n(`difficulty`),
                disabled: a,
              }),
              `我具体遇到的困难`,
            ],
          }),
        ],
      }),
      jsxRuntime.jsx(`textarea`, {
        'aria-label': `独立初答或具体困难`,
        value: e.fields.initial || ``,
        onChange: (e) => r(e.target.value),
        maxLength: 5e3,
        disabled: a || e.status === `submitted`,
        placeholder:
          t === `answer`
            ? [2, 4].includes(e.lessonId)
              ? COURSES[e.lessonId - 1].fields[0].placeholder
              : `我准备怎样做？为什么这样想？先写下自己的尝试。`
            : `我已经尝试了什么？具体卡在哪一步？请不要只写“不会”。`,
      }),
      jsxRuntime.jsxs(`div`, {
        className: `initial-card-bottom`,
        children: [
          jsxRuntime.jsx(`small`, {
            children: `至少写清一项尝试或具体困难，保存后保留原文。`,
          }),
          jsxRuntime.jsxs(`button`, {
            className: `button primary small`,
            onClick: i,
            disabled: a || !e.fields.initial?.trim(),
            children: [
              jsxRuntime.jsx(CheckIcon, {
                size: 14,
              }),
              `保存初答，开始交流`,
            ],
          }),
        ],
      }),
    ],
  });
}
function InitialAttemptIcon() {
  return jsxRuntime.jsx(ClipboardListIcon, {
    size: 20,
  });
}
function PriorCourseCard({ record: e, previous: t, onConfirm: n, busy: r }) {
  if (e.lessonId === 1) return null;
  let i = e.context || [];
  return jsxRuntime.jsxs(`details`, {
    className: `previous-lessons`,
    children: [
      jsxRuntime.jsxs(`summary`, {
        children: [
          jsxRuntime.jsx(BookOpenIcon, {
            size: 16,
          }),
          jsxRuntime.jsx(`strong`, {
            children: `接着前面的成果继续想`,
          }),
          jsxRuntime.jsx(`span`, {
            children: i.length ? `已确认 ${i.length} 份成果` : `尚未带入`,
          }),
          jsxRuntime.jsx(ChevronDownIcon, {
            size: 15,
          }),
        ],
      }),
      jsxRuntime.jsxs(`div`, {
        className: `previous-body`,
        children: [
          jsxRuntime.jsx(`p`, {
            children: `这些内容只来自你前面课时已保存的任务单。核对后确认供本课学伴参考；需要改动时，请回前课修改并重新确认。`,
          }),
          t.length
            ? t.map((e) =>
                jsxRuntime.jsxs(
                  `label`,
                  {
                    className: `previous-field`,
                    children: [
                      jsxRuntime.jsxs(`span`, {
                        children: [
                          `第 `,
                          e.lessonId,
                          ` 课 · `,
                          COURSES[e.lessonId - 1]?.shortTitle,
                          jsxRuntime.jsx(`small`, {
                            children:
                              e.status === `submitted`
                                ? `已提交`
                                : `已保存草稿`,
                          }),
                        ],
                      }),
                      jsxRuntime.jsx(`textarea`, {
                        'aria-label': `第${e.lessonId}课成果摘要`,
                        value: readOutcome(e),
                        readOnly: true,
                      }),
                    ],
                  },
                  e.id,
                ),
              )
            : jsxRuntime.jsx(`div`, {
                className: `previous-empty`,
                children: `还没有可带入的前课成果。可以先回到前面的课时保存任务单，再继续本课。`,
              }),
          jsxRuntime.jsxs(`div`, {
            className: `previous-actions`,
            children: [
              jsxRuntime.jsx(`small`, {
                children: `点击后保留本次确认的成果摘要；本课任务仍由你自己完成。`,
              }),
              jsxRuntime.jsxs(`button`, {
                className: `button small`,
                onClick: n,
                disabled: r || !t.length || e.status === `submitted`,
                children: [
                  jsxRuntime.jsx(CheckIcon, {
                    size: 14,
                  }),
                  `确认带入这些成果`,
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}
function RevisionHistory({ record: e, onClose: t }) {
  return jsxRuntime.jsx(`div`, {
    className: `modal-backdrop`,
    onClick: t,
    children: jsxRuntime.jsxs(`section`, {
      className: `learning-history-modal`,
      role: `dialog`,
      'aria-modal': `true`,
      'aria-label': `修改历史与操作记录`,
      onClick: (e) => e.stopPropagation(),
      children: [
        jsxRuntime.jsxs(`header`, {
          children: [
            jsxRuntime.jsxs(`div`, {
              children: [
                jsxRuntime.jsxs(`p`, {
                  className: `eyebrow`,
                  children: [e.studentCode, ` · 第 `, e.lessonId, ` 课`],
                }),
                jsxRuntime.jsx(`h2`, {
                  children: `看见每一步思考`,
                }),
              ],
            }),
            jsxRuntime.jsx(`button`, {
              className: `icon-button`,
              onClick: t,
              'aria-label': `关闭修改历史`,
              children: jsxRuntime.jsx(XIcon, {
                size: 20,
              }),
            }),
          ],
        }),
        jsxRuntime.jsxs(`div`, {
          className: `learning-history-scroll`,
          children: [
            e.initialAttempt &&
              jsxRuntime.jsxs(`section`, {
                className: `history-original`,
                children: [
                  jsxRuntime.jsxs(`h3`, {
                    children: [
                      jsxRuntime.jsx(LockKeyholeIcon, {
                        size: 16,
                      }),
                      e.initialAttempt.provenance === `before_ai`
                        ? `获得帮助前的独立初答`
                        : `历史补记`,
                    ],
                  }),
                  jsxRuntime.jsx(`small`, {
                    children: formatEventTime(e.initialAttempt.time),
                  }),
                  jsxRuntime.jsx(`p`, {
                    children: e.initialAttempt.text,
                  }),
                ],
              }),
            jsxRuntime.jsxs(`h3`, {
              className: `history-section-title`,
              children: [
                jsxRuntime.jsx(RotateCcwClockIcon, {
                  size: 17,
                }),
                `任务单版本 `,
                jsxRuntime.jsxs(`span`, {
                  children: [e.revisions?.length || 0, ` 版`],
                }),
              ],
            }),
            e.revisions?.length
              ? [...e.revisions].reverse().map((t, n) =>
                  jsxRuntime.jsxs(
                    `details`,
                    {
                      className: `history-revision`,
                      open: n === 0,
                      children: [
                        jsxRuntime.jsxs(`summary`, {
                          children: [
                            jsxRuntime.jsxs(`strong`, {
                              children: [
                                `第 `,
                                (e.revisions?.length || 0) - n,
                                ` 版`,
                              ],
                            }),
                            jsxRuntime.jsx(`span`, {
                              children: {
                                created: `开始记录`,
                                edited: `保存修改`,
                                submitted: `提交任务`,
                                reopened: `重新修改`,
                              }[t.reason],
                            }),
                            jsxRuntime.jsx(`time`, {
                              children: formatEventTime(t.time),
                            }),
                            jsxRuntime.jsx(ChevronDownIcon, {
                              size: 14,
                            }),
                          ],
                        }),
                        jsxRuntime.jsx(`div`, {
                          children: COURSES[e.lessonId - 1]?.fields.map((e) =>
                            jsxRuntime.jsxs(
                              `section`,
                              {
                                children: [
                                  jsxRuntime.jsx(`h4`, {
                                    children: e.label,
                                  }),
                                  jsxRuntime.jsx(`p`, {
                                    children: t.fields[e.key] || `尚未填写`,
                                  }),
                                ],
                              },
                              e.key,
                            ),
                          ),
                        }),
                      ],
                    },
                    t.id,
                  ),
                )
              : jsxRuntime.jsx(`p`, {
                  className: `history-empty`,
                  children: `保存任务单后，版本会出现在这里。`,
                }),
            jsxRuntime.jsxs(`h3`, {
              className: `history-section-title`,
              children: [
                jsxRuntime.jsx(MessageCircleIcon, {
                  size: 17,
                }),
                `学习操作 `,
                jsxRuntime.jsxs(`span`, {
                  children: [e.events?.length || 0, ` 条`],
                }),
              ],
            }),
            jsxRuntime.jsx(`ol`, {
              className: `history-events`,
              children: e.events?.map((t) =>
                jsxRuntime.jsxs(
                  `li`,
                  {
                    children: [
                      jsxRuntime.jsx(`span`, {}),
                      jsxRuntime.jsxs(`div`, {
                        children: [
                          jsxRuntime.jsx(`strong`, {
                            children: EVENT_LABELS[t.type] || t.type,
                          }),
                          jsxRuntime.jsxs(`p`, {
                            children: [
                              describeEvent(e, t),
                              t.fromLevel !== void 0 &&
                                t.toLevel !== void 0 &&
                                `（${t.fromLevel} → ${t.toLevel}级）`,
                            ],
                          }),
                          jsxRuntime.jsx(`small`, {
                            children: formatEventTime(t.time),
                          }),
                        ],
                      }),
                    ],
                  },
                  t.id,
                ),
              ),
            }),
            !e.events?.length &&
              jsxRuntime.jsx(`p`, {
                className: `history-empty`,
                children: `还没有新增操作记录。旧版未留存的操作不会补造成历史。`,
              }),
            jsxRuntime.jsxs(`div`, {
              className: `history-note`,
              children: [
                jsxRuntime.jsx(ShieldCheckIcon, {
                  size: 16,
                }),
                `历史保留已保存的版本。操作次数和提示等级不作为能力分数。`,
              ],
            }),
          ],
        }),
      ],
    }),
  });
}
export { PriorCourseCard, InitialAttemptCard, RevisionHistory };
