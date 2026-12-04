import {
  fetchTeacherRecords,
  postTeacherLogin,
  postTeacherLogout,
  postTeacherRecovery,
} from './api.mjs';
import { COURSES, APP_VERSION } from './courses.mjs';
import { getRecordStatus } from './records.mjs';
import { React, jsxRuntime } from './vendor/react.mjs';
import {
  getLearnerKey,
  countMessageSources,
  createTeacherExport,
  createTeacherCsv,
  SCAFFOLD_LEVELS,
  messageSourceLabel,
} from './teacher-exports.mjs';
import {
  ArrowLeftIcon,
  LogOutIcon,
  ArrowDownToLineIcon,
  DownloadIcon,
  LoaderCircleIcon,
  UserRoundIcon,
  ClipboardListIcon,
  FileCheckCornerIcon,
  BookOpenIcon,
  CloudOffIcon,
  SearchIcon,
  RefreshCwIcon,
  ChevronRightIcon,
  ShieldCheckIcon,
  KeyRoundIcon,
  XIcon,
  CopyIcon,
  MessageCircleIcon,
} from './icons.mjs';
import {
  formatShortTime,
  TeacherInitialAttempt,
  TeacherRevisionComparison,
  TeacherContext,
} from './teacher-components.mjs';
const formatTeacherTime = (e) =>
  new Date(e).toLocaleString(`zh-CN`, {
    month: `numeric`,
    day: `numeric`,
    hour: `2-digit`,
    minute: `2-digit`,
  });
