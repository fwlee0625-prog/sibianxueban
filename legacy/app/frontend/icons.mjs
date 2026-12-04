import { React } from './vendor/react.mjs';
const joinClasses = (...e) =>
  e
    .filter((e, t, n) => !!e && e.trim() !== `` && n.indexOf(e) === t)
    .join(` `)
    .trim();
const toKebabCase = (e) =>
  e.replace(/([a-z0-9])([A-Z])/g, `$1-$2`).toLowerCase();
const toCamelCase = (e) =>
  e.replace(/^([A-Z])|[\s-_]+(\w)/g, (e, t, n) =>
    n ? n.toUpperCase() : t.toLowerCase(),
  );
const toPascalCase = (e) => {
  let t = toCamelCase(e);
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const svgDefaults = {
  xmlns: `http://www.w3.org/2000/svg`,
  width: 24,
  height: 24,
  viewBox: `0 0 24 24`,
  fill: `none`,
  stroke: `currentColor`,
  strokeWidth: 2,
  strokeLinecap: `round`,
  strokeLinejoin: `round`,
};
const hasAccessibleName = (e) => {
  for (let t in e)
    if (t.startsWith(`aria-`) || t === `role` || t === `title`) return true;
  return false;
};
const IconContext = React.createContext({});
const useIconContext = () => React.useContext(IconContext);
const Icon = React.forwardRef(
  (
    {
      color: e,
      size: t,
      strokeWidth: n,
      absoluteStrokeWidth: r,
      className: i = ``,
      children: a,
      iconNode: o,
      ...s
    },
    c,
  ) => {
    let {
        size: l = 24,
        strokeWidth: u = 2,
        absoluteStrokeWidth: d = false,
        color: f = `currentColor`,
        className: p = ``,
      } = useIconContext() ?? {},
      m = (r ?? d) ? (Number(n ?? u) * 24) / Number(t ?? l) : (n ?? u);
    return React.createElement(
      `svg`,
      {
        ref: c,
        ...svgDefaults,
        width: t ?? l ?? svgDefaults.width,
        height: t ?? l ?? svgDefaults.height,
        stroke: e ?? f,
        strokeWidth: m,
        className: joinClasses(`lucide`, p, i),
        ...(!a &&
          !hasAccessibleName(s) && {
            'aria-hidden': `true`,
          }),
        ...s,
      },
      [
        ...o.map(([e, t]) => React.createElement(e, t)),
        ...(Array.isArray(a) ? a : [a]),
      ],
    );
  },
);
const createIcon = (e, t) => {
  let n = React.forwardRef(({ className: n, ...r }, i) =>
    React.createElement(Icon, {
      ref: i,
      iconNode: t,
      className: joinClasses(
        `lucide-${toKebabCase(toPascalCase(e))}`,
        `lucide-${e}`,
        n,
      ),
      ...r,
    }),
  );
  return ((n.displayName = toPascalCase(e)), n);
};
const ArrowDownToLineIcon = createIcon(`arrow-down-to-line`, [
  [
    `path`,
    {
      d: `M12 17V3`,
      key: `1cwfxf`,
    },
  ],
  [
    `path`,
    {
      d: `m6 11 6 6 6-6`,
      key: `12ii2o`,
    },
  ],
  [
    `path`,
    {
      d: `M19 21H5`,
      key: `150jfl`,
    },
  ],
]);
const ArrowLeftIcon = createIcon(`arrow-left`, [
  [
    `path`,
    {
      d: `m12 19-7-7 7-7`,
      key: `1l729n`,
    },
  ],
  [
    `path`,
    {
      d: `M19 12H5`,
      key: `x3x0zl`,
    },
  ],
]);
const ArrowRightIcon = createIcon(`arrow-right`, [
  [
    `path`,
    {
      d: `M5 12h14`,
      key: `1ays0h`,
    },
  ],
  [
    `path`,
    {
      d: `m12 5 7 7-7 7`,
      key: `xquz4c`,
    },
  ],
]);
const BookOpenIcon = createIcon(`book-open`, [
  [
    `path`,
    {
      d: `M12 5v16`,
      key: `1f6ucr`,
    },
  ],
  [
    `path`,
    {
      d: `M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z`,
      key: `1fyvmf`,
    },
  ],
]);
const CheckCheckIcon = createIcon(`check-check`, [
  [
    `path`,
    {
      d: `M18 6 7 17l-5-5`,
      key: `116fxf`,
    },
  ],
  [
    `path`,
    {
      d: `m22 10-7.5 7.5L13 16`,
      key: `ke71qq`,
    },
  ],
]);
const CheckIcon = createIcon(`check`, [
  [
    `path`,
    {
      d: `M20 6 9 17l-5-5`,
      key: `1gmf2c`,
    },
  ],
]);
const ChevronDownIcon = createIcon(`chevron-down`, [
  [
    `path`,
    {
      d: `m6 9 6 6 6-6`,
      key: `qrunsl`,
    },
  ],
]);
const ChevronRightIcon = createIcon(`chevron-right`, [
  [
    `path`,
    {
      d: `m9 18 6-6-6-6`,
      key: `mthhwq`,
    },
  ],
]);
const CircleQuestionMarkIcon = createIcon(`circle-question-mark`, [
  [
    `circle`,
    {
      cx: `12`,
      cy: `12`,
      r: `10`,
      key: `1mglay`,
    },
  ],
  [
    `path`,
    {
      d: `M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3`,
      key: `1u773s`,
    },
  ],
  [
    `path`,
    {
      d: `M12 17h.01`,
      key: `p32p05`,
    },
  ],
]);
const ClipboardListIcon = createIcon(`clipboard-list`, [
  [
    `rect`,
    {
      width: `8`,
      height: `4`,
      x: `8`,
      y: `2`,
      rx: `1`,
      ry: `1`,
      key: `tgr4d6`,
    },
  ],
  [
    `path`,
    {
      d: `M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2`,
      key: `116196`,
    },
  ],
  [
    `path`,
    {
      d: `M12 11h4`,
      key: `1jrz19`,
    },
  ],
  [
    `path`,
    {
      d: `M12 16h4`,
      key: `n85exb`,
    },
  ],
  [
    `path`,
    {
      d: `M8 11h.01`,
      key: `1dfujw`,
    },
  ],
  [
    `path`,
    {
      d: `M8 16h.01`,
      key: `18s6g9`,
    },
  ],
]);
const Clock3Icon = createIcon(`clock-3`, [
  [
    `circle`,
    {
      cx: `12`,
      cy: `12`,
      r: `10`,
      key: `1mglay`,
    },
  ],
  [
    `path`,
    {
      d: `M12 6v6h4`,
      key: `135r8i`,
    },
  ],
]);
const CloudOffIcon = createIcon(`cloud-off`, [
  [
    `path`,
    {
      d: `M10.94 5.274A7 7 0 0 1 15.71 10h1.79a4.5 4.5 0 0 1 4.222 6.057`,
      key: `1uxyv8`,
    },
  ],
  [
    `path`,
    {
      d: `M18.796 18.81A4.5 4.5 0 0 1 17.5 19H9A7 7 0 0 1 5.79 5.78`,
      key: `99tcn7`,
    },
  ],
  [
    `path`,
    {
      d: `m2 2 20 20`,
      key: `1ooewy`,
    },
  ],
]);
const CloudIcon = createIcon(`cloud`, [
  [
    `path`,
    {
      d: `M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z`,
      key: `p7xjir`,
    },
  ],
]);
const CompassIcon = createIcon(`compass`, [
  [
    `circle`,
    {
      cx: `12`,
      cy: `12`,
      r: `10`,
      key: `1mglay`,
    },
  ],
  [
    `path`,
    {
      d: `m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z`,
      key: `9ktpf1`,
    },
  ],
]);
const CopyIcon = createIcon(`copy`, [
  [
    `rect`,
    {
      width: `14`,
      height: `14`,
      x: `8`,
      y: `8`,
      rx: `2`,
      ry: `2`,
      key: `17jyea`,
    },
  ],
  [
    `path`,
    {
      d: `M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2`,
      key: `zix9uf`,
    },
  ],
]);
const DownloadIcon = createIcon(`download`, [
  [
    `path`,
    {
      d: `M12 15V3`,
      key: `m9g1x1`,
    },
  ],
  [
    `path`,
    {
      d: `M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4`,
      key: `ih7n3h`,
    },
  ],
  [
    `path`,
    {
      d: `m7 10 5 5 5-5`,
      key: `brsn70`,
    },
  ],
]);
const FileCheckCornerIcon = createIcon(`file-check-corner`, [
  [
    `path`,
    {
      d: `M10.5 22H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.706.706l3.588 3.588A2.4 2.4 0 0 1 20 8v6`,
      key: `g5mvt7`,
    },
  ],
  [
    `path`,
    {
      d: `M14 2v5a1 1 0 0 0 1 1h5`,
      key: `wfsgrz`,
    },
  ],
  [
    `path`,
    {
      d: `m14 20 2 2 4-4`,
      key: `15kota`,
    },
  ],
]);
const FileClockIcon = createIcon(`file-clock`, [
  [
    `path`,
    {
      d: `M16 22h2a2 2 0 0 0 2-2V8a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 14 2H6a2 2 0 0 0-2 2v2.85`,
      key: `ryk6xj`,
    },
  ],
  [
    `path`,
    {
      d: `M14 2v5a1 1 0 0 0 1 1h5`,
      key: `wfsgrz`,
    },
  ],
  [
    `path`,
    {
      d: `M8 14v2.2l1.6 1`,
      key: `6m4bie`,
    },
  ],
  [
    `circle`,
    {
      cx: `8`,
      cy: `16`,
      r: `6`,
      key: `10v15b`,
    },
  ],
]);
const FileTextIcon = createIcon(`file-text`, [
  [
    `path`,
    {
      d: `M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z`,
      key: `1oefj6`,
    },
  ],
  [
    `path`,
    {
      d: `M14 2v5a1 1 0 0 0 1 1h5`,
      key: `wfsgrz`,
    },
  ],
  [
    `path`,
    {
      d: `M10 9H8`,
      key: `b1mrlr`,
    },
  ],
  [
    `path`,
    {
      d: `M16 13H8`,
      key: `t4e002`,
    },
  ],
  [
    `path`,
    {
      d: `M16 17H8`,
      key: `z1uh3a`,
    },
  ],
]);
const FlagIcon = createIcon(`flag`, [
  [
    `path`,
    {
      d: `M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528`,
      key: `1jaruq`,
    },
  ],
]);
const HouseIcon = createIcon(`house`, [
  [
    `path`,
    {
      d: `M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8`,
      key: `5wwlr5`,
    },
  ],
  [
    `path`,
    {
      d: `M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z`,
      key: `r6nss1`,
    },
  ],
]);
const KeyRoundIcon = createIcon(`key-round`, [
  [
    `path`,
    {
      d: `M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z`,
      key: `1s6t7t`,
    },
  ],
  [
    `circle`,
    {
      cx: `16.5`,
      cy: `7.5`,
      r: `.5`,
      fill: `currentColor`,
      key: `w0ekpg`,
    },
  ],
]);
const LayersIcon = createIcon(`layers`, [
  [
    `path`,
    {
      d: `M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z`,
      key: `zw3jo`,
    },
  ],
  [
    `path`,
    {
      d: `M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12`,
      key: `1wduqc`,
    },
  ],
  [
    `path`,
    {
      d: `M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17`,
      key: `kqbvx6`,
    },
  ],
]);
const LightbulbIcon = createIcon(`lightbulb`, [
  [
    `path`,
    {
      d: `M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5`,
      key: `1gvzjb`,
    },
  ],
  [
    `path`,
    {
      d: `M9 18h6`,
      key: `x1upvd`,
    },
  ],
  [
    `path`,
    {
      d: `M10 22h4`,
      key: `ceow96`,
    },
  ],
]);
const Link2Icon = createIcon(`link-2`, [
  [
    `path`,
    {
      d: `M9 17H7A5 5 0 0 1 7 7h2`,
      key: `8i5ue5`,
    },
  ],
  [
    `path`,
    {
      d: `M15 7h2a5 5 0 1 1 0 10h-2`,
      key: `1b9ql8`,
    },
  ],
  [
    `line`,
    {
      x1: `8`,
      x2: `16`,
      y1: `12`,
      y2: `12`,
      key: `1jonct`,
    },
  ],
]);
const LoaderCircleIcon = createIcon(`loader-circle`, [
  [
    `path`,
    {
      d: `M21 12a9 9 0 1 1-6.219-8.56`,
      key: `13zald`,
    },
  ],
]);
const LockKeyholeIcon = createIcon(`lock-keyhole`, [
  [
    `circle`,
    {
      cx: `12`,
      cy: `16`,
      r: `1`,
      key: `1au0dj`,
    },
  ],
  [
    `rect`,
    {
      x: `3`,
      y: `10`,
      width: `18`,
      height: `12`,
      rx: `2`,
      key: `6s8ecr`,
    },
  ],
  [
    `path`,
    {
      d: `M7 10V7a5 5 0 0 1 10 0v3`,
      key: `1pqi11`,
    },
  ],
]);
const LogOutIcon = createIcon(`log-out`, [
  [
    `path`,
    {
      d: `m16 17 5-5-5-5`,
      key: `1bji2h`,
    },
  ],
  [
    `path`,
    {
      d: `M21 12H9`,
      key: `dn1m92`,
    },
  ],
  [
    `path`,
    {
      d: `M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4`,
      key: `1uf3rs`,
    },
  ],
]);
const MessageCircleIcon = createIcon(`message-circle`, [
  [
    `path`,
    {
      d: `M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719`,
      key: `1sd12s`,
    },
  ],
]);
const PencilLineIcon = createIcon(`pencil-line`, [
  [
    `path`,
    {
      d: `M13 21h8`,
      key: `1jsn5i`,
    },
  ],
  [
    `path`,
    {
      d: `m15 5 4 4`,
      key: `1mk7zo`,
    },
  ],
  [
    `path`,
    {
      d: `M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z`,
      key: `1a8usu`,
    },
  ],
]);
const PlusIcon = createIcon(`plus`, [
  [
    `path`,
    {
      d: `M5 12h14`,
      key: `1ays0h`,
    },
  ],
  [
    `path`,
    {
      d: `M12 5v14`,
      key: `s699le`,
    },
  ],
]);
const RefreshCwIcon = createIcon(`refresh-cw`, [
  [
    `path`,
    {
      d: `M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8`,
      key: `v9h5vc`,
    },
  ],
  [
    `path`,
    {
      d: `M21 3v5h-5`,
      key: `1q7to0`,
    },
  ],
  [
    `path`,
    {
      d: `M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16`,
      key: `3uifl3`,
    },
  ],
  [
    `path`,
    {
      d: `M8 16H3v5`,
      key: `1cv678`,
    },
  ],
]);
const RotateCcwClockIcon = createIcon(`rotate-ccw-clock`, [
  [
    `path`,
    {
      d: `M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8`,
      key: `1357e3`,
    },
  ],
  [
    `path`,
    {
      d: `M3 3v5h5`,
      key: `1xhq8a`,
    },
  ],
  [
    `path`,
    {
      d: `M12 7v5l4 2`,
      key: `1fdv2h`,
    },
  ],
]);
const SearchIcon = createIcon(`search`, [
  [
    `path`,
    {
      d: `m21 21-4.34-4.34`,
      key: `14j7rj`,
    },
  ],
  [
    `circle`,
    {
      cx: `11`,
      cy: `11`,
      r: `8`,
      key: `4ej97u`,
    },
  ],
]);
const Settings2Icon = createIcon(`settings-2`, [
  [
    `path`,
    {
      d: `M14 17H5`,
      key: `gfn3mx`,
    },
  ],
  [
    `path`,
    {
      d: `M19 7h-9`,
      key: `6i9tg`,
    },
  ],
  [
    `circle`,
    {
      cx: `17`,
      cy: `17`,
      r: `3`,
      key: `18b49y`,
    },
  ],
  [
    `circle`,
    {
      cx: `7`,
      cy: `7`,
      r: `3`,
      key: `dfmy0x`,
    },
  ],
]);
const ShieldCheckIcon = createIcon(`shield-check`, [
  [
    `path`,
    {
      d: `M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z`,
      key: `oel41y`,
    },
  ],
  [
    `path`,
    {
      d: `m9 12 2 2 4-4`,
      key: `dzmm74`,
    },
  ],
]);
const SproutIcon = createIcon(`sprout`, [
  [
    `path`,
    {
      d: `M14 9.536V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4 4 4 0 0 0-4 4c0 2 1 3 1 5a5 5 0 0 1-1 3`,
      key: `139s4v`,
    },
  ],
  [
    `path`,
    {
      d: `M4 9a5 5 0 0 1 8 4 5 5 0 0 1-8-4`,
      key: `1dlkgp`,
    },
  ],
  [
    `path`,
    {
      d: `M5 21h14`,
      key: `11awu3`,
    },
  ],
]);
const TargetIcon = createIcon(`target`, [
  [
    `circle`,
    {
      cx: `12`,
      cy: `12`,
      r: `10`,
      key: `1mglay`,
    },
  ],
  [
    `circle`,
    {
      cx: `12`,
      cy: `12`,
      r: `6`,
      key: `1vlfrh`,
    },
  ],
  [
    `circle`,
    {
      cx: `12`,
      cy: `12`,
      r: `2`,
      key: `1c9p78`,
    },
  ],
]);
const UserRoundIcon = createIcon(`user-round`, [
  [
    `circle`,
    {
      cx: `12`,
      cy: `8`,
      r: `5`,
      key: `1hypcn`,
    },
  ],
  [
    `path`,
    {
      d: `M20 21a8 8 0 0 0-16 0`,
      key: `rfgkzh`,
    },
  ],
]);
const XIcon = createIcon(`x`, [
  [
    `path`,
    {
      d: `M18 6 6 18`,
      key: `1bl5f8`,
    },
  ],
  [
    `path`,
    {
      d: `m6 6 12 12`,
      key: `d8bk6v`,
    },
  ],
]);
export {
  LockKeyholeIcon,
  ChevronDownIcon,
  CheckIcon,
  ClipboardListIcon,
  BookOpenIcon,
  XIcon,
  RotateCcwClockIcon,
  MessageCircleIcon,
  ShieldCheckIcon,
  FileClockIcon,
  Clock3Icon,
  Link2Icon,
  LayersIcon,
  ArrowLeftIcon,
  LogOutIcon,
  ArrowDownToLineIcon,
  DownloadIcon,
  LoaderCircleIcon,
  UserRoundIcon,
  FileCheckCornerIcon,
  CloudOffIcon,
  SearchIcon,
  RefreshCwIcon,
  ChevronRightIcon,
  KeyRoundIcon,
  CopyIcon,
  TargetIcon,
  CompassIcon,
  FlagIcon,
  HouseIcon,
  ArrowRightIcon,
  SproutIcon,
  CircleQuestionMarkIcon,
  Settings2Icon,
  PencilLineIcon,
  CheckCheckIcon,
  LightbulbIcon,
  CloudIcon,
  PlusIcon,
  FileTextIcon,
};
