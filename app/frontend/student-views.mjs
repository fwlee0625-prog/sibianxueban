import { jsxRuntime } from './vendor/react.mjs';
import {
  BookOpenIcon,
  HouseIcon,
  ChevronRightIcon,
  ClipboardListIcon,
  CheckIcon,
  ShieldCheckIcon,
  ArrowRightIcon,
  SproutIcon,
  CircleQuestionMarkIcon,
  UserRoundIcon,
  Settings2Icon,
  CloudOffIcon,
  FlagIcon,
  XIcon,
  LoaderCircleIcon,
  CloudIcon,
} from './icons.mjs';
import { COURSES } from './courses.mjs';
function renderSidebar({
  busy,
  lessonId,
  openLesson,
  openPage,
  page,
  profileConfirmed,
  ready,
  serviceStatus,
  setCodeInput,
  setDialog,
  sidebarOpen,
  studentCode,
  studentRecords,
}) {
  return jsxRuntime.jsxs(`aside`, {
    className: `sidebar ${sidebarOpen ? `is-open` : ``}`,
    children: [
      jsxRuntime.jsxs(`a`, {
        className: `brand`,
        href: `#`,
        onClick: (e) => {
          e.preventDefault();
          openPage(`home`);
        },
        children: [
          jsxRuntime.jsxs(`span`, {
            className: `brand-mark`,
            children: [
              jsxRuntime.jsx(BookOpenIcon, {
                size: 23,
              }),
              jsxRuntime.jsx(`i`, {}),
            ],
          }),
          jsxRuntime.jsxs(`span`, {
            children: [
              `思辨学伴`,
              jsxRuntime.jsx(`small`, {
                children: `让思考发生`,
              }),
            ],
          }),
        ],
      }),
      jsxRuntime.jsx(`div`, {
        className: `nav-label`,
        children: `我的学习空间`,
      }),
      jsxRuntime.jsxs(`button`, {
        className: `nav-item ${page === `home` ? `selected` : ``}`,
        onClick: () => openPage(`home`),
        children: [
          jsxRuntime.jsx(HouseIcon, {
            size: 19,
          }),
          `学习首页`,
          jsxRuntime.jsx(ChevronRightIcon, {
            size: 15,
          }),
        ],
      }),
      jsxRuntime.jsxs(`button`, {
        disabled: !ready || busy,
        className: `nav-item ${page === `records` ? `selected` : ``}`,
        onClick: () => openPage(`records`),
        children: [
          jsxRuntime.jsx(ClipboardListIcon, {
            size: 19,
          }),
          `学习记录`,
          jsxRuntime.jsx(`span`, {
            className: `count`,
            children: studentRecords.length,
          }),
        ],
      }),
      jsxRuntime.jsxs(`div`, {
        className: `nav-label unit-label`,
        children: [
          `单元课程 `,
          jsxRuntime.jsx(`span`, {
            children: `5 课时`,
          }),
        ],
      }),
      jsxRuntime.jsx(`div`, {
        className: `lesson-nav`,
        children: COURSES.map((t, r) => {
          let i = studentRecords.find((e) => e.lessonId === t.id);
          return jsxRuntime.jsxs(
            `button`,
            {
              disabled: busy || !ready,
              className: `lesson-nav-item ${page === `lesson` && lessonId === t.id ? `active` : ``}`,
              onClick: () => openLesson(t.id),
              children: [
                jsxRuntime.jsx(`span`, {
                  className: `lesson-number ${i?.status === `submitted` ? `done` : ``}`,
                  children:
                    i?.status === `submitted`
                      ? jsxRuntime.jsx(CheckIcon, {
                          size: 13,
                        })
                      : String(r + 1).padStart(2, `0`),
                }),
                jsxRuntime.jsx(`span`, {
                  children: t.shortTitle,
                }),
                page === `lesson` &&
                  lessonId === t.id &&
                  jsxRuntime.jsx(`i`, {}),
              ],
            },
            t.id,
          );
        }),
      }),
      jsxRuntime.jsxs(`div`, {
        className: `sidebar-bottom`,
        children: [
          serviceStatus?.teacherAvailable !== false &&
            jsxRuntime.jsxs(`button`, {
              className: `nav-item help ${page === `teacher` ? `selected` : ``}`,
              disabled: busy,
              onClick: () => openPage(`teacher`),
              children: [
                jsxRuntime.jsx(ShieldCheckIcon, {
                  size: 18,
                }),
                `教师管理`,
                jsxRuntime.jsx(ArrowRightIcon, {
                  size: 15,
                }),
              ],
            }),
          jsxRuntime.jsxs(`div`, {
            className: `growth-note`,
            children: [
              jsxRuntime.jsx(SproutIcon, {
                size: 22,
              }),
              jsxRuntime.jsxs(`p`, {
                children: [
                  `好想法，从一个`,
                  jsxRuntime.jsx(`br`, {}),
                  `好问题开始。`,
                ],
              }),
              jsxRuntime.jsx(`span`, {
                children: `每一次思考，都在生长`,
              }),
            ],
          }),
          jsxRuntime.jsxs(`button`, {
            className: `nav-item help`,
            onClick: () => setDialog(`help`),
            children: [
              jsxRuntime.jsx(CircleQuestionMarkIcon, {
                size: 18,
              }),
              `使用指南`,
              jsxRuntime.jsx(ArrowRightIcon, {
                size: 15,
              }),
            ],
          }),
          jsxRuntime.jsxs(`button`, {
            className: `profile`,
            disabled: busy || !ready,
            onClick: () => {
              setCodeInput(profileConfirmed ? studentCode : ``);
              setDialog(`profile`);
            },
            children: [
              jsxRuntime.jsx(`span`, {
                className: `avatar`,
                children: jsxRuntime.jsx(UserRoundIcon, {
                  size: 19,
                }),
              }),
              jsxRuntime.jsxs(`span`, {
                children: [
                  profileConfirmed ? `学习者 ` + studentCode : `请先设置编号`,
                  jsxRuntime.jsx(`small`, {
                    children: `匿名学习编号`,
                  }),
                ],
              }),
              jsxRuntime.jsx(Settings2Icon, {
                size: 16,
              }),
            ],
          }),
        ],
      }),
    ],
  });
}
function renderTopbar({ setDialog, setSidebarOpen }) {
  return jsxRuntime.jsxs(`header`, {
    className: `topbar`,
    children: [
      jsxRuntime.jsxs(`div`, {
        className: `breadcrumb`,
        children: [
          jsxRuntime.jsx(`button`, {
            className: `mobile-menu`,
            'aria-label': `打开导航`,
            onClick: () => setSidebarOpen(true),
            children: jsxRuntime.jsx(BookOpenIcon, {
              size: 20,
            }),
          }),
          jsxRuntime.jsx(`span`, {
            children: `七年级信息科技`,
          }),
          jsxRuntime.jsx(ChevronRightIcon, {
            size: 14,
          }),
          jsxRuntime.jsx(`strong`, {
            children: `互联网信息检索`,
          }),
        ],
      }),
      jsxRuntime.jsxs(`div`, {
        className: `top-actions`,
        children: [
          jsxRuntime.jsx(`span`, {
            className: `version`,
            children: `教学试用版 V1.2.2`,
          }),
          jsxRuntime.jsx(`button`, {
            className: `icon-button`,
            'aria-label': `使用指南`,
            onClick: () => setDialog(`help`),
            children: jsxRuntime.jsx(CircleQuestionMarkIcon, {
              size: 19,
            }),
          }),
          jsxRuntime.jsx(`span`, {
            className: `mini-avatar`,
            children: `学`,
          }),
        ],
      }),
    ],
  });
}
function renderHome({
  LESSON_COLORS,
  LESSON_ICONS,
  busy,
  error,
  nextLesson,
  openLesson,
  ready,
  studentRecords,
  submittedCount,
}) {
  return jsxRuntime.jsxs(jsxRuntime.Fragment, {
    children: [
      !ready &&
        error &&
        jsxRuntime.jsxs(`div`, {
          className: `inline-error`,
          role: `alert`,
          children: [
            jsxRuntime.jsx(CloudOffIcon, {
              size: 16,
            }),
            jsxRuntime.jsxs(`span`, {
              children: [
                `暂时无法连接学习服务：`,
                error,
                `。请重试后再开始学习。`,
              ],
            }),
            jsxRuntime.jsx(`button`, {
              onClick: () => window.location.reload(),
              children: `重新连接`,
            }),
          ],
        }),
      jsxRuntime.jsxs(`div`, {
        className: `page-heading`,
        children: [
          jsxRuntime.jsxs(`div`, {
            children: [
              jsxRuntime.jsx(`p`, {
                className: `eyebrow`,
                children: `我的学习空间`,
              }),
              jsxRuntime.jsxs(`h1`, {
                children: [
                  `今天从哪一课开始`,
                  jsxRuntime.jsx(`span`, {
                    children: `？`,
                  }),
                ],
              }),
              jsxRuntime.jsx(`p`, {
                children: `按老师安排选择课程。每课先写初答，最后提交任务单。`,
              }),
            ],
          }),
          jsxRuntime.jsxs(`span`, {
            className: `subject-pill`,
            children: [jsxRuntime.jsx(`span`, {}), ` 信息科技 · 七年级`],
          }),
        ],
      }),
      jsxRuntime.jsxs(`div`, {
        className: `home-columns`,
        children: [
          jsxRuntime.jsxs(`div`, {
            className: `home-primary`,
            children: [
              jsxRuntime.jsxs(`section`, {
                className: `home-start-card`,
                children: [
                  jsxRuntime.jsxs(`div`, {
                    children: [
                      jsxRuntime.jsx(`p`, {
                        className: `eyebrow`,
                        children: `单元任务 · 5 课时`,
                      }),
                      jsxRuntime.jsx(`h2`, {
                        children: `制作一张校园科普海报`,
                      }),
                      jsxRuntime.jsx(`p`, {
                        children: `查找资料、判断依据，再把自己的想法表达清楚。`,
                      }),
                      jsxRuntime.jsx(`strong`, {
                        children:
                          submittedCount === 5
                            ? `五课任务均已提交，可以回看学习成果。`
                            : `接下来：第 ${nextLesson.id} 课 · ${nextLesson.title}`,
                      }),
                    ],
                  }),
                  jsxRuntime.jsxs(`button`, {
                    className: `button primary`,
                    disabled: !ready || busy,
                    onClick: () => openLesson(nextLesson.id),
                    children: [
                      submittedCount === 5
                        ? `回看学习成果`
                        : studentRecords.length
                          ? `继续学习`
                          : `开启第一课`,
                      jsxRuntime.jsx(ArrowRightIcon, {
                        size: 18,
                      }),
                    ],
                  }),
                ],
              }),
              jsxRuntime.jsxs(`div`, {
                className: `section-heading`,
                children: [
                  jsxRuntime.jsxs(`div`, {
                    children: [
                      jsxRuntime.jsx(`h2`, {
                        children: `你的探索路径`,
                      }),
                      jsxRuntime.jsx(`span`, {
                        children: `五节课，把想法一步步变成作品`,
                      }),
                    ],
                  }),
                  jsxRuntime.jsx(`span`, {
                    className: `small-label`,
                    children: `循序渐进，自主思考`,
                  }),
                ],
              }),
              jsxRuntime.jsx(`div`, {
                className: `course-list`,
                children: COURSES.map((e, t) => {
                  let n = LESSON_ICONS[t],
                    r = studentRecords.find((t) => t.lessonId === e.id);
                  return jsxRuntime.jsxs(
                    `button`,
                    {
                      disabled: !ready,
                      className: `course-card ${r?.status === `submitted` ? `course-complete` : ``}`,
                      onClick: () => openLesson(e.id),
                      children: [
                        jsxRuntime.jsx(`div`, {
                          className: `course-icon ${LESSON_COLORS[t]}`,
                          children: jsxRuntime.jsx(n, {
                            size: 24,
                          }),
                        }),
                        jsxRuntime.jsxs(`div`, {
                          className: `course-body`,
                          children: [
                            jsxRuntime.jsxs(`div`, {
                              className: `course-kicker`,
                              children: [
                                `第 `,
                                e.id,
                                ` 课`,
                                jsxRuntime.jsx(`span`, {
                                  children: e.dimension,
                                }),
                              ],
                            }),
                            jsxRuntime.jsx(`h3`, {
                              children: e.title,
                            }),
                            jsxRuntime.jsx(`p`, {
                              children: e.subtitle,
                            }),
                          ],
                        }),
                        jsxRuntime.jsxs(`div`, {
                          className: `course-status`,
                          children: [
                            r?.status === `submitted`
                              ? jsxRuntime.jsxs(`span`, {
                                  className: `complete-pill`,
                                  children: [
                                    jsxRuntime.jsx(CheckIcon, {
                                      size: 13,
                                    }),
                                    `已完成`,
                                  ],
                                })
                              : r
                                ? jsxRuntime.jsx(`span`, {
                                    className: `active-pill`,
                                    children: `继续学习`,
                                  })
                                : jsxRuntime.jsx(`span`, {
                                    children: `40 分钟`,
                                  }),
                            jsxRuntime.jsx(ArrowRightIcon, {
                              size: 18,
                            }),
                          ],
                        }),
                      ],
                    },
                    e.id,
                  );
                }),
              }),
            ],
          }),
          jsxRuntime.jsxs(`aside`, {
            className: `home-secondary`,
            children: [
              jsxRuntime.jsxs(`section`, {
                className: `progress-card`,
                children: [
                  jsxRuntime.jsxs(`div`, {
                    className: `card-header`,
                    children: [
                      jsxRuntime.jsx(`h3`, {
                        children: `我的学习进度`,
                      }),
                      jsxRuntime.jsx(FlagIcon, {
                        size: 17,
                      }),
                    ],
                  }),
                  jsxRuntime.jsx(`div`, {
                    className: `progress-ring`,
                    style: {
                      '--percent': `${(submittedCount / 5) * 100}%`,
                    },
                    children: jsxRuntime.jsxs(`div`, {
                      children: [
                        jsxRuntime.jsxs(`strong`, {
                          children: [
                            submittedCount,
                            jsxRuntime.jsx(`span`, {
                              children: `/ 5`,
                            }),
                          ],
                        }),
                        jsxRuntime.jsx(`small`, {
                          children: `课时已完成`,
                        }),
                      ],
                    }),
                  }),
                  jsxRuntime.jsx(`p`, {
                    children:
                      submittedCount === 5
                        ? `五课探索完成，回看自己的成长。`
                        : `不急着找答案，先试着找方向。`,
                  }),
                  jsxRuntime.jsx(`div`, {
                    className: `progress-track`,
                    children: jsxRuntime.jsx(`i`, {
                      style: {
                        width: `${(submittedCount / 5) * 100}%`,
                      },
                    }),
                  }),
                  jsxRuntime.jsxs(`div`, {
                    className: `progress-caption`,
                    children: [
                      jsxRuntime.jsx(`span`, {
                        children: `本单元进度`,
                      }),
                      jsxRuntime.jsxs(`strong`, {
                        children: [submittedCount * 20, `%`],
                      }),
                    ],
                  }),
                ],
              }),
              jsxRuntime.jsxs(`details`, {
                className: `home-unit-note`,
                children: [
                  jsxRuntime.jsx(`summary`, {
                    children: `这个单元练习什么？`,
                  }),
                  jsxRuntime.jsx(`p`, {
                    children: `发现问题并尝试解决，比较方案并说明选择，检查资料依据，再完善自己的海报创意。`,
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      jsxRuntime.jsxs(`footer`, {
        className: `home-footer`,
        children: [
          jsxRuntime.jsxs(`span`, {
            children: [
              jsxRuntime.jsx(ShieldCheckIcon, {
                size: 14,
              }),
              `使用匿名编号，记录自己的思考`,
            ],
          }),
          jsxRuntime.jsx(`span`, {
            children: `独立思考 · 启发追问 · 修改反思`,
          }),
        ],
      }),
    ],
  });
}
function renderProfileDialog({
  busy,
  codeInput,
  confirmProfile,
  dialog,
  error,
  operationPending,
  recoveryInput,
  recoveryOpen,
  requestRecovery,
  setCodeInput,
  setDialog,
  setRecoveryInput,
  setRecoveryOpen,
}) {
  return jsxRuntime.jsx(`div`, {
    className: `modal-backdrop`,
    onClick: () => !busy && setDialog(null),
    children: jsxRuntime.jsxs(`section`, {
      className: `modal learning-profile-modal`,
      role: `dialog`,
      'aria-modal': `true`,
      'aria-label': dialog === `profile` ? `切换学习编号` : `使用指南`,
      onClick: (e) => e.stopPropagation(),
      children: [
        jsxRuntime.jsx(`button`, {
          className: `modal-close icon-button`,
          'aria-label': `关闭窗口`,
          disabled: busy,
          onClick: () => setDialog(null),
          children: jsxRuntime.jsx(XIcon, {
            size: 20,
          }),
        }),
        jsxRuntime.jsx(`span`, {
          className: `modal-icon`,
          children:
            dialog === `profile`
              ? jsxRuntime.jsx(UserRoundIcon, {
                  size: 27,
                })
              : jsxRuntime.jsx(SproutIcon, {
                  size: 27,
                }),
        }),
        dialog === `profile`
          ? jsxRuntime.jsxs(jsxRuntime.Fragment, {
              children: [
                jsxRuntime.jsx(`h2`, {
                  children: `用一个编号，留下思考`,
                }),
                jsxRuntime.jsx(`p`, {
                  children: `填写老师分配的座位号，例如 A01。五节课都用同一编号。`,
                }),
                jsxRuntime.jsxs(`label`, {
                  className: `field`,
                  children: [
                    jsxRuntime.jsx(`span`, {
                      children: `学习编号`,
                    }),
                    jsxRuntime.jsx(`input`, {
                      autoFocus: true,
                      maxLength: 20,
                      disabled: busy,
                      value: codeInput,
                      onChange: (e) => setCodeInput(e.target.value),
                      onKeyDown: (e) => {
                        e.key === `Enter` && confirmProfile();
                      },
                    }),
                  ],
                }),
                jsxRuntime.jsxs(`button`, {
                  className: `button primary full`,
                  disabled: busy,
                  onClick: confirmProfile,
                  children: [
                    `进入学习空间`,
                    jsxRuntime.jsx(ArrowRightIcon, {
                      size: 16,
                    }),
                  ],
                }),
                jsxRuntime.jsx(`small`, {
                  children: `编号不是密码；新设备不会仅凭编号读取别人的记录。`,
                }),
                jsxRuntime.jsxs(`button`, {
                  className: `recovery-toggle text-button`,
                  disabled: busy,
                  onClick: () => setRecoveryOpen(!recoveryOpen),
                  children: [
                    jsxRuntime.jsx(ShieldCheckIcon, {
                      size: 15,
                    }),
                    `使用恢复码`,
                    jsxRuntime.jsx(ChevronRightIcon, {
                      size: 14,
                    }),
                  ],
                }),
                recoveryOpen &&
                  jsxRuntime.jsxs(`div`, {
                    className: `recovery-box`,
                    children: [
                      jsxRuntime.jsx(`p`, {
                        children: `换电脑或浏览器时，请向教师领取一次性恢复码，恢复原编号下的五课记录。`,
                      }),
                      jsxRuntime.jsxs(`label`, {
                        className: `field`,
                        children: [
                          jsxRuntime.jsx(`span`, {
                            children: `教师提供的恢复码`,
                          }),
                          jsxRuntime.jsx(`input`, {
                            'aria-label': `一次性恢复码`,
                            value: recoveryInput,
                            onChange: (e) => setRecoveryInput(e.target.value),
                            maxLength: 100,
                            disabled: busy,
                            autoComplete: `off`,
                            placeholder: `粘贴恢复码`,
                          }),
                        ],
                      }),
                      jsxRuntime.jsxs(`button`, {
                        className: `button full`,
                        disabled: busy || !recoveryInput.trim(),
                        onClick: () => void requestRecovery(),
                        children: [
                          operationPending
                            ? jsxRuntime.jsx(LoaderCircleIcon, {
                                className: `spin`,
                                size: 16,
                              })
                            : jsxRuntime.jsx(ShieldCheckIcon, {
                                size: 16,
                              }),
                          `恢复我的记录`,
                        ],
                      }),
                      error &&
                        jsxRuntime.jsx(`p`, {
                          className: `recovery-error`,
                          role: `alert`,
                          children: error,
                        }),
                    ],
                  }),
              ],
            })
          : jsxRuntime.jsxs(jsxRuntime.Fragment, {
              children: [
                jsxRuntime.jsx(`h2`, {
                  children: `让学伴，陪你再想一步`,
                }),
                jsxRuntime.jsx(`p`, {
                  children: `学生无需注册，围绕同一张校园科普海报完成五课时探索。`,
                }),
                jsxRuntime.jsxs(`ol`, {
                  className: `guide-list`,
                  children: [
                    jsxRuntime.jsxs(`li`, {
                      children: [
                        jsxRuntime.jsx(`b`, {
                          children: `01`,
                        }),
                        jsxRuntime.jsxs(`div`, {
                          children: [
                            jsxRuntime.jsx(`strong`, {
                              children: `先保留独立初答`,
                            }),
                            jsxRuntime.jsx(`span`, {
                              children: `写出自己的尝试或具体困难，点击“保存初答，开始交流”。初答原文会保留。`,
                            }),
                          ],
                        }),
                      ],
                    }),
                    jsxRuntime.jsxs(`li`, {
                      children: [
                        jsxRuntime.jsx(`b`, {
                          children: `02`,
                        }),
                        jsxRuntime.jsxs(`div`, {
                          children: [
                            jsxRuntime.jsx(`strong`, {
                              children: `用过提示，再自己试一次`,
                            }),
                            jsxRuntime.jsx(`span`, {
                              children: `需要时逐层请求提示。获得提示后先表达新尝试，能够说明依据时减少支持。`,
                            }),
                          ],
                        }),
                      ],
                    }),
                    jsxRuntime.jsxs(`li`, {
                      children: [
                        jsxRuntime.jsx(`b`, {
                          children: `03`,
                        }),
                        jsxRuntime.jsxs(`div`, {
                          children: [
                            jsxRuntime.jsx(`strong`, {
                              children: `带着成果继续，留下修改证据`,
                            }),
                            jsxRuntime.jsx(`span`, {
                              children: `核对前课成果，完成方案、理由和反思。任务单自动保存为草稿，最后还要点击“提交任务”。`,
                            }),
                          ],
                        }),
                      ],
                    }),
                  ],
                }),
                jsxRuntime.jsx(`div`, {
                  className: `guide-note`,
                  children: `同一设备请沿用教师分配的匿名编号。更换设备时通过教师提供的恢复码找回记录。导出 JSON 可保留已保存的学习过程；“导入任务副本”不替代教师恢复。学伴不会代替你浏览网页或核实来源，也不会替你完成海报。对话及任务单会发送给 DeepSeek 生成反馈，请勿填写个人隐私信息。`,
                }),
                jsxRuntime.jsxs(`button`, {
                  className: `button primary full`,
                  onClick: () => setDialog(null),
                  children: [
                    `开始我的探索`,
                    jsxRuntime.jsx(ArrowRightIcon, {
                      size: 16,
                    }),
                  ],
                }),
              ],
            }),
      ],
    }),
  });
}
function renderLeaveDialog({
  busy,
  changeStage,
  composer,
  composerSaveFailed,
  draftStatus,
  leaveError,
  operationPending,
  pendingNavigation,
  saveAndNavigate,
  setLeaveDialogOpen,
  setTaskSheetOpen,
}) {
  return jsxRuntime.jsx(`div`, {
    className: `modal-backdrop`,
    onClick: () => {
      busy || (setLeaveDialogOpen(false), (pendingNavigation.current = null));
    },
    children: jsxRuntime.jsxs(`section`, {
      className: `modal leave-lesson-modal`,
      role: `dialog`,
      'aria-modal': `true`,
      'aria-label': `离开本课前检查任务单`,
      onClick: (e) => e.stopPropagation(),
      children: [
        jsxRuntime.jsx(`button`, {
          className: `modal-close icon-button`,
          'aria-label': `继续本课`,
          disabled: busy,
          onClick: () => {
            setLeaveDialogOpen(false);
            pendingNavigation.current = null;
          },
          children: jsxRuntime.jsx(XIcon, {
            size: 20,
          }),
        }),
        jsxRuntime.jsx(`span`, {
          className: `modal-icon`,
          children: jsxRuntime.jsx(ClipboardListIcon, {
            size: 27,
          }),
        }),
        jsxRuntime.jsx(`h2`, {
          children: `本课任务单还没有提交`,
        }),
        jsxRuntime.jsx(`p`, {
          children: `自动保存会保留草稿，点击“提交任务”才表示本课完成。你可以现在去提交，也可以保存后继续别的任务。`,
        }),
        jsxRuntime.jsx(`strong`, {
          className: `submission-status`,
          children: draftStatus,
        }),
        composer.trim() &&
          jsxRuntime.jsx(`p`, {
            className: `submission-note`,
            children: composerSaveFailed.current
              ? `输入框里未发送的文字尚未保存，请先发送或复制备份。`
              : `输入框里未发送的文字已暂存于这个浏览器，回到本课可继续写；它还不属于已发送的发言。`,
          }),
        leaveError &&
          jsxRuntime.jsx(`p`, {
            className: `leave-save-error`,
            role: `alert`,
            children: leaveError,
          }),
        jsxRuntime.jsxs(`div`, {
          className: `leave-actions`,
          children: [
            jsxRuntime.jsxs(`button`, {
              className: `button primary full`,
              disabled: busy,
              onClick: () => {
                pendingNavigation.current = null;
                setLeaveDialogOpen(false);
                setTaskSheetOpen(true);
                changeStage(`reflect`);
              },
              children: [
                `去任务单提交`,
                jsxRuntime.jsx(ArrowRightIcon, {
                  size: 18,
                }),
              ],
            }),
            jsxRuntime.jsxs(`button`, {
              className: `button full`,
              disabled: busy,
              onClick: () => {
                let e = pendingNavigation.current;
                e && saveAndNavigate(e);
              },
              children: [
                operationPending
                  ? jsxRuntime.jsx(LoaderCircleIcon, {
                      className: `spin`,
                      size: 18,
                    })
                  : jsxRuntime.jsx(CloudIcon, {
                      size: 18,
                    }),
                `保存后离开`,
              ],
            }),
            jsxRuntime.jsx(`button`, {
              className: `text-button`,
              disabled: busy,
              onClick: () => {
                setLeaveDialogOpen(false);
                pendingNavigation.current = null;
              },
              children: `继续本课`,
            }),
          ],
        }),
      ],
    }),
  });
}
export {
  renderSidebar,
  renderTopbar,
  renderHome,
  renderProfileDialog,
  renderLeaveDialog,
};