function downloadTeacherExport(e, t, n) {
  let r = URL.createObjectURL(
      new Blob([t], {
        type: n,
      }),
    ),
    i = document.createElement(`a`);
  i.href = r;
  i.download = e;
  i.click();
  setTimeout(() => URL.revokeObjectURL(r), 1e3);
}
const LESSON_TITLES = Object.fromEntries(COURSES.map((e) => [e.id, e.title]));
function teacherRecordStatus(e) {
  let t = getRecordStatus(e);
  return t === `submitted`
    ? `已提交`
    : t === `unsubmitted`
      ? `已保存未提交`
      : `尚未填写`;
}
const LESSON_FIELD_LABELS = Object.fromEntries(
  COURSES.map((e) => [
    e.id,
    Object.fromEntries(e.fields.map((e) => [e.key, e.label])),
  ]),
);
function TeacherPage({ onExit: onExit }) {
  let [loggedIn, setLoggedIn] = React.useState(false),
    [loading, setLoading] = React.useState(true),
    [authPending, setAuthPending] = React.useState(false),
    [error, setError] = React.useState(``),
    [username, setUsername] = React.useState(``),
    [password, setPassword] = React.useState(``),
    [records, setRecords] = React.useState([]),
    [activeRecord, setActiveRecord] = React.useState(null),
    [search, setSearch] = React.useState(``),
    [courseFilter, setCourseFilter] = React.useState(`all`),
    [statusFilter, setStatusFilter] = React.useState(`all`),
    [truncated, setTruncated] = React.useState(false),
    [notice, setNotice] = React.useState(``),
    [detailTab, setDetailTab] = React.useState(`overview`),
    [recovery, setRecovery] = React.useState(null),
    [recoveryPending, setRecoveryPending] = React.useState(false),
    [recoveryError, setRecoveryError] = React.useState(``),
    loadTeacherRecords = React.useCallback(async () => {
      setLoading(true);
      setError(``);
      try {
        let e = await fetchTeacherRecords(),
          t = await e.json();
        if (e.status === 401) {
          setLoggedIn(false);
          setRecords([]);
          setActiveRecord(null);
          setRecovery(null);
          return;
        }
        if (!e.ok) throw Error(t.error || `暂时无法加载教学记录，请重试。`);
        setLoggedIn(true);
        setRecords(t.records || []);
        setTruncated(!!t.truncated);
        setActiveRecord(
          (e) =>
            (e &&
              (t.records || []).find(
                (t) => t.id === e.id && getLearnerKey(t) === getLearnerKey(e),
              )) ||
            null,
        );
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    }, []);
  React.useEffect(() => {
    loadTeacherRecords();
  }, [loadTeacherRecords]);
  React.useEffect(() => {
    if (!notice) return;
    let e = setTimeout(() => setNotice(``), 3500);
    return () => clearTimeout(e);
  }, [notice]);
  React.useEffect(() => {
    if (!recovery || recovery.expired) return;
    let e = new Date(recovery.expiresAt).getTime() - Date.now();
    if (e <= 0) {
      setRecovery(
        (e) =>
          e && {
            ...e,
            expired: true,
          },
      );
      return;
    }
    let t = setTimeout(
      () =>
        setRecovery(
          (e) =>
            e && {
              ...e,
              expired: true,
            },
        ),
      e,
    );
    return () => clearTimeout(t);
  }, [recovery]);
  async function login(e) {
    if ((e.preventDefault(), !authPending)) {
      setAuthPending(true);
      setError(``);
      try {
        let e = await postTeacherLogin({
            username: username,
            password: password,
          }),
          t = await e.json();
        if (!e.ok) throw Error(t.error || `登录未成功，请检查账号和密码。`);
        setPassword(``);
        setLoggedIn(true);
        await loadTeacherRecords();
      } catch (e) {
        setPassword(``);
        setError(e.message);
      } finally {
        setAuthPending(false);
      }
    }
  }
  async function logout() {
    if (!authPending) {
      setAuthPending(true);
      setError(``);
      try {
        let t = await postTeacherLogout(),
          r = await t.json();
        if (!t.ok) throw Error(r.error || `退出未成功，请重试。`);
        setLoggedIn(false);
        setRecords([]);
        setActiveRecord(null);
        setRecovery(null);
        setRecoveryError(``);
        setPassword(``);
        setUsername(``);
        onExit();
      } catch (e) {
        setError(e.message);
      } finally {
        setAuthPending(false);
      }
    }
  }
  let filteredRecords = React.useMemo(
      () =>
        records
          .filter(
            (e) =>
              (courseFilter === `all` || e.lessonId === Number(courseFilter)) &&
              (statusFilter === `all` || getRecordStatus(e) === statusFilter) &&
              (!search ||
                `${e.studentCode} ${e.learnerId || ``} ${COURSES[e.lessonId - 1]?.title}`
                  .toLowerCase()
                  .includes(search.toLowerCase())),
          )
          .sort((e, t) => t.updatedAt.localeCompare(e.updatedAt)),
      [records, courseFilter, statusFilter, search],
    ),
    messageCounts = countMessageSources(filteredRecords);
  function exportRecords(e, t = filteredRecords) {
    let n = `思辨学伴_教学记录_${new Date().toISOString().slice(0, 10)}`;
    e === `json`
      ? downloadTeacherExport(
          n + `.json`,
          JSON.stringify(
            createTeacherExport(t, APP_VERSION, truncated),
            null,
            2,
          ),
          `application/json;charset=utf-8`,
        )
      : downloadTeacherExport(
          n + `.csv`,
          createTeacherCsv(t, LESSON_TITLES, LESSON_FIELD_LABELS),
          `text/csv;charset=utf-8`,
        );
    setNotice(
      truncated
        ? `已导出已加载且符合筛选条件的记录，尚有未加载记录`
        : `已导出当前筛选范围内的完整过程记录`,
    );
  }
  function closeRecord() {
    recoveryPending ||
      (setActiveRecord(null), setRecovery(null), setRecoveryError(``));
  }
  function openRecord(e) {
    setActiveRecord(e);
    setDetailTab(`overview`);
    setRecovery(null);
    setRecoveryError(``);
  }
  async function createRecoveryCode() {
    if (!activeRecord?.learnerId || recoveryPending) return;
    setRecoveryPending(true);
    setRecoveryError(``);
    setRecovery(null);
    let e = activeRecord;
    try {
      let t = await postTeacherRecovery({
          learnerId: e.learnerId,
          studentCode: e.studentCode,
        }),
        r = await t.json();
      if (t.status === 401)
        throw (
          setLoggedIn(false),
          setActiveRecord(null),
          setRecords([]),
          Error(`教师登录已过期，请重新登录后生成恢复码。`)
        );
      if (!t.ok) throw Error(r.error || `暂时未能生成恢复码，请重试。`);
      if (!r.code || !r.expiresAt || !Number.isFinite(Date.parse(r.expiresAt)))
        throw Error(`恢复码响应不完整，请重新生成。`);
      setRecovery({
        code: r.code,
        expiresAt: r.expiresAt,
        studentCode: r.studentCode || e.studentCode,
        learnerId: e.learnerId,
      });
    } catch (e) {
      setRecoveryError(e.message);
    } finally {
      setRecoveryPending(false);
    }
  }
  async function copyRecoveryCode() {
    if (!(!recovery || recovery.expired))
      try {
        await navigator.clipboard.writeText(recovery.code);
        setNotice(`恢复码已复制，请仅交给该学习者`);
      } catch {
        setRecoveryError(`未能自动复制，请选中恢复码后复制。`);
      }
  }
  return jsxRuntime.jsxs(jsxRuntime.Fragment, {
    children: [
      jsxRuntime.jsxs(`div`, {
        className: `teacher-back`,
        children: [
          jsxRuntime.jsxs(`button`, {
            className: `text-button`,
            onClick: onExit,
            children: [
              jsxRuntime.jsx(ArrowLeftIcon, {
                size: 15,
              }),
              `返回学习空间`,
            ],
          }),
          loggedIn &&
            jsxRuntime.jsxs(`button`, {
              className: `text-button`,
              disabled: authPending,
              onClick: logout,
              children: [
                jsxRuntime.jsx(LogOutIcon, {
                  size: 15,
                }),
                `退出教师管理`,
              ],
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
                children: `关注过程，看见思考的变化`,
              }),
              jsxRuntime.jsxs(`h1`, {
                children: [
                  `教师管理`,
                  jsxRuntime.jsx(`span`, {
                    children: `。`,
                  }),
                ],
              }),
              jsxRuntime.jsx(`p`, {
                children: `先检查提交状态，再查看学生的初答、修改与反思。`,
              }),
            ],
          }),
          loggedIn &&
            jsxRuntime.jsxs(`div`, {
              className: `export-actions`,
              children: [
                jsxRuntime.jsxs(`button`, {
                  className: `button`,
                  disabled: loading || !filteredRecords.length,
                  onClick: () => exportRecords(`csv`),
                  children: [
                    jsxRuntime.jsx(ArrowDownToLineIcon, {
                      size: 16,
                    }),
                    `导出 CSV`,
                  ],
                }),
                jsxRuntime.jsxs(`button`, {
                  className: `button primary`,
                  disabled: loading || !filteredRecords.length,
                  onClick: () => exportRecords(`json`),
                  children: [
                    jsxRuntime.jsx(DownloadIcon, {
                      size: 16,
                    }),
                    truncated ? `当前范围 JSON` : `完整 JSON`,
                  ],
                }),
              ],
            }),
        ],
      }),
      loading && !loggedIn
        ? jsxRuntime.jsxs(`div`, {
            className: `teacher-loading`,
            children: [
              jsxRuntime.jsx(LoaderCircleIcon, {
                className: `spin`,
                size: 24,
              }),
              jsxRuntime.jsx(`span`, {
                children: `正在连接教学记录`,
              }),
            ],
          })
        : loggedIn
          ? jsxRuntime.jsxs(jsxRuntime.Fragment, {
              children: [
                jsxRuntime.jsxs(`div`, {
                  className: `record-stats`,
                  children: [
                    jsxRuntime.jsxs(`div`, {
                      children: [
                        jsxRuntime.jsx(UserRoundIcon, {}),
                        jsxRuntime.jsxs(`span`, {
                          children: [
                            `当前筛选的学习者`,
                            jsxRuntime.jsx(`strong`, {
                              children: new Set(
                                filteredRecords.map(getLearnerKey),
                              ).size,
                            }),
                          ],
                        }),
                      ],
                    }),
                    jsxRuntime.jsxs(`div`, {
                      children: [
                        jsxRuntime.jsx(ClipboardListIcon, {}),
                        jsxRuntime.jsxs(`span`, {
                          children: [
                            `已保存未提交`,
                            jsxRuntime.jsx(`strong`, {
                              children: filteredRecords.filter(
                                (e) => getRecordStatus(e) === `unsubmitted`,
                              ).length,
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
                        jsxRuntime.jsx(BookOpenIcon, {}),
                        jsxRuntime.jsxs(`span`, {
                          children: [
                            `当前筛选记录`,
                            jsxRuntime.jsx(`strong`, {
                              children: filteredRecords.length,
                            }),
                          ],
                        }),
                      ],
                    }),
                  ],
                }),
                jsxRuntime.jsxs(`p`, {
                  className: `teacher-v12-stats-note`,
                  children: [
                    `学生自主表达 `,
                    messageCounts.student,
                    ` 次；操作按钮 `,
                    messageCounts.control,
                    ` 次，单独统计。未提交的内容仍可查看和导出。`,
                    messageCounts.legacy > 0 &&
                      jsxRuntime.jsxs(jsxRuntime.Fragment, {
                        children: [
                          `旧版未分类发言 `,
                          messageCounts.legacy,
                          ` 条，需结合原文核对。`,
                        ],
                      }),
                  ],
                }),
                error &&
                  jsxRuntime.jsxs(`div`, {
                    className: `inline-error`,
                    role: `alert`,
                    children: [
                      jsxRuntime.jsx(CloudOffIcon, {
                        size: 16,
                      }),
                      jsxRuntime.jsx(`span`, {
                        children: error,
                      }),
                      jsxRuntime.jsx(`button`, {
                        onClick: () => void loadTeacherRecords(),
                        disabled: loading,
                        children: `重试`,
                      }),
                    ],
                  }),
                jsxRuntime.jsxs(`section`, {
                  className: `records-card`,
                  children: [
                    jsxRuntime.jsxs(`div`, {
                      className: `records-toolbar`,
                      children: [
                        jsxRuntime.jsxs(`div`, {
                          className: `teacher-filters`,
                          children: [
                            jsxRuntime.jsxs(`label`, {
                              className: `search-field`,
                              children: [
                                jsxRuntime.jsx(SearchIcon, {
                                  size: 16,
                                }),
                                jsxRuntime.jsx(`input`, {
                                  'aria-label': `搜索教学记录`,
                                  value: search,
                                  onChange: (e) => setSearch(e.target.value),
                                  placeholder: `搜索匿名编号、学习者 ID 或课程`,
                                }),
                              ],
                            }),
                            jsxRuntime.jsxs(`select`, {
                              className: `teacher-select`,
                              'aria-label': `筛选课时`,
                              value: courseFilter,
                              onChange: (e) => setCourseFilter(e.target.value),
                              children: [
                                jsxRuntime.jsx(`option`, {
                                  value: `all`,
                                  children: `全部课时`,
                                }),
                                COURSES.map((e) =>
                                  jsxRuntime.jsxs(
                                    `option`,
                                    {
                                      value: e.id,
                                      children: [`第 `, e.id, ` 课`],
                                    },
                                    e.id,
                                  ),
                                ),
                              ],
                            }),
                            jsxRuntime.jsxs(`select`, {
                              className: `teacher-select`,
                              'aria-label': `筛选提交状态`,
                              value: statusFilter,
                              onChange: (e) => setStatusFilter(e.target.value),
                              children: [
                                jsxRuntime.jsx(`option`, {
                                  value: `all`,
                                  children: `全部提交状态`,
                                }),
                                jsxRuntime.jsx(`option`, {
                                  value: `unsubmitted`,
                                  children: `已保存未提交`,
                                }),
                                jsxRuntime.jsx(`option`, {
                                  value: `submitted`,
                                  children: `已提交`,
                                }),
                                jsxRuntime.jsx(`option`, {
                                  value: `empty`,
                                  children: `尚未填写`,
                                }),
                              ],
                            }),
                          ],
                        }),
                        jsxRuntime.jsxs(`button`, {
                          className: `text-button`,
                          disabled: loading,
                          onClick: () => void loadTeacherRecords(),
                          children: [
                            jsxRuntime.jsx(RefreshCwIcon, {
                              size: 14,
                              className: loading ? `spin` : ``,
                            }),
                            `刷新记录`,
                          ],
                        }),
                      ],
                    }),
                    jsxRuntime.jsx(`p`, {
                      className: `teacher-note`,
                      children: `匿名编号由教师分配。稳定学习者 ID 用于关联五课时和外部测评；相同编号的不同学习者不会自动合并。换电脑时，在该学习者的详情中生成恢复码。`,
                    }),
                    truncated &&
                      jsxRuntime.jsx(`div`, {
                        className: `inline-error`,
                        role: `alert`,
                        children: jsxRuntime.jsx(`span`, {
                          children: `本次查询达到记录数量上限，列表与导出仅覆盖已加载记录。请先备份，并联系维护人员扩展查询范围；当前导出不是全部数据。`,
                        }),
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
                            children: filteredRecords.map((e) => {
                              let t = countMessageSources([e]);
                              return jsxRuntime.jsxs(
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
                                        jsxRuntime.jsx(`small`, {
                                          className: `teacher-learner-id`,
                                          title:
                                            e.learnerId ||
                                            `旧版记录，刷新后查看`,
                                          children: e.learnerId
                                            ? `ID ${e.learnerId.slice(0, 10)}…`
                                            : `旧版待关联`,
                                        }),
                                      ],
                                    }),
                                    jsxRuntime.jsxs(`td`, {
                                      children: [
                                        jsxRuntime.jsxs(`small`, {
                                          children: [`第 `, e.lessonId, ` 课`],
                                        }),
                                        jsxRuntime.jsx(`strong`, {
                                          children:
                                            COURSES[e.lessonId - 1]?.title,
                                        }),
                                      ],
                                    }),
                                    jsxRuntime.jsx(`td`, {
                                      children: jsxRuntime.jsx(`span`, {
                                        className:
                                          e.status === `submitted`
                                            ? `complete-pill`
                                            : `draft-pill`,
                                        children: teacherRecordStatus(e),
                                      }),
                                    }),
                                    jsxRuntime.jsxs(`td`, {
                                      children: [
                                        t.student,
                                        ` 次`,
                                        t.legacy > 0 &&
                                          jsxRuntime.jsxs(`small`, {
                                            className: `teacher-legacy-count`,
                                            children: [
                                              `旧版待核对 `,
                                              t.legacy,
                                              ` 条`,
                                            ],
                                          }),
                                      ],
                                    }),
                                    jsxRuntime.jsx(`td`, {
                                      children: SCAFFOLD_LEVELS[e.level],
                                    }),
                                    jsxRuntime.jsx(`td`, {
                                      className: `date-cell`,
                                      children: formatTeacherTime(e.updatedAt),
                                    }),
                                    jsxRuntime.jsx(`td`, {
                                      children: jsxRuntime.jsxs(`button`, {
                                        className: `text-button`,
                                        onClick: () => openRecord(e),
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
                                `${getLearnerKey(e)}:${e.id}`,
                              );
                            }),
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
                            children: records.length
                              ? `没有符合筛选条件的记录`
                              : `等待学生开始探索`,
                          }),
                          jsxRuntime.jsx(`p`, {
                            children: records.length
                              ? `请尝试其他编号、学习者 ID 或课时。`
                              : `学生开始课程后，对话和任务单会陆续保存在这里。`,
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
                            `原始初答与保存历史只读展示`,
                          ],
                        }),
                        jsxRuntime.jsxs(`span`, {
                          children: [filteredRecords.length, ` 条记录`],
                        }),
                      ],
                    }),
                  ],
                }),
                jsxRuntime.jsxs(`div`, {
                  className: `export-note`,
                  children: [
                    jsxRuntime.jsx(ShieldCheckIcon, {
                      size: 19,
                    }),
                    jsxRuntime.jsxs(`p`, {
                      children: [
                        jsxRuntime.jsx(`strong`, {
                          children: `过程记录用于教学观察，能力评价由教师结合正式测评完成。`,
                        }),
                        jsxRuntime.jsx(`br`, {}),
                        `导出保留稳定学习者 ID、初答、任务单版本、操作事件、跨课成果和干预版本；恢复码、账号会话凭据不会导出。`,
                      ],
                    }),
                  ],
                }),
              ],
            })
          : jsxRuntime.jsxs(`section`, {
              className: `teacher-login-card`,
              children: [
                jsxRuntime.jsx(`span`, {
                  className: `modal-icon`,
                  children: jsxRuntime.jsx(ShieldCheckIcon, {
                    size: 27,
                  }),
                }),
                jsxRuntime.jsx(`h2`, {
                  children: `进入教师管理`,
                }),
                jsxRuntime.jsx(`p`, {
                  children: `学生学习无需登录。教师在本机查看学习过程、导出记录，并为换机学习者生成一次性恢复码。`,
                }),
                jsxRuntime.jsxs(`form`, {
                  onSubmit: login,
                  children: [
                    jsxRuntime.jsxs(`label`, {
                      className: `field`,
                      children: [
                        jsxRuntime.jsx(`span`, {
                          children: `教师账号`,
                        }),
                        jsxRuntime.jsx(`input`, {
                          name: `username`,
                          autoComplete: `username`,
                          value: username,
                          onChange: (e) => setUsername(e.target.value),
                          maxLength: 100,
                          required: true,
                          placeholder: `请输入教师账号`,
                        }),
                      ],
                    }),
                    jsxRuntime.jsxs(`label`, {
                      className: `field`,
                      children: [
                        jsxRuntime.jsx(`span`, {
                          children: `密码`,
                        }),
                        jsxRuntime.jsx(`input`, {
                          name: `password`,
                          type: `password`,
                          autoComplete: `current-password`,
                          value: password,
                          onChange: (e) => setPassword(e.target.value),
                          maxLength: 200,
                          required: true,
                          placeholder: `请输入密码`,
                        }),
                      ],
                    }),
                    error &&
                      jsxRuntime.jsxs(`div`, {
                        className: `teacher-login-error`,
                        role: `alert`,
                        children: [
                          jsxRuntime.jsx(CloudOffIcon, {
                            size: 15,
                          }),
                          jsxRuntime.jsx(`span`, {
                            children: error,
                          }),
                        ],
                      }),
                    jsxRuntime.jsxs(`button`, {
                      type: `submit`,
                      className: `button primary full`,
                      disabled: authPending || !username.trim() || !password,
                      children: [
                        authPending
                          ? jsxRuntime.jsx(LoaderCircleIcon, {
                              className: `spin`,
                              size: 16,
                            })
                          : jsxRuntime.jsx(ShieldCheckIcon, {
                              size: 16,
                            }),
                        `登录教师管理`,
                      ],
                    }),
                  ],
                }),
              ],
            }),
      notice &&
        jsxRuntime.jsxs(`div`, {
          className: `toast`,
          role: `status`,
          children: [
            jsxRuntime.jsx(DownloadIcon, {
              size: 16,
            }),
            notice,
          ],
        }),
      activeRecord &&
        jsxRuntime.jsx(`div`, {
          className: `modal-backdrop`,
          onClick: closeRecord,
          children: jsxRuntime.jsxs(`section`, {
            className: `teacher-detail teacher-v12-detail`,
            role: `dialog`,
            'aria-modal': `true`,
            'aria-label': `学习过程详情`,
            onClick: (e) => e.stopPropagation(),
            children: [
              jsxRuntime.jsxs(`header`, {
                className: `teacher-detail-header`,
                children: [
                  jsxRuntime.jsxs(`div`, {
                    children: [
                      jsxRuntime.jsxs(`p`, {
                        className: `eyebrow`,
                        children: [
                          activeRecord.studentCode,
                          ` · 第 `,
                          activeRecord.lessonId,
                          ` 课 · `,
                          teacherRecordStatus(activeRecord),
                        ],
                      }),
                      jsxRuntime.jsx(`h2`, {
                        children: COURSES[activeRecord.lessonId - 1]?.title,
                      }),
                      jsxRuntime.jsxs(`p`, {
                        className: `teacher-detail-identity`,
                        children: [
                          `学习者 ID：`,
                          jsxRuntime.jsx(`code`, {
                            children: activeRecord.learnerId || `旧版待关联`,
                          }),
                        ],
                      }),
                    ],
                  }),
                  jsxRuntime.jsxs(`div`, {
                    children: [
                      jsxRuntime.jsxs(`button`, {
                        className: `button small`,
                        disabled: recoveryPending || !activeRecord.learnerId,
                        onClick: () => void createRecoveryCode(),
                        children: [
                          recoveryPending
                            ? jsxRuntime.jsx(LoaderCircleIcon, {
                                className: `spin`,
                                size: 14,
                              })
                            : jsxRuntime.jsx(KeyRoundIcon, {
                                size: 14,
                              }),
                          `生成换机恢复码`,
                        ],
                      }),
                      jsxRuntime.jsxs(`button`, {
                        className: `button small`,
                        onClick: () => exportRecords(`json`, [activeRecord]),
                        children: [
                          jsxRuntime.jsx(DownloadIcon, {
                            size: 14,
                          }),
                          `导出本条`,
                        ],
                      }),
                      jsxRuntime.jsx(`button`, {
                        className: `icon-button`,
                        'aria-label': `关闭学习详情`,
                        disabled: recoveryPending,
                        onClick: closeRecord,
                        children: jsxRuntime.jsx(XIcon, {
                          size: 19,
                        }),
                      }),
                    ],
                  }),
                ],
              }),
              jsxRuntime.jsxs(`div`, {
                className: `teacher-detail-tabs`,
                role: `tablist`,
                'aria-label': `学习过程栏目`,
                children: [
                  jsxRuntime.jsx(`button`, {
                    role: `tab`,
                    'aria-selected': detailTab === `overview`,
                    onClick: () => setDetailTab(`overview`),
                    children: `任务与对话`,
                  }),
                  jsxRuntime.jsx(`button`, {
                    role: `tab`,
                    'aria-selected': detailTab === `process`,
                    onClick: () => setDetailTab(`process`),
                    children: `过程与版本`,
                  }),
                  jsxRuntime.jsx(`button`, {
                    role: `tab`,
                    'aria-selected': detailTab === `context`,
                    onClick: () => setDetailTab(`context`),
                    children: `前课与干预版本`,
                  }),
                ],
              }),
              jsxRuntime.jsxs(`div`, {
                className: `teacher-v12-detail-body`,
                children: [
                  (recovery || recoveryError) &&
                    jsxRuntime.jsxs(`section`, {
                      className: `teacher-recovery-card`,
                      'aria-label': `一次性换机恢复码`,
                      children: [
                        recovery
                          ? jsxRuntime.jsxs(jsxRuntime.Fragment, {
                              children: [
                                jsxRuntime.jsxs(`div`, {
                                  children: [
                                    jsxRuntime.jsxs(`h3`, {
                                      children: [
                                        jsxRuntime.jsx(KeyRoundIcon, {
                                          size: 17,
                                        }),
                                        `仅交给 `,
                                        recovery.studentCode,
                                        ` 的换机恢复码`,
                                      ],
                                    }),
                                    jsxRuntime.jsx(`p`, {
                                      children: `用于在另一台电脑恢复该学习者的五课时记录，不合并其他学习者的内容。`,
                                    }),
                                  ],
                                }),
                                jsxRuntime.jsxs(`div`, {
                                  className: `teacher-recovery-code`,
                                  children: [
                                    jsxRuntime.jsx(`code`, {
                                      children: recovery.code,
                                    }),
                                    jsxRuntime.jsxs(`button`, {
                                      className: `button small`,
                                      disabled: recovery.expired,
                                      onClick: () => void copyRecoveryCode(),
                                      children: [
                                        jsxRuntime.jsx(CopyIcon, {
                                          size: 14,
                                        }),
                                        `复制`,
                                      ],
                                    }),
                                  ],
                                }),
                                jsxRuntime.jsxs(`p`, {
                                  children: [
                                    recovery.expired
                                      ? `此码已到期，请重新生成。`
                                      : `有效至 ${formatShortTime(recovery.expiresAt)}，仅可使用一次。`,
                                    jsxRuntime.jsx(`br`, {}),
                                    `学生在新设备打开学习空间，进入匿名编号设置，填写教师提供的恢复码。`,
                                  ],
                                }),
                              ],
                            })
                          : null,
                        recoveryError &&
                          jsxRuntime.jsx(`p`, {
                            className: `teacher-recovery-error`,
                            role: `alert`,
                            children: recoveryError,
                          }),
                      ],
                    }),
                  detailTab === `overview`
                    ? jsxRuntime.jsxs(`div`, {
                        className: `teacher-detail-columns`,
                        children: [
                          jsxRuntime.jsxs(`section`, {
                            className: `teacher-detail-fields`,
                            children: [
                              jsxRuntime.jsx(TeacherInitialAttempt, {
                                record: activeRecord,
                              }),
                              jsxRuntime.jsxs(`h3`, {
                                children: [
                                  jsxRuntime.jsx(ClipboardListIcon, {
                                    size: 17,
                                  }),
                                  `当前学习任务单`,
                                ],
                              }),
                              COURSES[activeRecord.lessonId - 1]?.fields.map(
                                (e) =>
                                  jsxRuntime.jsxs(
                                    `div`,
                                    {
                                      className: `teacher-read-field`,
                                      children: [
                                        jsxRuntime.jsx(`h4`, {
                                          children: e.label,
                                        }),
                                        jsxRuntime.jsx(`p`, {
                                          children:
                                            activeRecord.fields[e.key] ||
                                            `尚未填写`,
                                        }),
                                      ],
                                    },
                                    e.key,
                                  ),
                              ),
                              jsxRuntime.jsxs(`p`, {
                                className: `teacher-record-meta`,
                                children: [
                                  `创建：`,
                                  formatShortTime(activeRecord.createdAt),
                                  jsxRuntime.jsx(`br`, {}),
                                  `更新：`,
                                  formatShortTime(activeRecord.updatedAt),
                                  activeRecord.submittedAt &&
                                    jsxRuntime.jsxs(jsxRuntime.Fragment, {
                                      children: [
                                        jsxRuntime.jsx(`br`, {}),
                                        `提交：`,
                                        formatShortTime(
                                          activeRecord.submittedAt,
                                        ),
                                      ],
                                    }),
                                ],
                              }),
                            ],
                          }),
                          jsxRuntime.jsxs(`section`, {
                            className: `teacher-detail-chat`,
                            children: [
                              jsxRuntime.jsxs(`h3`, {
                                children: [
                                  jsxRuntime.jsx(MessageCircleIcon, {
                                    size: 17,
                                  }),
                                  `完整对话`,
                                ],
                              }),
                              activeRecord.messages.length
                                ? activeRecord.messages.map((e) =>
                                    jsxRuntime.jsxs(
                                      `article`,
                                      {
                                        className: `teacher-message ${e.role} ${e.source === `control` ? `control` : ``} ${e.source === `imported` ? `unverified` : ``}`,
                                        children: [
                                          jsxRuntime.jsxs(`div`, {
                                            children: [
                                              jsxRuntime.jsx(`strong`, {
                                                children: messageSourceLabel(e),
                                              }),
                                              jsxRuntime.jsxs(`span`, {
                                                children: [
                                                  formatShortTime(e.time),
                                                  (e.source === `ai` ||
                                                    e.source === `starter`) &&
                                                    e.level !== void 0 &&
                                                    ` · ${SCAFFOLD_LEVELS[e.level]}`,
                                                ],
                                              }),
                                            ],
                                          }),
                                          jsxRuntime.jsx(`p`, {
                                            children: e.content,
                                          }),
                                          e.replyTo &&
                                            jsxRuntime.jsxs(`small`, {
                                              className: `teacher-message-link`,
                                              children: [
                                                `回应消息：`,
                                                jsxRuntime.jsx(`code`, {
                                                  children: e.replyTo,
                                                }),
                                              ],
                                            }),
                                        ],
                                      },
                                      e.id,
                                    ),
                                  )
                                : jsxRuntime.jsx(`p`, {
                                    className: `teacher-empty-text`,
                                    children: `尚无对话。`,
                                  }),
                            ],
                          }),
                        ],
                      })
                    : detailTab === `process`
                      ? jsxRuntime.jsx(
                          TeacherRevisionComparison,
                          {
                            record: activeRecord,
                          },
                          `${getLearnerKey(activeRecord)}:${activeRecord.id}`,
                        )
                      : jsxRuntime.jsx(TeacherContext, {
                          record: activeRecord,
                        }),
                ],
              }),
            ],
          }),
        }),
    ],
  });
}
export { TeacherPage };
