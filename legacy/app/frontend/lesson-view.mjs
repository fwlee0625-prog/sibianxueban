import { getLessonStatus, getTaskSheetStatus } from './task-sheet-status.mjs';
import { jsxRuntime } from './vendor/react.mjs';
import {
  BookOpenIcon,
  ChevronRightIcon,
  ClipboardListIcon,
  CheckIcon,
  ShieldCheckIcon,
  ArrowRightIcon,
  SproutIcon,
  UserRoundIcon,
  CloudOffIcon,
  FlagIcon,
  XIcon,
  CheckCheckIcon,
  LightbulbIcon,
  LoaderCircleIcon,
  RotateCcwClockIcon,
  CloudIcon,
  ArrowLeftIcon,
  PencilLineIcon,
} from './icons.mjs';
import { InitialAttemptCard, PriorCourseCard } from './student-components.mjs';
import { isMeaningfulAttempt } from './records.mjs';
function renderTaskPrompt({ lesson }) {
  return jsxRuntime.jsxs(`aside`, {
    className: `task-panel`,
    children: [
      jsxRuntime.jsx(`span`, {
        className: `panel-kicker`,
        children: `本课要做什么`,
      }),
      jsxRuntime.jsx(`h2`, {
        children: lesson.task,
      }),
      jsxRuntime.jsxs(
        `details`,
        {
          className: `task-details`,
          children: [
            jsxRuntime.jsx(`summary`, {
              children: `查看成果要求与知识提示`,
            }),
            jsxRuntime.jsx(`p`, {
              children: lesson.overview,
            }),
            jsxRuntime.jsxs(`h3`, {
              children: [
                jsxRuntime.jsx(FlagIcon, {
                  size: 16,
                }),
                `你要留下的成果`,
              ],
            }),
            jsxRuntime.jsx(`ul`, {
              className: `deliverables`,
              children: lesson.deliverables.map((e, t) =>
                jsxRuntime.jsxs(
                  `li`,
                  {
                    children: [
                      jsxRuntime.jsx(`span`, {
                        children: t + 1,
                      }),
                      e,
                    ],
                  },
                  e,
                ),
              ),
            }),
            jsxRuntime.jsxs(`h3`, {
              children: [
                jsxRuntime.jsx(BookOpenIcon, {
                  size: 16,
                }),
                `知识小卡`,
              ],
            }),
            jsxRuntime.jsx(`div`, {
              className: `concepts`,
              children: lesson.concepts.map((e, t) =>
                jsxRuntime.jsx(
                  `p`,
                  {
                    children: e,
                  },
                  t,
                ),
              ),
            }),
          ],
        },
        lesson.id,
      ),
    ],
  });
}
function renderChat({
  LEVEL_LABELS,
  busy,
  chatEnd,
  chatPending,
  composer,
  composerSaveFailed,
  confirmInitialAttempt,
  currentRecord,
  error,
  fadeReason,
  fadeReasonOpen,
  initialAttemptKind,
  reopenTask,
  requestLessHelp,
  requestMoreHelp,
  retryChat,
  sendMessage,
  serviceStatus,
  setError,
  setFadeReason,
  setFadeReasonOpen,
  setInitialAttemptKind,
  updateComposer,
  updateRecord,
}) {
  return jsxRuntime.jsxs(`section`, {
    className: `chat-panel`,
    children: [
      jsxRuntime.jsxs(`div`, {
        className: `chat-header`,
        children: [
          jsxRuntime.jsx(`span`, {
            className: `chat-logo`,
            children: jsxRuntime.jsx(SproutIcon, {
              size: 20,
            }),
          }),
          jsxRuntime.jsxs(`div`, {
            children: [
              jsxRuntime.jsx(`strong`, {
                children: `思辨学伴`,
              }),
              jsxRuntime.jsxs(`small`, {
                children: [
                  jsxRuntime.jsx(`i`, {}),
                  serviceStatus?.configured
                    ? `准备好陪你想一想`
                    : `课程任务已就绪`,
                ],
              }),
            ],
          }),
          jsxRuntime.jsx(`span`, {
            className: `level-pill`,
            children: LEVEL_LABELS[currentRecord?.level || 0],
          }),
        ],
      }),
      jsxRuntime.jsxs(`div`, {
        className: `chat-messages`,
        'aria-live': `polite`,
        children: [
          currentRecord &&
            jsxRuntime.jsx(InitialAttemptCard, {
              record: currentRecord,
              kind: initialAttemptKind,
              onKind: setInitialAttemptKind,
              onText: (e) =>
                updateRecord(currentRecord.id, (t) => ({
                  ...t,
                  fields: {
                    ...t.fields,
                    initial: e,
                  },
                })),
              onConfirm: () => void confirmInitialAttempt(),
              busy: busy,
            }),
          currentRecord?.messages.map((e) =>
            jsxRuntime.jsxs(
              `div`,
              {
                className: `message ${e.role} ${e.source === `control` ? `control` : ``}`,
                children: [
                  jsxRuntime.jsx(`span`, {
                    className: `message-avatar`,
                    children:
                      e.role === `assistant`
                        ? jsxRuntime.jsx(SproutIcon, {
                            size: 16,
                          })
                        : jsxRuntime.jsx(UserRoundIcon, {
                            size: 16,
                          }),
                  }),
                  jsxRuntime.jsxs(`div`, {
                    className: `message-content`,
                    children: [
                      jsxRuntime.jsxs(`div`, {
                        className: `message-meta`,
                        children: [
                          e.source === `control`
                            ? `学习操作`
                            : e.role === `assistant`
                              ? e.source === `ai` || e.source === `starter`
                                ? `思辨学伴`
                                : `导入/旧版未核验回复`
                              : e.source === `student`
                                ? `我的想法`
                                : `旧版未分类发言`,
                          jsxRuntime.jsx(`small`, {
                            children:
                              e.source === `starter`
                                ? `任务开场`
                                : e.role === `assistant` && e.source === `ai`
                                  ? LEVEL_LABELS[e.level ?? 0]
                                  : ``,
                          }),
                        ],
                      }),
                      jsxRuntime.jsx(`div`, {
                        className: `bubble`,
                        children: e.content,
                      }),
                    ],
                  }),
                ],
              },
              e.id,
            ),
          ),
          chatPending &&
            jsxRuntime.jsxs(`div`, {
              className: `message assistant`,
              children: [
                jsxRuntime.jsx(`span`, {
                  className: `message-avatar`,
                  children: jsxRuntime.jsx(SproutIcon, {
                    size: 16,
                  }),
                }),
                jsxRuntime.jsxs(`div`, {
                  className: `thinking-bubble`,
                  children: [
                    jsxRuntime.jsx(`i`, {}),
                    jsxRuntime.jsx(`i`, {}),
                    jsxRuntime.jsx(`i`, {}),
                    jsxRuntime.jsx(`span`, {
                      children: `正在想一个适合你的问题`,
                    }),
                  ],
                }),
              ],
            }),
          jsxRuntime.jsx(`div`, {
            ref: chatEnd,
          }),
        ],
      }),
      error &&
        jsxRuntime.jsxs(`div`, {
          className: `inline-error`,
          role: `alert`,
          children: [
            jsxRuntime.jsx(CloudOffIcon, {
              size: 15,
            }),
            jsxRuntime.jsx(`span`, {
              children: error,
            }),
            currentRecord?.messages.at(-1)?.role === `user` &&
              jsxRuntime.jsx(`button`, {
                onClick: retryChat,
                disabled: chatPending,
                children: `继续获得回应`,
              }),
            jsxRuntime.jsx(`button`, {
              'aria-label': `关闭提示`,
              onClick: () => setError(``),
              children: jsxRuntime.jsx(XIcon, {
                size: 14,
              }),
            }),
          ],
        }),
      jsxRuntime.jsx(`div`, {
        className: `chat-controls`,
        children:
          currentRecord?.status === `submitted`
            ? jsxRuntime.jsxs(`div`, {
                className: `submitted-notice`,
                children: [
                  jsxRuntime.jsx(CheckCheckIcon, {
                    size: 17,
                  }),
                  jsxRuntime.jsx(`span`, {
                    children: `本课已提交，初答和版本仍会保留。`,
                  }),
                  jsxRuntime.jsx(`button`, {
                    className: `text-button`,
                    onClick: reopenTask,
                    children: `重新修改`,
                  }),
                ],
              })
            : jsxRuntime.jsxs(jsxRuntime.Fragment, {
                children: [
                  jsxRuntime.jsxs(`div`, {
                    className: `chat-chips`,
                    children: [
                      jsxRuntime.jsxs(`button`, {
                        disabled: busy || !currentRecord?.initialAttempt,
                        onClick: requestMoreHelp,
                        children: [
                          jsxRuntime.jsx(LightbulbIcon, {
                            size: 14,
                          }),
                          `我需要提示`,
                        ],
                      }),
                      jsxRuntime.jsxs(`button`, {
                        disabled: busy || !currentRecord?.level,
                        onClick: requestLessHelp,
                        children: [
                          jsxRuntime.jsx(SproutIcon, {
                            size: 14,
                          }),
                          `减少提示，自己试试`,
                        ],
                      }),
                    ],
                  }),
                  fadeReasonOpen &&
                    jsxRuntime.jsxs(`div`, {
                      className: `fade-reason`,
                      children: [
                        jsxRuntime.jsx(`label`, {
                          htmlFor: `fade-reason`,
                          children: `说说你现在能独立做什么，以及你的判断依据。`,
                        }),
                        jsxRuntime.jsx(`textarea`, {
                          id: `fade-reason`,
                          value: fadeReason,
                          onChange: (e) => setFadeReason(e.target.value),
                          maxLength: 1e3,
                          placeholder: `例如：我已经能按发布者和证据比较两份资料，接下来准备自己核查……`,
                        }),
                        jsxRuntime.jsxs(`div`, {
                          children: [
                            jsxRuntime.jsx(`button`, {
                              className: `text-button`,
                              onClick: () => setFadeReasonOpen(false),
                              children: `暂不调整`,
                            }),
                            jsxRuntime.jsx(`button`, {
                              className: `button small`,
                              disabled:
                                busy || !isMeaningfulAttempt(fadeReason),
                              onClick: () =>
                                sendMessage(
                                  `我准备减少提示，自己试试：` +
                                    fadeReason.trim(),
                                  `fade`,
                                  fadeReason.trim(),
                                ),
                              children: `确认减少提示`,
                            }),
                          ],
                        }),
                      ],
                    }),
                  jsxRuntime.jsxs(`div`, {
                    className: `composer`,
                    children: [
                      jsxRuntime.jsx(`textarea`, {
                        'aria-label': `输入你的想法`,
                        value: composer,
                        maxLength: 4e3,
                        disabled: busy || !currentRecord?.initialAttempt,
                        onChange: (e) => updateComposer(e.target.value),
                        placeholder: currentRecord?.initialAttempt
                          ? `补充你的新尝试、理由或具体问题……`
                          : `请先在上方写下并保存独立初答或具体困难。`,
                        onKeyDown: (e) => {
                          e.key === `Enter` &&
                            !e.shiftKey &&
                            !e.nativeEvent.isComposing &&
                            (e.preventDefault(), sendMessage());
                        },
                      }),
                      jsxRuntime.jsx(`button`, {
                        'aria-label': `发送想法`,
                        disabled:
                          busy ||
                          !composer.trim() ||
                          !serviceStatus?.configured ||
                          !currentRecord?.initialAttempt,
                        onClick: () => void sendMessage(),
                        children: chatPending
                          ? jsxRuntime.jsx(LoaderCircleIcon, {
                              className: `spin`,
                              size: 19,
                            })
                          : jsxRuntime.jsx(ArrowRightIcon, {
                              size: 21,
                            }),
                      }),
                    ],
                  }),
                  jsxRuntime.jsxs(`div`, {
                    className: `composer-caption`,
                    children: [
                      jsxRuntime.jsx(`span`, {
                        children:
                          serviceStatus && !serviceStatus.configured
                            ? `学伴对话尚未连接，请老师在本机设置中配置 API。任务单可继续填写。`
                            : `Enter 发送 · Shift + Enter 换行`,
                      }),
                      jsxRuntime.jsx(`span`, {
                        children: composer.trim()
                          ? composerSaveFailed.current
                            ? `未发送文字尚未保存，请先发送或复制`
                            : `未发送文字暂存于此浏览器`
                          : `提示之后，先试一次再申请下一层`,
                      }),
                    ],
                  }),
                ],
              }),
      }),
    ],
  });
}
function renderTaskSheet({
  busy,
  changeStage,
  currentRecord,
  draftStatus,
  lesson,
  recordStatus,
  reopenTask,
  saveRevision,
  setHistoryOpen,
  setTaskSheetOpen,
  submitTask,
  syncStatus,
  updateRecord,
}) {
  return jsxRuntime.jsxs(`aside`, {
    className: `notebook-panel`,
    children: [
      jsxRuntime.jsxs(`div`, {
        className: `card-header`,
        children: [
          jsxRuntime.jsxs(`div`, {
            children: [
              jsxRuntime.jsx(`span`, {
                className: `panel-kicker`,
                children: `保留你的思考轨迹`,
              }),
              jsxRuntime.jsx(`h2`, {
                children: `我的学习任务单`,
              }),
              jsxRuntime.jsx(`p`, {
                className: `submission-status`,
                children: getTaskSheetStatus(recordStatus, draftStatus),
              }),
            ],
          }),
          jsxRuntime.jsx(`button`, {
            className: `icon-button`,
            'aria-label': `关闭任务单`,
            onClick: () => setTaskSheetOpen(false),
            children: jsxRuntime.jsx(XIcon, {
              size: 18,
            }),
          }),
        ],
      }),
      jsxRuntime.jsxs(`div`, {
        className: `notebook-scroll`,
        children: [
          lesson.fields.map((e, t) =>
            jsxRuntime.jsxs(
              `label`,
              {
                className: `field`,
                children: [
                  jsxRuntime.jsxs(`span`, {
                    children: [
                      jsxRuntime.jsx(`b`, {
                        children: String(t + 1).padStart(2, `0`),
                      }),
                      e.label,
                      e.key === `initial` &&
                        currentRecord?.initialAttempt &&
                        jsxRuntime.jsx(`small`, {
                          className: `field-lock`,
                          children: `原文已保留`,
                        }),
                    ],
                  }),
                  jsxRuntime.jsx(`textarea`, {
                    id: `task-field-` + e.key,
                    maxLength: 5e3,
                    value:
                      e.key === `initial` && currentRecord?.initialAttempt
                        ? currentRecord.initialAttempt.text
                        : currentRecord?.fields[e.key] || ``,
                    placeholder: e.placeholder,
                    disabled:
                      busy ||
                      currentRecord?.status === `submitted` ||
                      (e.key === `initial` && !!currentRecord?.initialAttempt),
                    onFocus: () =>
                      changeStage(
                        t === 0
                          ? `explore`
                          : t === lesson.fields.length - 1
                            ? `reflect`
                            : `revise`,
                      ),
                    onChange: (t) =>
                      currentRecord &&
                      updateRecord(currentRecord.id, (n) => ({
                        ...n,
                        fields: {
                          ...n.fields,
                          [e.key]: t.target.value,
                        },
                      })),
                  }),
                ],
              },
              e.key,
            ),
          ),
          jsxRuntime.jsx(`p`, {
            className: `submission-note`,
            children: `自动保存会保留草稿，点击“提交任务”才表示本课完成。`,
          }),
          jsxRuntime.jsxs(`p`, {
            className: `notebook-note`,
            children: [
              jsxRuntime.jsx(ShieldCheckIcon, {
                size: 14,
              }),
              `初答原文会保留；修改请写在完善方案中。请用资料标题、发布机构和链接说明依据，海报可填写文件名或作品链接。`,
            ],
          }),
          jsxRuntime.jsxs(`button`, {
            className: `history-link`,
            onClick: () => setHistoryOpen(true),
            children: [
              jsxRuntime.jsx(RotateCcwClockIcon, {
                size: 16,
              }),
              `查看修改历史`,
              jsxRuntime.jsxs(`span`, {
                children: [currentRecord?.revisions?.length || 0, ` 版`],
              }),
              jsxRuntime.jsx(ChevronRightIcon, {
                size: 15,
              }),
            ],
          }),
        ],
      }),
      jsxRuntime.jsxs(`div`, {
        className: `notebook-actions learning-notebook-actions`,
        children: [
          jsxRuntime.jsxs(`span`, {
            className: syncStatus === `已同步` ? `saved` : ``,
            children: [
              syncStatus === `已同步`
                ? jsxRuntime.jsx(CloudIcon, {
                    size: 14,
                  })
                : jsxRuntime.jsx(CloudOffIcon, {
                    size: 14,
                  }),
              ` `,
              syncStatus,
            ],
          }),
          jsxRuntime.jsxs(`div`, {
            children: [
              jsxRuntime.jsx(`button`, {
                className: `button small`,
                disabled: busy || currentRecord?.status === `submitted`,
                onClick: () => void saveRevision(),
                children: `保存修改版本`,
              }),
              currentRecord?.status === `submitted`
                ? jsxRuntime.jsx(`button`, {
                    className: `button primary small`,
                    disabled: busy,
                    onClick: reopenTask,
                    children: `重新修改`,
                  })
                : jsxRuntime.jsxs(`button`, {
                    className: `button primary small`,
                    disabled: busy,
                    onClick: () => void submitTask(),
                    children: [
                      jsxRuntime.jsx(CheckIcon, {
                        size: 14,
                      }),
                      `提交任务`,
                    ],
                  }),
            ],
          }),
        ],
      }),
    ],
  });
}
function renderLesson({
  LESSON_COLORS,
  LESSON_ICONS,
  LEVEL_LABELS,
  busy,
  changeStage,
  chatEnd,
  chatPending,
  composer,
  composerSaveFailed,
  confirmInitialAttempt,
  confirmPreviousCourses,
  currentRecord,
  draftStatus,
  error,
  fadeReason,
  fadeReasonOpen,
  initialAttemptKind,
  lesson,
  lessonId,
  openPage,
  previousCourses,
  recordStatus,
  reopenTask,
  requestLessHelp,
  requestMoreHelp,
  retryChat,
  saveRevision,
  sendMessage,
  serviceStatus,
  setError,
  setFadeReason,
  setFadeReasonOpen,
  setHistoryOpen,
  setInitialAttemptKind,
  setTaskSheetOpen,
  submitTask,
  syncStatus,
  taskSheetOpen,
  updateComposer,
  updateRecord,
}) {
  return jsxRuntime.jsxs(jsxRuntime.Fragment, {
    children: [
      jsxRuntime.jsxs(`div`, {
        className: `lesson-heading`,
        children: [
          jsxRuntime.jsxs(`button`, {
            className: `text-button`,
            disabled: busy,
            onClick: () => openPage(`home`),
            children: [
              jsxRuntime.jsx(ArrowLeftIcon, {
                size: 16,
              }),
              `学习首页`,
            ],
          }),
          jsxRuntime.jsxs(`span`, {
            children: [`第 `, lessonId, ` 课 / 共 5 课`],
          }),
          jsxRuntime.jsxs(`button`, {
            className: `button small ${taskSheetOpen ? `primary` : ``}`,
            onClick: () => setTaskSheetOpen(!taskSheetOpen),
            children: [
              jsxRuntime.jsx(PencilLineIcon, {
                size: 16,
              }),
              `学习任务单`,
              currentRecord?.status === `submitted` &&
                jsxRuntime.jsx(CheckIcon, {
                  size: 14,
                }),
            ],
          }),
        ],
      }),
      jsxRuntime.jsxs(`div`, {
        className: `lesson-title`,
        children: [
          jsxRuntime.jsx(`div`, {
            className: `course-icon ${LESSON_COLORS[lessonId - 1]}`,
            children: (() => {
              let e = LESSON_ICONS[lessonId - 1];
              return jsxRuntime.jsx(e, {
                size: 24,
              });
            })(),
          }),
          jsxRuntime.jsxs(`div`, {
            children: [
              jsxRuntime.jsxs(`span`, {
                className: `eyebrow`,
                children: [lesson.dimension, ` · 40分钟`],
              }),
              jsxRuntime.jsx(`h1`, {
                children: lesson.title,
              }),
            ],
          }),
        ],
      }),
      jsxRuntime.jsx(`ol`, {
        className: `lesson-stepper`,
        'aria-label': `本课学习步骤`,
        children: [`写下独立初答`, `交流并完善想法`, `提交任务单`].map(
          (e, t) => {
            let n =
              recordStatus === `submitted` ||
              (taskSheetOpen && currentRecord?.initialAttempt)
                ? 3
                : currentRecord?.initialAttempt
                  ? 2
                  : 1;
            return jsxRuntime.jsxs(
              `li`,
              {
                className:
                  recordStatus === `submitted` || t + 1 < n
                    ? `done`
                    : t + 1 === n
                      ? `active`
                      : ``,
                'aria-current':
                  t + 1 === n && recordStatus !== `submitted` ? `step` : void 0,
                children: [
                  jsxRuntime.jsx(`span`, {
                    children: t + 1,
                  }),
                  e,
                ],
              },
              e,
            );
          },
        ),
      }),
      jsxRuntime.jsxs(`div`, {
        className: `lesson-submit-bar`,
        children: [
          jsxRuntime.jsxs(`div`, {
            children: [
              jsxRuntime.jsx(`strong`, {
                className: `submission-status`,
                role: `status`,
                children: getLessonStatus(recordStatus, draftStatus),
              }),
              jsxRuntime.jsx(`p`, {
                className: `lesson-next-step`,
                children:
                  recordStatus === `submitted`
                    ? `初答和修改历史都已保留。`
                    : currentRecord?.initialAttempt
                      ? taskSheetOpen
                        ? `现在做第 3 步：补全任务单，点击底部“提交任务”。`
                        : `现在做第 2 步：与学伴交流；结束前完善并提交任务单。`
                      : `现在做第 1 步：在下方写出自己的想法或具体困难。`,
              }),
            ],
          }),
          currentRecord?.initialAttempt &&
            jsxRuntime.jsxs(`button`, {
              className: `button ${recordStatus !== `submitted` && !taskSheetOpen ? `primary` : ``}`,
              disabled: busy,
              onClick: () => {
                changeStage(`reflect`);
                setTaskSheetOpen(true);
              },
              children: [
                jsxRuntime.jsx(ClipboardListIcon, {
                  size: 18,
                }),
                recordStatus === `submitted`
                  ? `查看已交任务单`
                  : taskSheetOpen
                    ? `继续填写任务单`
                    : `完善任务单并提交`,
              ],
            }),
        ],
      }),
      currentRecord &&
        jsxRuntime.jsx(PriorCourseCard, {
          record: currentRecord,
          previous: previousCourses,
          onConfirm: () => void confirmPreviousCourses(),
          busy: busy,
        }),
      jsxRuntime.jsxs(`div`, {
        className: `workspace ${taskSheetOpen ? `notebook-open` : ``}`,
        children: [
          renderTaskPrompt({
            lesson,
          }),
          renderChat({
            LEVEL_LABELS,
            busy,
            chatEnd,
            chatPending,
            composer,
            composerSaveFailed,
            confirmInitialAttempt,
            currentRecord,
            error,
            fadeReason,
            fadeReasonOpen,
            initialAttemptKind,
            reopenTask,
            requestLessHelp,
            requestMoreHelp,
            retryChat,
            sendMessage,
            serviceStatus,
            setError,
            setFadeReason,
            setFadeReasonOpen,
            setInitialAttemptKind,
            updateComposer,
            updateRecord,
          }),
          taskSheetOpen &&
            renderTaskSheet({
              busy,
              changeStage,
              currentRecord,
              draftStatus,
              lesson,
              recordStatus,
              reopenTask,
              saveRevision,
              setHistoryOpen,
              setTaskSheetOpen,
              submitTask,
              syncStatus,
              updateRecord,
            }),
        ],
      }),
    ],
  });
}
export { renderLesson };
