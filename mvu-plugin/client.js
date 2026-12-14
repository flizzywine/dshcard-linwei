// AUTO-GENERATED FILE — DO NOT EDIT DIRECTLY.
// 由 build-mvu.mjs 按顺序拼装自 mvu-plugin/ui/（styles.js, helpers.js, status-tabs.js, phone-wechat.js, phone-moments.js, inline-cards.js, entry.js）。
// 《同居女友（林微）· MVU》右侧栏「酒馆状态」一体化 5 页签状态栏（概览 / 时空作息 / 关系周期 / 记忆穿搭 / 随身手机）
window.__ModuleLoader__.load({
  id: 'linwei-mvu-controller',
  factory: require => {
    const React = require('react')
    const { useState, useEffect, useRef } = React
    const h = React.createElement

    // --- module: ui/styles.js ---
    // 《同居女友（林微）· MVU》统一状态栏与随身手机样式定义及注入
    const STYLE_ID = 'linwei-unified-status-styles'

    const UNIFIED_CSS = `
    .lw-panel-root {
      --bg-card: #ffffff;
      --bg-hero: linear-gradient(135deg, #fff5f8 0%, #f5f3ff 56%, #f8fafc 100%);
      --bg-sub: #f8fafc;
      --bg-pill: #f1f5f9;
      --bg-hover: #f1f5f9;
      --border: #e2e8f0;
      --border-soft: #edf2f7;
      --ink: #1e293b;
      --ink-2: #475569;
      --ink-3: #64748b;
      --rose: #d6568c;
      --rose-soft: rgba(214, 86, 140, 0.12);
      --rose-border: rgba(214, 86, 140, 0.35);
      --violet: #6d5ce7;
      --violet-soft: rgba(109, 92, 231, 0.12);
      --violet-border: rgba(109, 92, 231, 0.35);
      --emerald: #0f8b5f;
      --emerald-soft: rgba(16, 185, 129, 0.12);
      --emerald-border: rgba(16, 185, 129, 0.35);
      --amber: #b45309;
      --amber-soft: rgba(245, 158, 11, 0.14);
      --amber-border: rgba(245, 158, 11, 0.38);
      --track: #e2e8f0;
      --shadow: 0 4px 18px rgba(15, 23, 42, 0.06);

      /* 拟真手机变量（浅色） */
      --lp-bezel-edge: #4e4c56;
      --lp-bezel-body: #111118;
      --lp-bezel-inner: #060609;
      --lp-screen-bg: linear-gradient(168deg, #faf7fc 0%, #f3eff8 58%, #ece7f4 100%);
      --lp-screen-ink: #1f1b2e;
      --lp-screen-muted: #68607d;
      --lp-screen-subtle: #8c84a3;
      --lp-topbar-bg: rgba(255, 255, 255, 0.82);
      --lp-topbar-border: rgba(31, 27, 46, 0.08);
      --lp-card-bg: rgba(255, 255, 255, 0.94);
      --lp-card-border: rgba(31, 27, 46, 0.09);
      --lp-bubble-her-bg: #ffffff;
      --lp-bubble-her-border: rgba(31, 27, 46, 0.08);
      --lp-bubble-her-ink: #1f1b2e;
      --lp-bubble-me-bg: linear-gradient(135deg, #34c759 0%, #1fb148 100%);
      --lp-bubble-me-ink: #ffffff;
      --lp-input-bg: rgba(255, 255, 255, 0.96);
      --lp-input-border: rgba(31, 27, 46, 0.14);
      --lp-tabbar-bg: rgba(252, 250, 255, 0.94);
      --lp-blue: #3b6fd8;
      --lp-ok: #1ea866;
      --lp-warn: #c47f17;
      --lp-err: #d64545;
      --lp-home-bar: rgba(31, 27, 46, 0.3);
      --lp-photo-frame-bg: #fffdf9;
      --lp-photo-frame-border: rgba(124, 96, 70, 0.2);
      --lp-photo-frame-shadow: 0 4px 14px rgba(58, 42, 28, 0.11), 0 1px 2px rgba(58, 42, 28, 0.06);
      --lp-photo-canvas-bg: linear-gradient(150deg, #fdf6ec 0%, #f6ebdd 48%, #efe2d5 100%);
      --lp-photo-canvas-border: rgba(140, 108, 78, 0.2);
      --lp-photo-ink: #3c2f26;
      --lp-photo-meta: #8a7360;
      --lp-photo-corner: rgba(140, 108, 78, 0.5);
      --lp-photo-tag-bg: rgba(255, 252, 246, 0.8);

      margin-top: 0;
      width: 100%;
      container-type: inline-size;
      font: 12px/1.5 -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
      color: var(--ink);
      box-sizing: border-box;
    }
    @media (prefers-color-scheme: dark) {
      .lw-panel-root {
    --bg-card: #161422;
    --bg-hero: linear-gradient(145deg, rgba(214, 104, 155, 0.18) 0%, rgba(127, 106, 232, 0.14) 55%, rgba(18, 17, 29, 0.96) 100%);
    --bg-sub: rgba(255, 255, 255, 0.04);
    --bg-pill: rgba(255, 255, 255, 0.08);
    --bg-hover: rgba(255, 255, 255, 0.11);
    --border: rgba(255, 255, 255, 0.11);
    --border-soft: rgba(255, 255, 255, 0.07);
    --ink: #f4effa;
    --ink-2: #cfc6df;
    --ink-3: #9b90b2;
    --rose: #f48fb8;
    --rose-soft: rgba(244, 143, 184, 0.18);
    --rose-border: rgba(244, 143, 184, 0.45);
    --violet: #a79bff;
    --violet-soft: rgba(167, 155, 255, 0.18);
    --violet-border: rgba(167, 155, 255, 0.45);
    --emerald: #6ee7b7;
    --emerald-soft: rgba(110, 231, 183, 0.15);
    --emerald-border: rgba(110, 231, 183, 0.38);
    --amber: #fde68a;
    --amber-soft: rgba(251, 191, 36, 0.16);
    --amber-border: rgba(251, 191, 36, 0.42);
    --track: rgba(255, 255, 255, 0.12);
    --shadow: 0 8px 24px rgba(0, 0, 0, 0.35);

    --lp-bezel-edge: #56535f;
    --lp-bezel-body: #0c0c12;
    --lp-bezel-inner: #050507;
    --lp-screen-bg: linear-gradient(165deg, #2a203b 0%, #171525 56%, #0f101a 100%);
    --lp-screen-ink: #f6f3ff;
    --lp-screen-muted: rgba(244, 239, 250, 0.72);
    --lp-screen-subtle: rgba(244, 239, 250, 0.48);
    --lp-topbar-bg: rgba(15, 14, 24, 0.74);
    --lp-topbar-border: rgba(255, 255, 255, 0.09);
    --lp-card-bg: rgba(255, 255, 255, 0.075);
    --lp-card-border: rgba(255, 255, 255, 0.1);
    --lp-bubble-her-bg: rgba(255, 255, 255, 0.13);
    --lp-bubble-her-border: rgba(255, 255, 255, 0.09);
    --lp-bubble-her-ink: #f6f3ff;
    --lp-input-bg: rgba(255, 255, 255, 0.1);
    --lp-input-border: rgba(255, 255, 255, 0.16);
    --lp-tabbar-bg: rgba(12, 12, 20, 0.88);
    --lp-blue: #8ec5ff;
    --lp-ok: #5be09d;
    --lp-warn: #f6c453;
    --lp-err: #ff9c9c;
    --lp-home-bar: rgba(255, 255, 255, 0.5);
    --lp-photo-frame-bg: #231f2e;
    --lp-photo-frame-border: rgba(244, 219, 198, 0.16);
    --lp-photo-frame-shadow: 0 6px 18px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.06);
    --lp-photo-canvas-bg: linear-gradient(150deg, #2e2539 0%, #231d2e 52%, #1b1725 100%);
    --lp-photo-canvas-border: rgba(244, 210, 186, 0.16);
    --lp-photo-ink: #f4ebe3;
    --lp-photo-meta: rgba(235, 214, 196, 0.68);
    --lp-photo-corner: rgba(244, 200, 170, 0.44);
    --lp-photo-tag-bg: rgba(18, 15, 26, 0.58);
      }
    }
    [data-theme="dark"] .lw-panel-root,
    .dark .lw-panel-root {
      --bg-card: #161422;
      --bg-hero: linear-gradient(145deg, rgba(214, 104, 155, 0.18) 0%, rgba(127, 106, 232, 0.14) 55%, rgba(18, 17, 29, 0.96) 100%);
      --bg-sub: rgba(255, 255, 255, 0.04);
      --bg-pill: rgba(255, 255, 255, 0.08);
      --bg-hover: rgba(255, 255, 255, 0.11);
      --border: rgba(255, 255, 255, 0.11);
      --border-soft: rgba(255, 255, 255, 0.07);
      --ink: #f4effa;
      --ink-2: #cfc6df;
      --ink-3: #9b90b2;
      --rose: #f48fb8;
      --rose-soft: rgba(244, 143, 184, 0.18);
      --rose-border: rgba(244, 143, 184, 0.45);
      --violet: #a79bff;
      --violet-soft: rgba(167, 155, 255, 0.18);
      --violet-border: rgba(167, 155, 255, 0.45);
      --emerald: #6ee7b7;
      --emerald-soft: rgba(110, 231, 183, 0.15);
      --emerald-border: rgba(110, 231, 183, 0.38);
      --amber: #fde68a;
      --amber-soft: rgba(251, 191, 36, 0.16);
      --amber-border: rgba(251, 191, 36, 0.42);
      --track: rgba(255, 255, 255, 0.12);
      --shadow: 0 8px 24px rgba(0, 0, 0, 0.35);

      --lp-bezel-edge: #56535f;
      --lp-bezel-body: #0c0c12;
      --lp-bezel-inner: #050507;
      --lp-screen-bg: linear-gradient(165deg, #2a203b 0%, #171525 56%, #0f101a 100%);
      --lp-screen-ink: #f6f3ff;
      --lp-screen-muted: rgba(244, 239, 250, 0.72);
      --lp-screen-subtle: rgba(244, 239, 250, 0.48);
      --lp-topbar-bg: rgba(15, 14, 24, 0.74);
      --lp-topbar-border: rgba(255, 255, 255, 0.09);
      --lp-card-bg: rgba(255, 255, 255, 0.075);
      --lp-card-border: rgba(255, 255, 255, 0.1);
      --lp-bubble-her-bg: rgba(255, 255, 255, 0.13);
      --lp-bubble-her-border: rgba(255, 255, 255, 0.09);
      --lp-bubble-her-ink: #f6f3ff;
      --lp-input-bg: rgba(255, 255, 255, 0.1);
      --lp-input-border: rgba(255, 255, 255, 0.16);
      --lp-tabbar-bg: rgba(12, 12, 20, 0.88);
      --lp-blue: #8ec5ff;
      --lp-ok: #5be09d;
      --lp-warn: #f6c453;
      --lp-err: #ff9c9c;
      --lp-home-bar: rgba(255, 255, 255, 0.5);
      --lp-photo-frame-bg: #231f2e;
      --lp-photo-frame-border: rgba(244, 219, 198, 0.16);
      --lp-photo-frame-shadow: 0 6px 18px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.06);
      --lp-photo-canvas-bg: linear-gradient(150deg, #2e2539 0%, #231d2e 52%, #1b1725 100%);
      --lp-photo-canvas-border: rgba(244, 210, 186, 0.16);
      --lp-photo-ink: #f4ebe3;
      --lp-photo-meta: rgba(235, 214, 196, 0.68);
      --lp-photo-corner: rgba(244, 200, 170, 0.44);
      --lp-photo-tag-bg: rgba(18, 15, 26, 0.58);
    }
    .lw-panel-root * { box-sizing: border-box; }

    .lw-hist-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 7px 11px;
      border-radius: 11px;
      border: 1px solid var(--border);
      background: var(--bg-card);
      font-size: 11.5px;
      color: var(--ink-2);
      cursor: pointer;
      width: 100%;
      text-align: left;
      font-family: inherit;
    }
    .lw-hist-bar:hover { background: var(--bg-hover); }

    .lw-panel {
      border: 1px solid var(--border);
      border-radius: 14px;
      background: var(--bg-card);
      box-shadow: var(--shadow);
      overflow: hidden;
      width: 100%;
    }

    /* Header */
    .lw-hero {
      padding: 10px 11px;
      background: var(--bg-hero);
      border-bottom: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .lw-clock-col { min-width: 0; display: flex; flex-direction: column; gap: 5px; }
    .lw-clock-row { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
    .lw-clock { font-size: 24px; font-weight: 800; letter-spacing: -0.5px; line-height: 1; font-variant-numeric: tabular-nums; color: var(--ink); }
    .lw-date-meta { font-size: 11.5px; font-weight: 600; color: var(--ink-2); }
    .lw-pill-row { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; }
    .lw-pill {
      display: inline-flex; align-items: center; gap: 4px;
      padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600;
      background: var(--bg-pill); border: 1px solid var(--border); color: var(--ink-2); white-space: nowrap;
    }
    .lw-pill-rose { background: var(--rose-soft); border-color: var(--rose-border); color: var(--rose); }
    .lw-pill-violet { background: var(--violet-soft); border-color: var(--violet-border); color: var(--violet); }
    .lw-pill-emerald { background: var(--emerald-soft); border-color: var(--emerald-border); color: var(--emerald); }
    .lw-pill-amber { background: var(--amber-soft); border-color: var(--amber-border); color: var(--amber); }

    .lw-rel-col { min-width: 0; display: flex; flex-direction: column; gap: 6px; }
    .lw-rel-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; flex-wrap: wrap; }
    .lw-aff-meta { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 11px; color: var(--ink-2); }
    .lw-aff-val { font-weight: 700; font-variant-numeric: tabular-nums; color: var(--rose); }
    .lw-bar-track { position: relative; height: 7px; border-radius: 999px; background: var(--track); overflow: hidden; margin-top: 4px; }
    .lw-bar-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #f472b6, #a855f7); transition: width 240ms ease; }
    .lw-bar-cap-mark { position: absolute; top: 0; bottom: 0; width: 2px; background: #f59e0b; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.15); }

    /* 5 Tabs */
    .lw-tabs {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 3px;
      padding: 5px 6px;
      border-bottom: 1px solid var(--border);
      background: var(--bg-sub);
    }
    .lw-tab-btn {
      position: relative;
      appearance: none;
      border: 1px solid transparent;
      background: transparent;
      color: var(--ink-2);
      border-radius: 7px;
      padding: 5px 2px;
      font: inherit;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      transition: all 140ms ease;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 3px;
    }
    .lw-tab-btn:hover { background: var(--bg-hover); color: var(--ink); }
    .lw-tab-btn.active { background: var(--rose-soft); border-color: var(--rose-border); color: var(--rose); }
    .lw-tab-dot {
      display: inline-grid;
      place-items: center;
      min-width: 15px;
      height: 15px;
      padding: 0 4px;
      border-radius: 999px;
      background: #ff3b30;
      color: #fff;
      font-size: 9.5px;
      font-weight: 700;
      line-height: 1;
    }

    /* Body & Cards */
    .lw-body { padding: 10px 12px; display: flex; flex-direction: column; gap: 9px; }
    .lw-card { border: 1px solid var(--border-soft); border-radius: 10px; background: var(--bg-sub); padding: 9px 11px; display: flex; flex-direction: column; gap: 7px; min-width: 0; }
    .lw-card-hd { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 11px; font-weight: 700; color: var(--ink-2); }
    .lw-card-sub { font-size: 10.5px; font-weight: 600; color: var(--ink-3); }

    /* Overview */
    .lw-ov-loc { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; }
    .lw-loc-box { border: 1px solid var(--border); border-radius: 8px; padding: 7px 9px; background: var(--bg-card); display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .lw-loc-who { font-size: 10.5px; color: var(--ink-3); font-weight: 600; }
    .lw-loc-name { font-size: 12.5px; font-weight: 700; color: var(--ink); }
    .lw-loc-act { font-size: 11.5px; color: var(--ink-2); line-height: 1.45; padding: 6px 8px; border-radius: 8px; background: var(--bg-card); border: 1px dashed var(--border); }
    .lw-delay-banner { font-size: 11px; padding: 5px 8px; border-radius: 7px; background: var(--amber-soft); border: 1px solid var(--amber-border); color: var(--amber); font-weight: 600; }

    /* Room map */
    .lw-zone-label { font-size: 10.5px; font-weight: 700; color: var(--ink-3); margin-top: 2px; }
    .lw-room-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(76px, 1fr)); gap: 5px; }
    .lw-room-cell { border: 1px solid var(--border); border-radius: 8px; padding: 6px; background: var(--bg-card); display: flex; flex-direction: column; gap: 3px; min-width: 0; }
    .lw-room-cell.has-hero { border-color: var(--violet-border); background: var(--violet-soft); }
    .lw-room-cell.has-linwei { border-color: var(--rose-border); background: var(--rose-soft); }
    .lw-room-cell.has-both { border-color: var(--emerald-border); background: var(--emerald-soft); }
    .lw-room-title { font-size: 11px; font-weight: 700; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .lw-room-tags { display: flex; flex-wrap: wrap; gap: 3px; min-height: 16px; }
    .lw-rtag { font-size: 9.5px; font-weight: 700; padding: 0 5px; border-radius: 999px; line-height: 16px; }
    .lw-rtag-me { background: var(--violet); color: #fff; }
    .lw-rtag-her { background: var(--rose); color: #fff; }
    .lw-rtag-idle { color: var(--ink-3); font-weight: 500; }

    /* Schedule */
    .lw-sched-list { display: flex; flex-direction: column; gap: 4px; }
    .lw-sched-row { display: grid; grid-template-columns: 78px minmax(0, 1fr); gap: 8px; align-items: baseline; padding: 5px 8px; border-radius: 7px; font-size: 11.5px; color: var(--ink-2); border: 1px solid transparent; }
    .lw-sched-row.now { background: var(--rose-soft); border-color: var(--rose-border); color: var(--ink); font-weight: 600; }
    .lw-sched-time { font-variant-numeric: tabular-nums; font-size: 11px; color: var(--ink-3); white-space: nowrap; }
    .lw-sched-row.now .lw-sched-time { color: var(--rose); font-weight: 700; }

    /* Stages & tasks */
    .lw-stage-track { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; }
    .lw-stage-node { border: 1px solid var(--border); border-radius: 8px; padding: 6px; background: var(--bg-card); display: flex; flex-direction: column; gap: 2px; text-align: center; min-width: 0; }
    .lw-stage-node.done { border-color: var(--emerald-border); background: var(--emerald-soft); }
    .lw-stage-node.current { border-color: var(--rose-border); background: var(--rose-soft); }
    .lw-stage-node.locked { opacity: 0.55; }
    .lw-stage-idx { font-size: 10px; font-weight: 700; color: var(--ink-3); }
    .lw-stage-node.current .lw-stage-idx { color: var(--rose); }
    .lw-stage-node.done .lw-stage-idx { color: var(--emerald); }
    .lw-stage-name { font-size: 11.5px; font-weight: 700; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .lw-stage-cap { font-size: 10px; color: var(--ink-3); font-variant-numeric: tabular-nums; }

    .lw-task-list { display: flex; flex-direction: column; gap: 5px; }
    .lw-task-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 8px; background: var(--bg-card); border: 1px solid var(--border-soft); font-size: 11.5px; }
    .lw-task-left { display: flex; align-items: center; gap: 6px; min-width: 0; }
    .lw-task-check { font-weight: 800; font-variant-numeric: tabular-nums; flex-shrink: 0; }
    .lw-task-row.done .lw-task-check { color: var(--emerald); }
    .lw-task-row.todo .lw-task-check { color: var(--ink-3); }
    .lw-task-row.done .lw-task-label { color: var(--ink); font-weight: 600; }
    .lw-task-row.todo .lw-task-label { color: var(--ink-2); }
    .lw-task-kind { font-size: 10px; padding: 1px 6px; border-radius: 999px; font-weight: 600; flex-shrink: 0; }
    .lw-kind-code { background: var(--violet-soft); color: var(--violet); border: 1px solid var(--violet-border); }
    .lw-kind-llm { background: var(--bg-pill); color: var(--ink-3); border: 1px solid var(--border); }

    /* 5-phase Cycle cards (no ruler) */
    .lw-cycle-legend { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 4px; }
    .lw-cycle-item {
      position: relative; overflow: hidden; padding: 8px 4px 6px; border-radius: 8px;
      text-align: center; font-size: 10.5px; border: 1px solid var(--border-soft);
      color: var(--ink-3); background: var(--bg-card);
      display: flex; flex-direction: column; align-items: center; gap: 2px;
    }
    .lw-cycle-item::before { content: ""; position: absolute; top: 0; left: 0; right: 0; height: 3px; background: var(--phase-color, var(--border)); opacity: 0.45; }
    .lw-cycle-item.active {
      border-color: var(--phase-color, var(--rose-border));
      background: color-mix(in srgb, var(--phase-color, var(--rose)) 11%, var(--bg-card));
      color: var(--ink); font-weight: 700;
    }
    .lw-cycle-item.active::before { opacity: 1; height: 4px; }
    .lw-cycle-days { font-size: 9.5px; opacity: 0.76; font-variant-numeric: tabular-nums; }
    .lw-cycle-badge { margin-top: 2px; font-size: 9.5px; line-height: 1.2; padding: 1px 5px; border-radius: 999px; font-weight: 700; color: #fff; background: var(--phase-color, var(--rose)); }
    .lw-cycle-note { font-size: 11.5px; padding: 6px 8px; border-radius: 7px; background: var(--bg-card); border: 1px solid var(--border-soft); color: var(--ink-2); }
    .lw-cycle-note.quiet { color: var(--ink-3); font-size: 11px; }

    /* Memory, Appointments & Outfit */
    .lw-appt-empty { font-size: 11.5px; color: var(--ink-3); padding: 6px 9px; border-radius: 8px; border: 1px dashed var(--border); background: var(--bg-card); }
    .lw-appt-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
    .lw-appt-item { display: flex; flex-direction: column; gap: 3px; padding: 7px 9px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg-card); }
    .lw-appt-item.is-approaching { border-color: var(--amber-border); background: var(--amber-soft); }
    .lw-appt-item.is-due { border-color: var(--emerald-border); background: var(--emerald-soft); }
    .lw-appt-item.is-overdue { border-color: var(--rose-border); background: var(--rose-soft); }
    .lw-appt-item.is-completed { opacity: 0.72; background: var(--bg-soft); }
    .lw-appt-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; }
    .lw-appt-time { font-size: 11px; font-weight: 700; color: var(--ink-2); font-variant-numeric: tabular-nums; }
    .lw-appt-badges { display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap; }
    .lw-appt-src { font-size: 9.5px; line-height: 1.25; padding: 1.5px 5.5px; border-radius: 999px; font-weight: 700; border: 1px solid var(--border); background: var(--bg-soft); color: var(--ink-3); }
    .lw-appt-src.is-routine { border-color: var(--border); background: var(--bg-soft); color: var(--ink-2); }
    .lw-appt-src.is-appointment { border-color: var(--violet-border, var(--rose-border)); background: var(--violet-soft, var(--rose-soft)); color: var(--violet, var(--rose)); }
    .lw-appt-badge { font-size: 10px; line-height: 1.25; padding: 2px 6px; border-radius: 999px; font-weight: 700; border: 1px solid var(--border); background: var(--bg-soft); color: var(--ink-2); }
    .lw-appt-badge.is-upcoming { border-color: var(--border); background: var(--bg-soft); color: var(--ink-2); }
    .lw-appt-badge.is-approaching { border-color: var(--amber-border); background: var(--amber-soft); color: var(--amber); }
    .lw-appt-badge.is-due { border-color: var(--emerald-border); background: var(--emerald-soft); color: var(--emerald); }
    .lw-appt-badge.is-overdue { border-color: var(--rose-border); background: var(--rose-soft); color: var(--rose); }
    .lw-appt-badge.is-completed { border-color: var(--emerald-border); background: var(--bg-soft); color: var(--ink-3); }
    .lw-appt-title { font-size: 12px; font-weight: 600; color: var(--ink); line-height: 1.45; }
    .lw-appt-loc { font-size: 11px; color: var(--ink-3); }
    .lw-appt-done-details { margin-top: 6px; border-top: 1px dashed var(--border); padding-top: 6px; }
    .lw-appt-done-summary { display: flex; align-items: center; justify-content: space-between; cursor: pointer; font-size: 11px; font-weight: 600; color: var(--ink-2); list-style: none; user-select: none; }
    .lw-appt-done-summary::-webkit-details-marker { display: none; }
    .lw-appt-done-list { margin-top: 6px; }
    .lw-outfit-tags { display: flex; flex-wrap: wrap; gap: 5px; }
    .lw-otag { font-size: 11px; padding: 3px 8px; border-radius: 7px; background: var(--bg-card); border: 1px solid var(--border); color: var(--ink-2); font-weight: 500; }
    .lw-appt-box { font-size: 11.5px; padding: 6px 9px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg-card); color: var(--ink-2); }
    .lw-appt-box.has-appt { border-color: var(--amber-border); background: var(--amber-soft); color: var(--amber); font-weight: 600; }
    .lw-mem-details { border: 1px solid var(--border-soft); border-radius: 8px; background: var(--bg-card); padding: 6px 9px; }
    .lw-mem-details summary { cursor: pointer; font-size: 11.5px; font-weight: 700; color: var(--ink-2); list-style: none; display: flex; justify-content: space-between; align-items: center; }
    .lw-mem-details summary::-webkit-details-marker { display: none; }
    .lw-mem-list { margin: 8px 0 2px; padding: 0 0 0 12px; border-left: 2px solid var(--rose-border); display: flex; flex-direction: column; gap: 6px; list-style: none; }
    .lw-mem-item { position: relative; font-size: 11.5px; line-height: 1.5; color: var(--ink-2); }
    .lw-mem-item::before { content: ""; position: absolute; left: -16px; top: 6px; width: 6px; height: 6px; border-radius: 50%; background: var(--rose); }

    /* ========== Tab 5: 细长竖屏拟真 iPhone（居中显示，不撑宽） ========== */
    .lw-phone-stage {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 6px 0 4px;
      gap: 6px;
    }
    .lw-iphone {
      position: relative;
      width: min(320px, 100%);
      max-width: 100%;
      height: 576px;
      border: 2.5px solid var(--lp-bezel-edge);
      border-radius: 36px;
      padding: 5px;
      background: var(--lp-bezel-body);
      box-shadow:
    0 14px 34px rgba(0, 0, 0, 0.34),
    inset 0 0 0 1px rgba(255, 255, 255, 0.1);
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    .lw-iphone::after {
      content: "";
      position: absolute;
      inset: 0;
      border-radius: 32px;
      pointer-events: none;
      box-shadow:
    inset 0 0 0 5px var(--lp-bezel-inner),
    inset 0 0 0 5.5px rgba(255, 255, 255, 0.08);
      z-index: 6;
    }
    .lw-screen {
      position: relative;
      flex: 1 1 auto;
      min-height: 0;
      border-radius: 28px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      background: var(--lp-screen-bg);
      color: var(--lp-screen-ink);
    }
    .lw-statusbar {
      position: relative;
      z-index: 5;
      height: 32px;
      display: grid;
      grid-template-columns: 1fr 78px 1fr;
      align-items: center;
      padding: 4px 16px 0;
      font-size: 11px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      flex: none;
    }
    .lw-island {
      position: relative;
      width: 74px;
      height: 19px;
      border-radius: 10px;
      background: #050507;
      margin: 0 auto;
      box-shadow: inset 0 0 0 0.5px rgba(255, 255, 255, 0.14);
    }
    .lw-island::after {
      content: "";
      position: absolute;
      right: 8px;
      top: 50%;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      transform: translateY(-50%);
      background: radial-gradient(circle at 35% 35%, #3b4b7a 0%, #101322 70%);
    }
    .lw-sys-icons { display: inline-flex; align-items: center; justify-content: flex-end; gap: 4px; font-size: 10px; opacity: 0.88; }

    .lw-appbar {
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
      padding: 6px 12px 7px;
      border-bottom: 1px solid var(--lp-topbar-border);
      background: var(--lp-topbar-bg);
      backdrop-filter: blur(10px);
      flex: none;
    }
    .lw-appbar-title { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 700; min-width: 0; }
    .lw-presence-pill {
      display: inline-flex; align-items: center; gap: 4px; padding: 1px 7px; border-radius: 999px;
      font-size: 10px; font-weight: 600; border: 1px solid var(--lp-card-border); background: var(--lp-card-bg); color: var(--lp-screen-muted); white-space: nowrap;
    }
    .lw-presence-pill.is-online { color: var(--lp-ok); border-color: color-mix(in srgb, var(--lp-ok) 38%, transparent); }
    .lw-presence-pill.is-bath { color: var(--lp-warn); border-color: color-mix(in srgb, var(--lp-warn) 42%, transparent); }
    .lw-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; flex: none; }
    .lw-appbar-btn {
      appearance: none; border: 1px solid var(--lp-card-border); background: var(--lp-card-bg); color: var(--lp-screen-ink);
      border-radius: 999px; padding: 3px 9px; font: inherit; font-size: 11px; font-weight: 600; cursor: pointer; white-space: nowrap;
    }
    .lw-appbar-btn.is-accent { background: linear-gradient(135deg, #d95b90, #7f6ae8); border-color: transparent; color: #fff; }
    .lw-appbar-btn:disabled { opacity: 0.45; cursor: not-allowed; }

    .lw-banner {
      margin: 6px 10px 0; padding: 6px 9px; border-radius: 10px; font-size: 11px; line-height: 1.45;
      display: flex; align-items: flex-start; justify-content: space-between; gap: 6px; flex: none;
      border: 1px solid var(--lp-card-border); background: var(--lp-card-bg);
    }
    .lw-banner.is-warn { color: var(--lp-warn); border-color: color-mix(in srgb, var(--lp-warn) 42%, transparent); background: color-mix(in srgb, var(--lp-warn) 12%, transparent); }
    .lw-banner.is-err { color: var(--lp-err); border-color: color-mix(in srgb, var(--lp-err) 42%, transparent); background: color-mix(in srgb, var(--lp-err) 12%, transparent); }
    .lw-banner-x { appearance: none; border: 0; background: transparent; color: inherit; cursor: pointer; font-size: 13px; line-height: 1; padding: 0 2px; }

    .lw-phone-body { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }
    .lw-avatar { width: 26px; height: 26px; border-radius: 8px; display: grid; place-items: center; font-size: 12px; font-weight: 800; flex: none; color: #fff; box-shadow: 0 2px 6px rgba(0, 0, 0, 0.16); }
    .lw-avatar.is-linwei { background: linear-gradient(135deg, #f48fb8, #8b7ae8); }
    .lw-avatar.is-chenyan { background: linear-gradient(135deg, #38bdf8, #22c55e); }

    .lw-chat-list { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 10px 10px 8px; display: flex; flex-direction: column; gap: 9px; }
    .lw-empty { margin: 14px 4px; padding: 16px 12px; text-align: center; font-size: 11.5px; line-height: 1.6; color: var(--lp-screen-subtle); border: 1px dashed var(--lp-card-border); border-radius: 14px; }
    .lw-msg-row { display: flex; align-items: flex-start; gap: 7px; width: 100%; }
    .lw-msg-row.is-self { flex-direction: row-reverse; }
    .lw-msg-col { display: flex; flex-direction: column; max-width: 78%; gap: 4px; }
    .lw-msg-col.has-photo { max-width: 84%; width: 214px; }
    .lw-msg-row.is-self .lw-msg-col { align-items: flex-end; }
    .lw-msg-row.is-other .lw-msg-col { align-items: flex-start; }
    .lw-bubble { padding: 7px 11px; font-size: 12px; line-height: 1.48; word-break: break-word; white-space: pre-wrap; box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08); }
    .lw-msg-row.is-self .lw-bubble { border-radius: 15px 15px 4px 15px; background: var(--lp-bubble-me-bg); color: var(--lp-bubble-me-ink); }
    .lw-msg-row.is-other .lw-bubble { border-radius: 15px 15px 15px 4px; background: var(--lp-bubble-her-bg); border: 1px solid var(--lp-bubble-her-border); color: var(--lp-bubble-her-ink); }
    .lw-msg-foot { display: flex; align-items: center; gap: 5px; font-size: 9.5px; color: var(--lp-screen-subtle); padding: 0 2px; }
    .lw-unread-tag { color: var(--lp-warn); font-weight: 700; }

    /* 纯文字拍立得照片卡 */
    .lw-polaroid {
      width: 100%;
      padding: 6px 6px 8px;
      border-radius: 10px;
      background: var(--lp-photo-frame-bg);
      border: 1px solid var(--lp-photo-frame-border);
      box-shadow: var(--lp-photo-frame-shadow);
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .lw-polaroid-frame {
      position: relative;
      padding: 9px 10px 11px;
      border-radius: 6px;
      background: var(--lp-photo-canvas-bg);
      border: 1px solid var(--lp-photo-canvas-border);
      overflow: hidden;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .lw-vf-c {
      position: absolute;
      width: 7px;
      height: 7px;
      pointer-events: none;
      border-color: var(--lp-photo-corner);
      border-style: solid;
      border-width: 0;
    }
    .lw-vf-c.tl { top: 4px; left: 4px; border-top-width: 1.2px; border-left-width: 1.2px; border-top-left-radius: 2px; }
    .lw-vf-c.tr { top: 4px; right: 4px; border-top-width: 1.2px; border-right-width: 1.2px; border-top-right-radius: 2px; }
    .lw-vf-c.bl { bottom: 4px; left: 4px; border-bottom-width: 1.2px; border-left-width: 1.2px; border-bottom-left-radius: 2px; }
    .lw-vf-c.br { bottom: 4px; right: 4px; border-bottom-width: 1.2px; border-right-width: 1.2px; border-bottom-right-radius: 2px; }
    .lw-polaroid-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-size: 9.5px;
      color: var(--lp-photo-meta);
    }
    .lw-polaroid-tag {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      padding: 1px 6px;
      border-radius: 999px;
      background: var(--lp-photo-tag-bg);
      border: 1px solid var(--lp-photo-canvas-border);
      font-weight: 700;
      letter-spacing: 0.2px;
    }
    .lw-polaroid-film {
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.6px;
      opacity: 0.72;
      font-variant-numeric: tabular-nums;
    }
    .lw-polaroid-desc {
      font-size: 11.5px;
      line-height: 1.62;
      color: var(--lp-photo-ink);
      white-space: pre-wrap;
      word-break: break-word;
      padding: 2px 1px;
    }
    .lw-polaroid-chin {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding: 1px 3px 0;
      font-size: 9.5px;
      color: var(--lp-photo-meta);
      font-variant-numeric: tabular-nums;
    }
    .lw-polaroid-loc {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .lw-photo-chip {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding: 4px 10px;
      border-top: 1px solid var(--lp-topbar-border);
      background: color-mix(in srgb, var(--rose) 10%, var(--lp-topbar-bg));
      font-size: 10.5px;
      color: var(--lp-screen-ink);
      flex: none;
    }
    .lw-photo-chip-txt {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .lw-photo-clear {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--lp-screen-subtle);
      font: inherit;
      font-size: 11px;
      cursor: pointer;
      padding: 0 3px;
      flex: none;
    }
    .lw-plus-btn {
      appearance: none;
      width: 28px;
      height: 28px;
      border-radius: 50%;
      border: 1px solid var(--lp-input-border);
      background: var(--lp-card-bg);
      color: var(--lp-screen-ink);
      font-size: 17px;
      font-weight: 500;
      line-height: 1;
      display: grid;
      place-items: center;
      cursor: pointer;
      flex: none;
      transition: transform 150ms ease, border-color 140ms ease, background 140ms ease;
    }
    .lw-plus-btn.is-open {
      transform: rotate(45deg);
      border-color: var(--rose-border);
      background: var(--rose-soft);
      color: var(--rose);
    }
    .lw-plus-btn:disabled { opacity: 0.42; cursor: not-allowed; }
    .lw-plus-drawer {
      border-top: 1px solid var(--lp-topbar-border);
      background: var(--lp-topbar-bg);
      padding: 9px 10px 10px;
      display: flex;
      flex-direction: column;
      gap: 7px;
      flex: none;
    }
    .lw-plus-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8px;
      padding: 4px 2px;
    }
    .lw-plus-tile {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--lp-screen-ink);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      cursor: pointer;
      font: inherit;
      font-size: 10.5px;
      font-weight: 600;
      padding: 2px 0;
    }
    .lw-plus-tile:disabled { opacity: 0.45; cursor: not-allowed; }
    .lw-plus-icon {
      position: relative;
      width: 44px;
      height: 44px;
      border-radius: 12px;
      border: 1px solid var(--lp-card-border);
      background: var(--lp-card-bg);
      display: grid;
      place-items: center;
      font-size: 20px;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.06);
    }
    .lw-plus-count {
      position: absolute;
      top: -4px;
      right: -4px;
      min-width: 16px;
      height: 16px;
      padding: 0 4px;
      border-radius: 999px;
      background: var(--rose);
      color: #fff;
      font-size: 9px;
      font-weight: 700;
      display: grid;
      place-items: center;
    }
    .lw-drawer-hd {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-size: 10.5px;
      font-weight: 700;
      color: var(--lp-screen-muted);
    }
    .lw-drawer-back {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--lp-screen-ink);
      font: inherit;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      padding: 0;
    }
    .lw-snap-actions {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
    }
    .lw-album-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 6px;
      max-height: 146px;
      overflow-y: auto;
      padding-right: 1px;
    }
    .lw-album-grid.is-compact {
      max-height: 124px;
    }
    .lw-album-item {
      appearance: none;
      text-align: left;
      font: inherit;
      padding: 5px 5px 6px;
      border-radius: 8px;
      background: var(--lp-photo-frame-bg);
      border: 1.5px solid var(--lp-photo-frame-border);
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.06);
      display: flex;
      flex-direction: column;
      gap: 4px;
      cursor: pointer;
      min-width: 0;
    }
    .lw-album-item.is-selected {
      border-color: var(--rose);
      box-shadow: 0 0 0 1px var(--rose-border);
    }
    .lw-album-thumb {
      padding: 5px 6px;
      border-radius: 4px;
      background: var(--lp-photo-canvas-bg);
      border: 1px solid var(--lp-photo-canvas-border);
      color: var(--lp-photo-ink);
      font-size: 10px;
      line-height: 1.42;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
      min-height: 44px;
    }
    .lw-album-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      font-size: 9px;
      color: var(--lp-photo-meta);
    }
    .lw-album-src {
      padding: 0 4px;
      border-radius: 4px;
      background: var(--lp-photo-tag-bg);
      font-weight: 700;
    }
    .lw-album-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding-top: 2px;
    }
    .lw-album-pick-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .lw-photo-input { font-size: 11.5px; }

    .lw-emoji-bar { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 4px 9px 3px; border-top: 1px solid var(--lp-topbar-border); background: var(--lp-topbar-bg); flex: none; }
    .lw-emoji-strip { display: flex; align-items: center; gap: 4px; overflow-x: auto; flex: 1 1 auto; min-width: 0; scrollbar-width: none; }
    .lw-emoji-strip::-webkit-scrollbar { display: none; }
    .lw-emoji-btn { appearance: none; border: 0; background: var(--lp-card-bg); border-radius: 7px; padding: 2px 6px; font-size: 12.5px; cursor: pointer; flex: none; }
    .lw-cand-trigger {
      appearance: none;
      flex: none;
      display: inline-flex;
      align-items: center;
      gap: 3px;
      padding: 2.5px 8px;
      border-radius: 999px;
      border: 1px solid color-mix(in srgb, var(--rose) 42%, var(--lp-card-border));
      background: color-mix(in srgb, var(--rose) 12%, var(--lp-card-bg));
      color: var(--rose);
      font: inherit;
      font-size: 10.5px;
      font-weight: 700;
      line-height: 1.3;
      cursor: pointer;
      white-space: nowrap;
      transition: background 140ms ease, border-color 140ms ease, transform 120ms ease;
    }
    .lw-cand-trigger:hover:not(:disabled) {
      background: color-mix(in srgb, var(--rose) 20%, var(--lp-card-bg));
      border-color: var(--rose);
    }
    .lw-cand-trigger.is-open {
      background: linear-gradient(135deg, #d95b90, #7f6ae8);
      border-color: transparent;
      color: #fff;
    }
    .lw-cand-trigger:disabled { opacity: 0.56; cursor: not-allowed; }
    .lw-cand-panel {
      flex: none;
      display: flex;
      flex-direction: column;
      gap: 5px;
      padding: 6px 9px 7px;
      border-top: 1px solid var(--lp-topbar-border);
      background: color-mix(in srgb, var(--lp-topbar-bg) 92%, var(--lp-card-bg));
      backdrop-filter: blur(10px);
    }
    .lw-cand-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-size: 10.5px;
      font-weight: 700;
      color: var(--lp-screen-muted);
    }
    .lw-cand-ops { display: inline-flex; align-items: center; gap: 4px; flex: none; }
    .lw-cand-mini-btn {
      appearance: none;
      border: 1px solid var(--lp-card-border);
      background: var(--lp-card-bg);
      color: var(--lp-screen-muted);
      border-radius: 999px;
      padding: 1.5px 7px;
      font: inherit;
      font-size: 10px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }
    .lw-cand-mini-btn:hover:not(:disabled) { color: var(--lp-screen-ink); border-color: var(--rose); }
    .lw-cand-mini-btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .lw-cand-list {
      display: flex;
      flex-direction: column;
      gap: 5px;
      max-height: 158px;
      overflow-y: auto;
    }
    .lw-cand-row {
      display: flex;
      align-items: center;
      gap: 5px;
      width: 100%;
      min-width: 0;
    }
    .lw-cand-pill {
      appearance: none;
      flex: 1 1 auto;
      min-width: 0;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 2px;
      padding: 6px 9px;
      border-radius: 12px;
      border: 1px solid var(--lp-card-border);
      background: var(--lp-card-bg);
      color: var(--lp-screen-ink);
      font: inherit;
      font-size: 11.5px;
      line-height: 1.42;
      text-align: left;
      cursor: pointer;
      white-space: normal;
      overflow-wrap: anywhere;
      word-break: break-word;
      transition: border-color 140ms ease, background 140ms ease;
    }
    .lw-cand-pill:hover:not(:disabled) {
      border-color: color-mix(in srgb, var(--rose) 65%, transparent);
      background: color-mix(in srgb, var(--rose) 8%, var(--lp-card-bg));
    }
    .lw-cand-pill.is-selected {
      border-color: var(--rose);
      background: color-mix(in srgb, var(--rose) 14%, var(--lp-card-bg));
      box-shadow: 0 0 0 1px color-mix(in srgb, var(--rose) 28%, transparent);
    }
    .lw-cand-pill:disabled { opacity: 0.5; cursor: not-allowed; }
    .lw-cand-label {
      display: inline-block;
      padding: 0 5px;
      border-radius: 999px;
      font-size: 9.5px;
      font-weight: 700;
      color: var(--rose);
      background: color-mix(in srgb, var(--rose) 13%, transparent);
      line-height: 1.45;
    }
    .lw-cand-text {
      display: block;
      width: 100%;
      white-space: normal;
      overflow-wrap: anywhere;
      word-break: break-word;
    }
    .lw-cand-send {
      appearance: none;
      flex: none;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      border: 1px solid color-mix(in srgb, #1fb148 45%, var(--lp-card-border));
      background: color-mix(in srgb, #34c759 14%, var(--lp-card-bg));
      color: var(--lp-ok);
      font-size: 12px;
      font-weight: 800;
      display: grid;
      place-items: center;
      cursor: pointer;
    }
    .lw-cand-send:hover:not(:disabled) {
      background: linear-gradient(135deg, #34c759, #1fb148);
      border-color: transparent;
      color: #fff;
    }
    .lw-cand-send:disabled { opacity: 0.42; cursor: not-allowed; }
    .lw-cand-state {
      padding: 7px 9px;
      border-radius: 10px;
      border: 1px dashed var(--lp-card-border);
      background: var(--lp-card-bg);
      font-size: 11px;
      line-height: 1.45;
      color: var(--lp-screen-muted);
      text-align: center;
    }
    .lw-cand-state.is-err {
      color: var(--lp-err);
      border-color: color-mix(in srgb, var(--lp-err) 40%, transparent);
      background: color-mix(in srgb, var(--lp-err) 10%, var(--lp-card-bg));
    }
    .lw-composer { display: flex; align-items: flex-end; gap: 6px; padding: 5px 9px 7px; background: var(--lp-topbar-bg); flex: none; }
    .lw-pill-input { flex: 1 1 auto; min-width: 0; border-radius: 999px; border: 1px solid var(--lp-input-border); background: var(--lp-input-bg); color: var(--lp-screen-ink); font: inherit; font-size: 12px; padding: 6px 11px; outline: none; }
    .lw-pill-input:focus-visible { border-color: var(--rose); }
    .lw-chat-textarea {
      flex: 1 1 auto;
      min-width: 0;
      min-height: 30px;
      max-height: 92px;
      border-radius: 15px;
      border: 1px solid var(--lp-input-border);
      background: var(--lp-input-bg);
      color: var(--lp-screen-ink);
      font: inherit;
      font-size: 12px;
      line-height: 1.45;
      padding: 5.5px 11px;
      outline: none;
      resize: none;
      overflow-y: hidden;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      word-break: break-word;
      box-sizing: border-box;
    }
    .lw-chat-textarea:focus-visible { border-color: var(--rose); }
    .lw-cmt-textarea { max-height: 76px; }
    .lw-send-circle { appearance: none; width: 28px; height: 28px; border-radius: 50%; border: 0; background: linear-gradient(135deg, #34c759, #1fb148); color: #fff; font-size: 14px; font-weight: 800; display: grid; place-items: center; cursor: pointer; flex: none; }
    .lw-send-circle:disabled { opacity: 0.42; cursor: not-allowed; }
    .lw-readonly-note { text-align: center; padding: 6px 10px; font-size: 10.5px; color: var(--lp-screen-subtle); border-top: 1px solid var(--lp-topbar-border); background: var(--lp-topbar-bg); }

    /* 朋友圈 */
    .lw-moments-scroll { flex: 1 1 auto; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; padding-bottom: 10px; }
    .lw-cover { padding: 14px 12px 12px; background: linear-gradient(135deg, rgba(244, 114, 182, 0.86) 0%, rgba(139, 92, 246, 0.88) 100%); color: #fff; display: flex; align-items: flex-end; justify-content: space-between; gap: 10px; flex: none; }
    .lw-cover-name { font-size: 14px; font-weight: 800; text-shadow: 0 1px 4px rgba(0, 0, 0, 0.2); }
    .lw-cover-bio { font-size: 10.5px; opacity: 0.9; }
    .lw-post-box { margin: 0 10px; padding: 9px; border-radius: 12px; border: 1px solid color-mix(in srgb, var(--rose) 48%, transparent); background: var(--lp-card-bg); display: flex; flex-direction: column; gap: 6px; }
    .lw-textarea { width: 100%; min-height: 52px; resize: vertical; border-radius: 9px; border: 1px solid var(--lp-input-border); background: var(--lp-input-bg); color: var(--lp-screen-ink); font: inherit; font-size: 12px; padding: 6px 8px; outline: none; white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; box-sizing: border-box; }
    .lw-post-foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; }
    .lw-check { display: inline-flex; align-items: center; gap: 4px; font-size: 10.5px; color: var(--lp-screen-muted); cursor: pointer; }
    .lw-moment-card { margin: 0 10px; padding: 9px 10px; border-radius: 13px; border: 1px solid var(--lp-card-border); background: var(--lp-card-bg); display: flex; gap: 8px; }
    .lw-moment-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
    .lw-moment-head { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; }
    .lw-moment-author { font-size: 12px; font-weight: 700; color: var(--rose); }
    .lw-moment-author.is-chenyan { color: var(--lp-ok); }
    .lw-moment-time { font-size: 10px; color: var(--lp-screen-subtle); }
    .lw-moment-text { font-size: 12px; line-height: 1.5; white-space: pre-wrap; word-break: break-word; }
    .lw-moment-loc { font-size: 10.5px; color: var(--lp-blue); }
    .lw-moment-ops { display: flex; align-items: center; gap: 6px; padding-top: 2px; }
    .lw-op-btn { appearance: none; border: 1px solid var(--lp-card-border); background: transparent; color: var(--lp-screen-muted); border-radius: 999px; padding: 2px 8px; font: inherit; font-size: 10.5px; font-weight: 600; cursor: pointer; }
    .lw-op-btn.is-liked { color: var(--rose); border-color: color-mix(in srgb, var(--rose) 45%, transparent); background: color-mix(in srgb, var(--rose) 12%, transparent); }
    .lw-social-box { margin-top: 2px; padding: 5px 8px; border-radius: 8px; background: color-mix(in srgb, var(--lp-screen-ink) 5%, transparent); font-size: 11px; display: flex; flex-direction: column; gap: 3px; }
    .lw-likes-line { color: var(--rose); font-weight: 600; }
    .lw-cmt-author { font-weight: 700; color: var(--lp-screen-ink); }
    .lw-cmt-time { margin-left: 5px; font-size: 9.5px; color: var(--lp-screen-subtle); }
    .lw-cmt-form { display: flex; flex-direction: column; gap: 5px; padding-top: 4px; }
    .lw-cmt-row { display: flex; gap: 5px; align-items: flex-end; }

    /* 手机主屏 */
    .lw-homescreen { flex: 1 1 auto; display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: 22px 16px 14px; }
    .lw-lock-clock { text-align: center; }
    .lw-lock-time { font-size: 42px; font-weight: 700; letter-spacing: -1px; line-height: 1; font-variant-numeric: tabular-nums; }
    .lw-lock-date { font-size: 11.5px; color: var(--lp-screen-muted); margin-top: 6px; }
    .lw-app-grid { display: flex; justify-content: center; gap: 28px; width: 100%; }
    .lw-app-icon-btn { position: relative; appearance: none; border: 0; background: transparent; color: var(--lp-screen-ink); display: flex; flex-direction: column; align-items: center; gap: 6px; cursor: pointer; font: inherit; font-size: 11px; font-weight: 600; }
    .lw-app-tile { width: 52px; height: 52px; border-radius: 14px; display: grid; place-items: center; font-size: 24px; box-shadow: 0 6px 14px rgba(0, 0, 0, 0.24); }
    .lw-app-tile.is-wx { background: linear-gradient(180deg, #5bf675, #0cbd2a); }
    .lw-app-tile.is-pyq { background: linear-gradient(135deg, #f472b6, #8b5cf6); }
    .lw-red-dot { position: absolute; top: -4px; right: -2px; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px; background: #ff3b30; color: #fff; font-size: 10px; font-weight: 700; display: grid; place-items: center; }

    .lw-tabbar { display: grid; grid-template-columns: 1fr 1fr; border-top: 1px solid var(--lp-topbar-border); background: var(--lp-tabbar-bg); backdrop-filter: blur(10px); flex: none; }
    .lw-tabbar-btn { appearance: none; border: 0; background: transparent; color: var(--lp-screen-muted); padding: 6px 4px 4px; display: inline-flex; align-items: center; justify-content: center; gap: 5px; font: inherit; font-size: 11.5px; font-weight: 600; cursor: pointer; }
    .lw-tabbar-btn.is-active { color: var(--rose); }
    .lw-tabbar-badge { min-width: 16px; height: 16px; padding: 0 4px; border-radius: 999px; background: #ff3b30; color: #fff; font-size: 9.5px; font-weight: 700; display: inline-grid; place-items: center; }
    .lw-home-bar { appearance: none; border: 0; background: var(--lp-tabbar-bg); height: 16px; width: 100%; display: flex; align-items: center; justify-content: center; cursor: pointer; flex: none; }
    .lw-home-bar i { display: block; width: 92px; height: 4px; border-radius: 999px; background: var(--lp-home-bar); }

    .lw-foot {
      padding: 6px 12px;
      border-top: 1px solid var(--border-soft);
      background: var(--bg-sub);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      font-size: 10.5px;
      color: var(--ink-3);
      flex-wrap: wrap;
    }

    @container (max-width: 340px) {
      .lw-cycle-legend { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .lw-ov-loc { grid-template-columns: 1fr; }
      .lw-tab-btn { font-size: 10.5px; }
    }

    /* 正文就地内嵌手机消息卡（微信 / 朋友圈 + 纯文字拍立得） */
    .dsh-tavern-plugin-media[data-owner="linwei-mvu-controller"] {
      margin: 8px 0;
      padding: 0;
      max-width: 100%;
      text-align: left;
      background: transparent;
      border: 0;
      box-shadow: none;
    }
    .lw-inline-card {
      --lp-photo-frame-bg: linear-gradient(180deg, #fffdf9 0%, #f6efe7 100%);
      --lp-photo-frame-border: rgba(180, 142, 114, 0.28);
      --lp-photo-frame-shadow: 0 2px 8px rgba(30, 20, 12, 0.08);
      --lp-photo-canvas-bg: linear-gradient(145deg, rgba(255, 245, 238, 0.92), rgba(244, 240, 252, 0.88));
      --lp-photo-canvas-border: rgba(180, 142, 114, 0.24);
      --lp-photo-corner: rgba(180, 130, 110, 0.55);
      --lp-photo-tag-bg: rgba(255, 255, 255, 0.82);
      --lp-photo-ink: #3c2f2f;
      --lp-photo-meta: #7c6760;
      box-sizing: border-box;
      width: 100%;
      max-width: 560px;
      padding: 9px 12px 10px;
      border-radius: 12px;
      border: 1px solid color-mix(in srgb, currentColor 14%, transparent);
      border-left: 3px solid #8b7ae8;
      background: color-mix(in srgb, currentColor 4%, transparent);
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-family: inherit;
    }
    .lw-inline-card.lw-inline-wechat.is-linwei {
      border-color: color-mix(in srgb, #8b7ae8 24%, transparent);
      border-left-color: #8b7ae8;
      background: color-mix(in srgb, #8b7ae8 6%, transparent);
    }
    .lw-inline-card.lw-inline-moment {
      border-left-color: #ec4899;
    }
    .lw-inline-card.lw-inline-moment.is-linwei {
      border-color: color-mix(in srgb, #ec4899 24%, transparent);
      border-left-color: #ec4899;
      background: color-mix(in srgb, #ec4899 5%, transparent);
    }
    .lw-inline-card.is-player {
      border-color: color-mix(in srgb, #22c55e 28%, transparent);
      border-left-color: #22c55e;
      background: color-mix(in srgb, #22c55e 8%, transparent);
    }
    .lw-inline-card.is-streaming {
      border-style: dashed;
      border-left-style: solid;
    }
    .lw-inline-hd {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 11.5px;
      line-height: 1.3;
      opacity: 0.88;
    }
    .lw-inline-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-weight: 700;
      letter-spacing: 0.1px;
    }
    .lw-inline-badge.is-linwei {
      color: #6d5ce7;
    }
    .lw-inline-card.lw-inline-moment .lw-inline-badge.is-linwei {
      color: #d6568c;
    }
    .lw-inline-badge.is-player {
      color: #15803d;
    }
    .lw-inline-dot {
      width: 7px;
      height: 7px;
      border-radius: 999px;
      flex: none;
      background: linear-gradient(135deg, #f48fb8, #8b7ae8);
    }
    .lw-inline-dot.is-moment {
      background: #ec4899;
    }
    .lw-inline-dot.is-player {
      background: linear-gradient(135deg, #34c759, #1fb148);
    }
    .lw-inline-time {
      font-size: 10.5px;
      opacity: 0.72;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .lw-inline-body {
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .lw-inline-text {
      font-size: 0.96em;
      line-height: 1.65;
      white-space: pre-wrap;
      word-break: break-word;
      overflow-wrap: anywhere;
    }
    .lw-inline-quote {
      font-size: 0.86em;
      line-height: 1.5;
      opacity: 0.76;
      padding-left: 8px;
      border-left: 2px solid color-mix(in srgb, currentColor 20%, transparent);
      white-space: pre-wrap;
      word-break: break-word;
      overflow-wrap: anywhere;
    }
    .lw-inline-loc {
      font-size: 11px;
      opacity: 0.74;
    }
    .lw-inline-polaroid {
      max-width: 340px;
    }
    @media (prefers-color-scheme: dark) {
      .lw-inline-card {
    --lp-photo-frame-bg: linear-gradient(180deg, #272226 0%, #1e1a1e 100%);
    --lp-photo-frame-border: rgba(244, 180, 198, 0.22);
    --lp-photo-frame-shadow: 0 2px 10px rgba(0, 0, 0, 0.34);
    --lp-photo-canvas-bg: linear-gradient(145deg, rgba(48, 38, 46, 0.92), rgba(34, 34, 48, 0.9));
    --lp-photo-canvas-border: rgba(244, 180, 198, 0.18);
    --lp-photo-corner: rgba(244, 180, 198, 0.48);
    --lp-photo-tag-bg: rgba(20, 18, 24, 0.72);
    --lp-photo-ink: #f3e8ee;
    --lp-photo-meta: #bcaab5;
      }
      .lw-inline-badge.is-linwei { color: #c4b5fd; }
      .lw-inline-card.lw-inline-moment .lw-inline-badge.is-linwei { color: #f9a8d4; }
      .lw-inline-badge.is-player { color: #6ee7b7; }
    }
    :is(.dark, [data-theme="dark"], [data-color-scheme="dark"]) .lw-inline-card {
      --lp-photo-frame-bg: linear-gradient(180deg, #272226 0%, #1e1a1e 100%);
      --lp-photo-frame-border: rgba(244, 180, 198, 0.22);
      --lp-photo-frame-shadow: 0 2px 10px rgba(0, 0, 0, 0.34);
      --lp-photo-canvas-bg: linear-gradient(145deg, rgba(48, 38, 46, 0.92), rgba(34, 34, 48, 0.9));
      --lp-photo-canvas-border: rgba(244, 180, 198, 0.18);
      --lp-photo-corner: rgba(244, 180, 198, 0.48);
      --lp-photo-tag-bg: rgba(20, 18, 24, 0.72);
      --lp-photo-ink: #f3e8ee;
      --lp-photo-meta: #bcaab5;
    }
    :is(.dark, [data-theme="dark"], [data-color-scheme="dark"]) .lw-inline-badge.is-linwei { color: #c4b5fd; }
    :is(.dark, [data-theme="dark"], [data-color-scheme="dark"]) .lw-inline-card.lw-inline-moment .lw-inline-badge.is-linwei { color: #f9a8d4; }
    :is(.dark, [data-theme="dark"], [data-color-scheme="dark"]) .lw-inline-badge.is-player { color: #6ee7b7; }
    `

    function ensureStyles() {
      if (typeof document === 'undefined') return
      if (document.getElementById(STYLE_ID)) return
      const el = document.createElement('style')
      el.id = STYLE_ID
      el.textContent = UNIFIED_CSS
      document.head.appendChild(el)
    }

    // --- module: ui/helpers.js ---
    // 《同居女友（林微）· MVU》客户端常量、格式化工具、共享小组件与候选项缓存

    const PLUGIN = 'linwei-mvu-controller'
    const VIEW_ID = 'linwei-status-bar'
    const MEDIA_WECHAT_KIND = `${PLUGIN}/wechat`
    const MEDIA_MOMENT_KIND = `${PLUGIN}/moment`

    const HOME_ROOMS = ['客厅沙发', '客厅画架', '开放厨房', '我的卧室', '林微卧室', '洗手间', '浴室']
    const OUT_ROOMS = ['街角咖啡馆', '街区商店', '公司', '晚风游乐场']
    const STAGES = [
      { idx: 1, name: '陌生合租', cap: 25 },
      { idx: 2, name: '渐渐熟络', cap: 55 },
      { idx: 3, name: '心照不宣', cap: 80 },
      { idx: 4, name: '正式恋爱', cap: 100 },
    ]
    const CYCLE_PHASES = [
      { name: '生理期', days: 'D1-5', color: '#f87171' },
      { name: '卵泡期', days: 'D6-13', color: '#34d399' },
      { name: '排卵期', days: 'D14-16', color: '#f472b6' },
      { name: '黄体期', days: 'D17-24', color: '#60a5fa' },
      { name: '经前敏感', days: 'D25-28', color: '#fbbf24' },
    ]
    const QUICK_EMOJIS = ['😊', '😳', '😂', '🥺', '🍵', '🎨', '❤️', '🙏']

    function call(ui, action, args) {
      if (!ui || typeof ui.callHost !== 'function') {
        return Promise.reject(new Error('宿主未提供 callHost 接口'))
      }
      return ui.callHost(`${PLUGIN}/${action}`, args || {})
    }

    async function sendToMainChat(ui, gameId, text) {
      if (!ui || !gameId || !text) return
      if (typeof ui.submitInput === 'function') {
        try {
          await ui.submitInput({ gameId, text })
          return
        } catch {}
      }
      if (typeof ui.setInput === 'function') {
        try {
          ui.setInput({ gameId, text })
        } catch {}
      }
    }

    const str = (v, fallback) => (v === undefined || v === null || v === '' ? (fallback || '—') : String(v))

    function parseMinutes(clockText) {
      const m = /^(\d{1,2}):(\d{2})$/.exec(String(clockText || '').trim())
      if (!m) return 12 * 60
      return Math.max(0, Math.min(23, Number(m[1]))) * 60 + Math.max(0, Math.min(59, Number(m[2])))
    }

    function getStageTasks(stageIndex, tasks, currentDay) {
      const t = tasks || {}
      const idx = Number(stageIndex) || 1
      const dayNum = Math.max(1, Math.floor(Number(currentDay) || 1))
      if (idx === 1) {
        return [
          { label: '好感达标（≥25）', done: Boolean(t.好感达标), kind: 'code' },
          { label: `同居满 2 天（当前第 ${dayNum} 天）`, done: dayNum >= 2, kind: 'code' },
          { label: '破冰谈心', done: Boolean(t.破冰谈心), kind: 'llm' },
        ]
      }
      if (idx === 2) {
        return [
          { label: '好感达标（≥55）', done: Boolean(t.好感达标), kind: 'code' },
          { label: `同居满 4 天（当前第 ${dayNum} 天）`, done: dayNum >= 4, kind: 'code' },
          { label: '咖啡馆偶遇或约会', done: Boolean(t.咖啡馆偶遇或约会), kind: 'code' },
          { label: '真诚安抚烦恼', done: Boolean(t.真诚安抚烦恼), kind: 'llm' },
        ]
      }
      if (idx === 3) {
        return [
          { label: '好感达标（≥80）', done: Boolean(t.好感达标), kind: 'code' },
          { label: `同居满 7 天（当前第 ${dayNum} 天）`, done: dayNum >= 7, kind: 'code' },
          { label: '正式告白回应', done: Boolean(t.正式告白回应), kind: 'llm' },
        ]
      }
      return [{ label: '已进入正式恋爱自由日常', done: true, kind: 'code' }]
    }

    function parseScheduleRows(summaryText, clockText) {
      const nowMin = parseMinutes(clockText)
      const parts = String(summaryText || '').split(/[；;]/).map(s => s.trim()).filter(Boolean)
      let activeLabel = '当前时段'
      const rows = parts.map((part, idx) => {
        const rangeMatch = /^(\d{1,2}:\d{2})\s*[-–—~]\s*(\d{1,2}:\d{2})\s+(.+)$/.exec(part)
        const afterMatch = /^(\d{1,2}:\d{2})后\s+(.+)$/.exec(part)
        let timeText = '全天'
        let desc = part
        let isNow = false
        if (rangeMatch) {
          timeText = `${rangeMatch[1]}-${rangeMatch[2]}`
          desc = rangeMatch[3]
          isNow = nowMin >= parseMinutes(rangeMatch[1]) && nowMin < parseMinutes(rangeMatch[2])
        } else if (afterMatch) {
          timeText = `${afterMatch[1]}后`
          desc = afterMatch[2]
          isNow = nowMin >= parseMinutes(afterMatch[1]) || nowMin < 7 * 60
        }
        if (isNow) activeLabel = timeText
        return { key: `s${idx}`, timeText, desc, isNow }
      })
      return { rows, activeLabel }
    }

    function getCycleSensationText(cyclePhase, legacySensation) {
      if (legacySensation && legacySensation !== '—') return String(legacySensation)
      if (cyclePhase === '生理期') return '小腹微凉有点怕冷，偏爱热饮与安静陪伴'
      if (cyclePhase === '经前敏感') return '情绪略微脆弱，更需要温柔倾听'
      return '平稳'
    }

    function presenceMeta(context) {
      const reason = context?.unavailableReason || ''
      if (reason === '洗浴中') return { label: '洗浴中', cls: 'is-bath' }
      if (reason === '已入睡') return { label: '已入睡', cls: 'is-sleep' }
      return { label: '在线', cls: 'is-online' }
    }

    function SignalIcon() {
      return h('svg', { width: 13, height: 10, viewBox: '0 0 13 10', 'aria-hidden': true },
        h('rect', { x: 0, y: 7, width: 2.2, height: 3, rx: 0.6, fill: 'currentColor' }),
        h('rect', { x: 3.4, y: 5, width: 2.2, height: 5, rx: 0.6, fill: 'currentColor' }),
        h('rect', { x: 6.8, y: 2.5, width: 2.2, height: 7.5, rx: 0.6, fill: 'currentColor' }),
        h('rect', { x: 10.2, y: 0.5, width: 2.2, height: 9.5, rx: 0.6, fill: 'currentColor', opacity: 0.45 }))
    }

    function BatteryIcon() {
      return h('svg', { width: 18, height: 10, viewBox: '0 0 18 10', 'aria-hidden': true },
        h('rect', { x: 0.6, y: 1, width: 14.5, height: 8, rx: 2, fill: 'none', stroke: 'currentColor', strokeWidth: 1.1 }),
        h('rect', { x: 2.2, y: 2.6, width: 10.2, height: 4.8, rx: 1, fill: 'currentColor' }),
        h('rect', { x: 16, y: 3.2, width: 1.4, height: 3.6, rx: 0.6, fill: 'currentColor', opacity: 0.7 }))
    }

    function CameraGlyph() {
      return h('svg', { width: 11, height: 10, viewBox: '0 0 14 12', fill: 'none', 'aria-hidden': true },
        h('path', {
          d: 'M1.5 3.4C1.5 2.74 2.04 2.2 2.7 2.2H4.1L4.9 1.2H9.1L9.9 2.2H11.3C11.96 2.2 12.5 2.74 12.5 3.4V9.6C12.5 10.26 11.96 10.8 11.3 10.8H2.7C2.04 10.8 1.5 10.26 1.5 9.6V3.4Z',
          stroke: 'currentColor',
          strokeWidth: 1.15,
          strokeLinejoin: 'round',
        }),
        h('circle', { cx: 7, cy: 6.5, r: 2.1, stroke: 'currentColor', strokeWidth: 1.15 }))
    }

    function PolaroidPhotoCard({ photo, gameTime, location, variant }) {
      const desc = String(photo || '').trim()
      if (!desc) return null
      const tagLabel = variant === 'moment' ? '📷 随手拍' : '📷 实拍'
      return h('div', { className: 'lw-polaroid', role: 'figure', 'aria-label': `文字照片：${desc}` },
        h('div', { className: 'lw-polaroid-frame' },
          h('span', { className: 'lw-vf-c tl', 'aria-hidden': true }),
          h('span', { className: 'lw-vf-c tr', 'aria-hidden': true }),
          h('span', { className: 'lw-vf-c bl', 'aria-hidden': true }),
          h('span', { className: 'lw-vf-c br', 'aria-hidden': true }),
          h('div', { className: 'lw-polaroid-top' },
            h('span', { className: 'lw-polaroid-tag' }, h(CameraGlyph), h('span', null, tagLabel)),
            h('span', { className: 'lw-polaroid-film' }, '35mm')),
          h('div', { className: 'lw-polaroid-desc' }, desc)),
        h('div', { className: 'lw-polaroid-chin' },
          h('span', { className: 'lw-polaroid-loc' }, location ? `📍 ${location}` : 'INSTANT · FILM'),
          h('span', null, gameTime || '')))
    }

    function TaskList({ list }) {
      return h('div', { className: 'lw-task-list' },
        list.map((item, i) => h('div', { key: `t${i}`, className: 'lw-task-row ' + (item.done ? 'done' : 'todo') },
          h('span', { className: 'lw-task-left' },
            h('span', { className: 'lw-task-check' }, item.done ? '[✓]' : '[ ]'),
            h('span', { className: 'lw-task-label' }, item.label)),
          h('span', { className: 'lw-task-kind ' + (item.kind === 'code' ? 'lw-kind-code' : 'lw-kind-llm') },
            item.kind === 'code' ? '程序硬任务' : '剧情软任务'))))
    }

    function RoomGrid({ rooms, heroLoc, linweiLoc }) {
      const list = rooms.slice()
      if (rooms === OUT_ROOMS) {
        if (heroLoc && !HOME_ROOMS.includes(heroLoc) && !list.includes(heroLoc)) list.push(heroLoc)
        if (linweiLoc && !HOME_ROOMS.includes(linweiLoc) && !list.includes(linweiLoc)) list.push(linweiLoc)
      }
      return h('div', { className: 'lw-room-grid' },
        list.map(room => {
          const isMe = heroLoc === room
          const isHer = linweiLoc === room
          const cls = isMe && isHer ? ' has-both' : isHer ? ' has-linwei' : isMe ? ' has-hero' : ''
          return h('div', { key: room, className: 'lw-room-cell' + cls },
            h('div', { className: 'lw-room-title' }, room),
            h('div', { className: 'lw-room-tags' },
              isMe ? h('span', { className: 'lw-rtag lw-rtag-me' }, '陈言') : null,
              isHer ? h('span', { className: 'lw-rtag lw-rtag-her' }, '林微') : null,
              !isMe && !isHer ? h('span', { className: 'lw-rtag lw-rtag-idle' }, '空闲') : null))
        }))
    }

    function OutfitTags({ text }) {
      const pieces = String(text || '').split(/[·、，,\/]/).map(s => s.trim()).filter(Boolean)
      const list = pieces.length ? pieces : ['未记录衣着']
      return h('div', { className: 'lw-outfit-tags' },
        list.map((piece, i) => h('span', { key: `o${i}`, className: 'lw-otag' }, piece)))
    }

    function parseApptClockMins(clockText) {
      const m = /^(\d{1,2}):(\d{2})$/.exec(String(clockText || '').trim())
      if (!m) return 12 * 60
      return Math.max(0, Math.min(23, Number(m[1]))) * 60 + Math.max(0, Math.min(59, Number(m[2])))
    }

    function computeAppointmentTiming(item, nowDay, nowClock) {
      if (item?.status === 'completed') {
        return { status: 'completed', diffMinutes: 0, label: '已完成' }
      }
      const targetDay = Math.max(1, Math.floor(Number(item?.day) || 1))
      const curDay = Math.max(1, Math.floor(Number(nowDay) || 1))
      const diff = (targetDay - 1) * 1440 + parseApptClockMins(item?.time) - ((curDay - 1) * 1440 + parseApptClockMins(nowClock))
      if (diff > 30) return { status: 'upcoming', diffMinutes: diff, label: '待办' }
      if (diff > 0) return { status: 'approaching', diffMinutes: diff, label: '即将到点' }
      if (diff >= -60) return { status: 'due', diffMinutes: diff, label: '已到点' }
      return { status: 'overdue', diffMinutes: diff, label: '已超时' }
    }

    function renderScheduleItemRow(item, idx, nowDay, nowClock) {
      const timing = computeAppointmentTiming(item, nowDay, nowClock)
      const st = timing.status || 'upcoming'
      const isRoutine = item?.source === 'routine' || String(item?.id || '').startsWith('rt_')
      const srcLabel = isRoutine ? '日常' : '约定'
      const srcCls = isRoutine ? 'is-routine' : 'is-appointment'
      return h('li', { key: item.id || `sch_${idx}`, className: `lw-appt-item is-${st}` },
        h('div', { className: 'lw-appt-row' },
          h('span', { className: 'lw-appt-time' }, `第 ${item.day} 天 ${item.time}`),
          h('span', { className: 'lw-appt-badges' },
            h('span', { className: `lw-appt-src ${srcCls}` }, srcLabel),
            h('span', { className: `lw-appt-badge is-${st}` }, timing.label))),
        h('div', { className: 'lw-appt-title' }, String(item.title || '')),
        item.location ? h('div', { className: 'lw-appt-loc' }, `📍 ${item.location}`) : null)
    }

    function AppointmentList({ list, completedList, nowDay, nowClock }) {
      const items = Array.isArray(list) ? list.filter(Boolean) : []
      const completed = Array.isArray(completedList) ? completedList.filter(Boolean) : []
      if (items.length === 0 && completed.length === 0) {
        return h('div', { className: 'lw-appt-empty' }, '暂无日程与约定')
      }
      return h(React.Fragment, null,
        items.length === 0
          ? h('div', { className: 'lw-appt-empty' }, '当前暂无待办日程与约定')
          : h('ul', { className: 'lw-appt-list' },
              items.map((item, idx) => renderScheduleItemRow(item, idx, nowDay, nowClock))),
        completed.length > 0
          ? h('details', { className: 'lw-appt-done-details' },
              h('summary', { className: 'lw-appt-done-summary' },
                h('span', null, `已完成（${completed.length} 项）`),
                h('span', { className: 'lw-card-sub' }, '展开 / 收起')),
              h('ul', { className: 'lw-appt-list lw-appt-done-list' },
                completed.map((item, idx) => renderScheduleItemRow(item, idx, nowDay, nowClock))))
          : null)
    }

    const WECHAT_CAND_CACHE_MAX = 30
    const wechatCandidateCache = new Map()

    function buildWechatCandidateCacheKey({ gameId, turn, textVersion, messagesLength } = {}) {
      const g = String(gameId || '')
      const t = Number.isFinite(Number(turn)) ? Math.floor(Number(turn)) : 0
      const v = String(textVersion || '')
      const m = Math.max(0, Math.floor(Number(messagesLength) || 0))
      return `${g}::${t}::${v}::${m}`
    }

    function readWechatCandidateCache(key) {
      if (!key) return null
      const entry = wechatCandidateCache.get(key)
      if (!entry || !Array.isArray(entry.candidates) || entry.candidates.length === 0) return null
      return entry
    }

    function writeWechatCandidateCache(key, entry) {
      if (!key) return
      if (!entry || !Array.isArray(entry.candidates) || entry.candidates.length === 0) {
        wechatCandidateCache.delete(key)
        return
      }
      if (wechatCandidateCache.has(key)) wechatCandidateCache.delete(key)
      wechatCandidateCache.set(key, {
        candidates: entry.candidates,
        open: Boolean(entry.open),
        selectedIdx: Number.isInteger(entry.selectedIdx) ? entry.selectedIdx : -1,
      })
      while (wechatCandidateCache.size > WECHAT_CAND_CACHE_MAX) {
        const oldest = wechatCandidateCache.keys().next().value
        if (oldest === undefined) break
        wechatCandidateCache.delete(oldest)
      }
    }

    function clearWechatCandidateCache(key) {
      if (key === undefined) wechatCandidateCache.clear()
      else wechatCandidateCache.delete(key)
    }

    const CHAT_TEXTAREA_MAX_HEIGHT = 92
    const CMT_TEXTAREA_MAX_HEIGHT = 76

    function syncTextareaHeight(el, maxHeight = CHAT_TEXTAREA_MAX_HEIGHT) {
      if (!el || !el.style) return
      el.style.height = 'auto'
      const scrollH = Number(el.scrollHeight) || 0
      if (scrollH > 0) {
        const nextH = Math.min(maxHeight, scrollH)
        el.style.height = `${nextH}px`
        el.style.overflowY = scrollH > maxHeight ? 'auto' : 'hidden'
      } else {
        el.style.height = ''
        el.style.overflowY = 'hidden'
      }
    }

    // --- module: ui/status-tabs.js ---
    // 《同居女友（林微）· MVU》状态栏 4 个信息页签渲染器（概览 / 时空作息 / 关系周期 / 记忆穿搭）

    function renderOverviewTab({
      ext,
      day,
      clock,
      heroLoc,
      linweiLoc,
      presence,
      tasks,
      doneCount,
      pendingAppointments,
      completedAppointments,
      apptText,
    }) {
      return h(React.Fragment, null,
        h('div', { className: 'lw-card' },
          h('div', { className: 'lw-card-hd' },
            h('span', null, '空间与在场'),
            h('span', { className: 'lw-card-sub' }, presence === '同处一室' ? '同处一室 · 可当面互动' : `${presence} · 非同室`)),
          h('div', { className: 'lw-ov-loc' },
            h('div', { className: 'lw-loc-box' },
              h('span', { className: 'lw-loc-who' }, '陈言（你）'),
              h('span', { className: 'lw-loc-name' }, heroLoc)),
            h('div', { className: 'lw-loc-box' },
              h('span', { className: 'lw-loc-who' }, '林微'),
              h('span', { className: 'lw-loc-name' }, linweiLoc)))),

        h('div', { className: 'lw-card' },
          h('div', { className: 'lw-card-hd' },
            h('span', null, '当前阶段任务'),
            h('span', { className: 'lw-card-sub' }, `${doneCount}/${tasks.length} 已达成`)),
          h(TaskList, { list: tasks })),

        h('div', { className: 'lw-card' },
          h('div', { className: 'lw-card-hd' },
            h('span', null, '📅 日程与约定'),
            h('span', { className: 'lw-card-sub' }, pendingAppointments.length > 0 ? `${pendingAppointments.length} 项待办` : '暂无待办')),
          h(AppointmentList, {
            list: pendingAppointments,
            completedList: completedAppointments,
            nowDay: Number(day) || 1,
            nowClock: clock,
          }),
          h(OutfitTags, { text: ext.当前衣着简述 }),
          apptText && pendingAppointments.length === 0 ? h('div', { className: 'lw-appt-box has-appt' }, `备忘约定：${apptText}`) : null))
    }

    function renderSpaceTab({
      day,
      clock,
      heroLoc,
      linweiLoc,
      presence,
      pendingAppointments,
      completedAppointments,
      schedRows,
      activeLabel,
    }) {
      const hasUnifiedSchedule = pendingAppointments.length > 0 || completedAppointments.length > 0
      return h(React.Fragment, null,
        h('div', { className: 'lw-card' },
          h('div', { className: 'lw-card-hd' },
            h('span', null, '公寓与街区位置指示'),
            h('span', { className: 'lw-card-sub' }, presence)),
          h('div', { className: 'lw-zone-label' }, '公寓室内'),
          h(RoomGrid, { rooms: HOME_ROOMS, heroLoc, linweiLoc }),
          h('div', { className: 'lw-zone-label' }, '城市室外'),
          h(RoomGrid, { rooms: OUT_ROOMS, heroLoc, linweiLoc })),

        hasUnifiedSchedule || schedRows.length === 0
          ? h('div', { className: 'lw-card' },
              h('div', { className: 'lw-card-hd' },
                h('span', null, '📅 日程与约定时间轴'),
                h('span', { className: 'lw-card-sub' }, pendingAppointments.length > 0 ? `${pendingAppointments.length} 项待办` : `第 ${day} 天 ${clock}`)),
              h(AppointmentList, {
                list: pendingAppointments,
                completedList: completedAppointments,
                nowDay: Number(day) || 1,
                nowClock: clock,
              }))
          : h('div', { className: 'lw-card' },
              h('div', { className: 'lw-card-hd' },
                h('span', null, '今日作息时间轴'),
                h('span', { className: 'lw-card-sub' }, `当前时段 ${activeLabel}`)),
              h('div', { className: 'lw-sched-list' },
                schedRows.map(r => h('div', { key: r.key, className: 'lw-sched-row' + (r.isNow ? ' now' : '') },
                  h('span', { className: 'lw-sched-time' }, r.timeText),
                  h('span', null, r.desc))))))
    }

    function renderRelationTab({ stageIdx, cap, tasks, cyclePhase, cycleDay, sensation, quietSensation }) {
      return h(React.Fragment, null,
        h('div', { className: 'lw-card' },
          h('div', { className: 'lw-card-hd' },
            h('span', null, '四阶段关系进程'),
            h('span', { className: 'lw-card-sub' }, `当前上限 ${cap} / 100`)),
          h('div', { className: 'lw-stage-track' },
            STAGES.map(st => {
              const cls = st.idx < stageIdx ? 'done' : st.idx === stageIdx ? 'current' : 'locked'
              return h('div', { key: st.idx, className: `lw-stage-node ${cls}` },
                h('div', { className: 'lw-stage-idx' }, `${st.idx < stageIdx ? '✓ ' : ''}阶段 ${st.idx}`),
                h('div', { className: 'lw-stage-name' }, st.name),
                h('div', { className: 'lw-stage-cap' }, `上限 ${st.cap}`))
            })),
          h(TaskList, { list: tasks })),

        h('div', { className: 'lw-card' },
          h('div', { className: 'lw-card-hd' },
            h('span', null, '28 天生理周期'),
            h('span', { className: 'lw-card-sub' }, `${cyclePhase} · 第 ${cycleDay}/28 天`)),
          h('div', { className: 'lw-cycle-legend' },
            CYCLE_PHASES.map(p => {
              const active = p.name === cyclePhase
              return h('div', {
                key: p.name,
                className: 'lw-cycle-item' + (active ? ' active' : ''),
                style: { '--phase-color': p.color },
              },
                h('span', null, p.name),
                h('span', { className: 'lw-cycle-days' }, p.days),
                active ? h('span', { className: 'lw-cycle-badge' }, `当前 · 第 ${cycleDay} 天`) : null)
            })),
          h('div', { className: 'lw-cycle-note' + (quietSensation ? ' quiet' : '') },
            quietSensation ? '当前处于平稳期，作息与状态如常。' : `体感提示：${sensation}`)))
    }

    function renderMemoryTab({ day, clock, ext, pendingAppointments, completedAppointments, apptText, memories }) {
      return h(React.Fragment, null,
        h('div', { className: 'lw-card' },
          h('div', { className: 'lw-card-hd' },
            h('span', null, '📅 日程与约定'),
            h('span', { className: 'lw-card-sub' }, pendingAppointments.length > 0 ? `${pendingAppointments.length} 项待办` : `第 ${day} 天 ${clock}`)),
          h(AppointmentList, {
            list: pendingAppointments,
            completedList: completedAppointments,
            nowDay: Number(day) || 1,
            nowClock: clock,
          })),

        h('div', { className: 'lw-card' },
          h('div', { className: 'lw-card-hd' },
            h('span', null, '当前衣着'),
            h('span', { className: 'lw-card-sub' }, '跨日自动换装 / 剧情覆写')),
          h(OutfitTags, { text: ext.当前衣着简述 }),
          apptText && pendingAppointments.length === 0
            ? h('div', { className: 'lw-appt-box has-appt' }, `备忘约定：${apptText}`)
            : null),

        h('div', { className: 'lw-card' },
          h('details', { className: 'lw-mem-details', open: true },
            h('summary', null,
              h('span', null, '关键记忆时间线'),
              h('span', { className: 'lw-card-sub' }, `${memories.length} 条`)),
            h('ul', { className: 'lw-mem-list' },
              memories.length === 0
                ? h('li', { className: 'lw-mem-item' }, '暂无关键记忆记录。')
                : memories.map((item, i) => h('li', { key: `m${i}`, className: 'lw-mem-item' }, String(item)))))))
    }

    // --- module: ui/phone-wechat.js ---
    // 《同居女友（林微）· MVU》随身手机：微信聊天、+ 抽屉、相册、候选项胶囊与自适应输入框

    function renderPhoneWechatView({
      status,
      context,
      notice,
      setNotice,
      listRef,
      messages,
      isLatest,
      candOpen,
      candLoading,
      candError,
      candidates,
      selectedCandIdx,
      hasCandidates,
      busy,
      chatDraft,
      setChatDraft,
      chatPhoto,
      setChatPhoto,
      chatInputRef,
      plusView,
      setPlusView,
      snapDraft,
      setSnapDraft,
      album,
      selectedAlbumId,
      setSelectedAlbumId,
      selectedAlbumItem,
      handleGenerateCandidates,
      setCandidateOpenState,
      handleToggleCandidates,
      handlePickCandidate,
      sendWechatPayload,
      handleSendWechat,
      handleAlbumSnapOnly,
    }) {
      return h('div', { className: 'lw-phone-body' },
        h('div', { className: 'lw-appbar' },
          h('div', { className: 'lw-appbar-title' },
            h('span', null, '林微'),
            h('span', { className: `lw-presence-pill ${status.cls}` }, h('span', { className: 'lw-dot' }), status.label)),
          h('span', { style: { fontSize: 10.5, opacity: 0.62 } }, `第${context.day || 1}天`)),

        notice
          ? h('div', { className: `lw-banner is-${notice.type}`, role: notice.type === 'err' ? 'alert' : 'status' },
              h('span', null, notice.text),
              h('button', { type: 'button', className: 'lw-banner-x', onClick: () => setNotice(null) }, '×'))
          : null,

        h('div', { className: 'lw-chat-list', ref: listRef },
          messages.length === 0
            ? h('div', { className: 'lw-empty' },
                '还没有微信聊天记录。',
                h('br'),
                context.unavailableReason
                  ? `林微此刻${context.unavailableReason}，消息会先留作未读（0 Token）。`
                  : '发一条微信，会在主对话里自然触发林微回复。')
            : messages.map(msg => {
                const self = msg.sender === 'chenyan'
                const hasPhoto = Boolean(msg.photo && String(msg.photo).trim())
                const hasText = Boolean((msg.text && String(msg.text).trim()) || msg.emoji)
                const unreadTag = self
                  ? (msg.status === 'unread' ? (msg.heldReason ? `未读·${msg.heldReason}` : '未读') : '已读')
                  : ''
                return h('div', { key: msg.id, className: 'lw-msg-row ' + (self ? 'is-self' : 'is-other') },
                  h('span', { className: 'lw-avatar ' + (self ? 'is-chenyan' : 'is-linwei') }, self ? '陈' : '微'),
                  h('div', { className: 'lw-msg-col' + (hasPhoto ? ' has-photo' : '') },
                    hasPhoto ? h(PolaroidPhotoCard, { photo: msg.photo, gameTime: msg.gameTime, variant: 'wechat' }) : null,
                    hasText ? h('div', { className: 'lw-bubble' }, msg.text, msg.emoji ? ` ${msg.emoji}` : '') : null,
                    h('div', { className: 'lw-msg-foot' },
                      h('span', null, msg.gameTime),
                      unreadTag ? h('span', { className: msg.status === 'unread' ? 'lw-unread-tag' : '' }, unreadTag) : null)))
              })),

        isLatest
          ? h(React.Fragment, null,
              candOpen
                ? h('div', { className: 'lw-cand-panel', role: 'region', 'aria-label': '微信候选项' },
                    h('div', { className: 'lw-cand-head' },
                      h('span', null, candLoading ? '✨ 正在生成微信候选项…' : '✨ 微信候选项（点击填入）'),
                      h('div', { className: 'lw-cand-ops' },
                        h('button', {
                          type: 'button',
                          className: 'lw-cand-mini-btn',
                          disabled: candLoading || busy,
                          onClick: handleGenerateCandidates,
                        }, '↻ 重新生成'),
                        h('button', {
                          type: 'button',
                          className: 'lw-cand-mini-btn',
                          onClick: () => setCandidateOpenState(false),
                        }, '收起'))),
                    candLoading
                      ? h('div', { className: 'lw-cand-state' }, '结合当前剧情与最近微信生成中…')
                      : candError
                        ? h('div', { className: 'lw-cand-state is-err' }, candError)
                        : h('div', { className: 'lw-cand-list' },
                            candidates.map((cand, idx) => h('div', { key: `cand-${idx}`, className: 'lw-cand-row' },
                              h('button', {
                                type: 'button',
                                className: 'lw-cand-pill' + (selectedCandIdx === idx ? ' is-selected' : ''),
                                disabled: busy,
                                title: '点击填入微信输入框',
                                onClick: () => handlePickCandidate(cand, idx),
                              },
                                cand.label ? h('span', { className: 'lw-cand-label' }, cand.label) : null,
                                h('span', { className: 'lw-cand-text' }, cand.text)),
                              h('button', {
                                type: 'button',
                                className: 'lw-cand-send',
                                disabled: busy,
                                title: '直接发送这条微信',
                                onClick: () => sendWechatPayload(cand.text, chatPhoto),
                              }, '↑')))))
                : null,
              h('div', { className: 'lw-emoji-bar' },
                h('div', { className: 'lw-emoji-strip' },
                  QUICK_EMOJIS.map(em => h('button', {
                    key: em, type: 'button', className: 'lw-emoji-btn', disabled: busy,
                    onClick: () => setChatDraft(prev => prev + em),
                  }, em))),
                h('button', {
                  type: 'button',
                  className: 'lw-cand-trigger' + (candOpen ? ' is-open' : '') + (hasCandidates ? ' has-cached' : ''),
                  disabled: busy || candLoading,
                  title: hasCandidates
                    ? (candOpen ? '收起已生成的微信候选项' : '展开已生成的微信候选项（不重新生成）')
                    : '结合当前剧情与微信记录生成 3 条口语回复',
                  onClick: handleToggleCandidates,
                }, candLoading
                  ? '✨ 生成中…'
                  : hasCandidates
                    ? `✨ 候选项 (${candidates.length}) ${candOpen ? '▴' : '▾'}`
                    : '✨ 生成候选项')),
              chatPhoto.trim()
                ? h('div', { className: 'lw-photo-chip' },
                    h('span', { className: 'lw-photo-chip-txt' }, `📷 已选照片：${chatPhoto.trim()}`),
                    h('button', {
                      type: 'button', className: 'lw-photo-clear', title: '移除已选照片',
                      onClick: () => setChatPhoto(''),
                    }, '×'))
                : null,
              h('div', { className: 'lw-composer' },
                h('textarea', {
                  ref: chatInputRef,
                  rows: 1,
                  className: 'lw-chat-textarea',
                  placeholder: context.unavailableReason
                    ? `林微${context.unavailableReason}（发后留作未读）…`
                    : (chatPhoto.trim() ? '配一句文字（可选，直接点 ↑ 发图）…' : '发微信给林微…'),
                  value: chatDraft, disabled: busy,
                  onChange: e => {
                    setChatDraft(e.target.value)
                    syncTextareaHeight(e.target, CHAT_TEXTAREA_MAX_HEIGHT)
                  },
                  onKeyDown: e => {
                    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !e.nativeEvent?.isComposing) {
                      e.preventDefault()
                      handleSendWechat()
                    }
                  },
                }),
                h('button', {
                  type: 'button',
                  className: 'lw-plus-btn' + (plusView ? ' is-open' : ''),
                  title: plusView ? '收起功能面板' : '随手拍 / 手机相册',
                  disabled: busy,
                  onClick: () => setPlusView(prev => (prev ? '' : 'menu')),
                }, '+'),
                h('button', {
                  type: 'button', className: 'lw-send-circle', title: '发送微信',
                  disabled: busy || (!chatDraft.trim() && !chatPhoto.trim()), onClick: handleSendWechat,
                }, '↑')),
              plusView
                ? h('div', { className: 'lw-plus-drawer' },
                    plusView === 'menu'
                      ? h('div', { className: 'lw-plus-grid' },
                          h('button', {
                            type: 'button', className: 'lw-plus-tile', disabled: busy,
                            onClick: () => setPlusView('snap'),
                          },
                            h('span', { className: 'lw-plus-icon' }, '📷'),
                            h('span', null, '随手拍')),
                          h('button', {
                            type: 'button', className: 'lw-plus-tile', disabled: busy,
                            onClick: () => setPlusView('album'),
                          },
                            h('span', { className: 'lw-plus-icon' },
                              '🖼️',
                              album.length > 0 ? h('span', { className: 'lw-plus-count' }, String(album.length)) : null),
                            h('span', null, '相册')))
                      : plusView === 'snap'
                        ? h(React.Fragment, null,
                            h('div', { className: 'lw-drawer-hd' },
                              h('button', {
                                type: 'button', className: 'lw-drawer-back',
                                onClick: () => setPlusView('menu'),
                              }, '‹ 📷 随手拍'),
                              h('span', null, `${context.gameTime || ''} · ${context.heroLocation || '客厅'}`)),
                            h('input', {
                              type: 'text', className: 'lw-pill-input lw-photo-input', maxLength: 200,
                              placeholder: '描述拍下的画面（如：餐桌上刚端上来的番茄牛腩面）…',
                              value: snapDraft, disabled: busy,
                              onChange: e => setSnapDraft(e.target.value),
                              onKeyDown: e => {
                                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent?.isComposing) {
                                  e.preventDefault()
                                  sendWechatPayload(chatDraft, snapDraft)
                                }
                              },
                            }),
                            h('div', { className: 'lw-snap-actions' },
                              h('button', {
                                type: 'button', className: 'lw-appbar-btn',
                                disabled: busy || !snapDraft.trim(), onClick: handleAlbumSnapOnly,
                              }, '仅存相册'),
                              h('button', {
                                type: 'button', className: 'lw-appbar-btn is-accent',
                                disabled: busy || !snapDraft.trim(),
                                onClick: () => sendWechatPayload(chatDraft, snapDraft),
                              }, '拍完直接发送')))
                        : h(React.Fragment, null,
                            h('div', { className: 'lw-drawer-hd' },
                              h('button', {
                                type: 'button', className: 'lw-drawer-back',
                                onClick: () => setPlusView('menu'),
                              }, `‹ 🖼️ 手机相册 (${album.length})`),
                              h('button', {
                                type: 'button', className: 'lw-appbar-btn',
                                onClick: () => setPlusView('snap'),
                              }, '+ 拍一张')),
                            album.length === 0
                              ? h('div', { className: 'lw-empty', style: { margin: '2px 0', padding: '10px 8px' } }, '相册还是空的，点右上角「+ 拍一张」留住眼前画面吧。')
                              : h('div', { className: 'lw-album-grid' },
                                  album.map(item => h('button', {
                                    key: item.id,
                                    type: 'button',
                                    title: item.location ? `${item.location} · ${item.time}` : item.time,
                                    className: 'lw-album-item' + (selectedAlbumId === item.id ? ' is-selected' : ''),
                                    onClick: () => setSelectedAlbumId(prev => (prev === item.id ? '' : item.id)),
                                  },
                                    h('div', { className: 'lw-album-thumb' }, item.caption),
                                    h('div', { className: 'lw-album-meta' },
                                      h('span', { className: 'lw-album-src' }, item.source === 'linwei' ? '微' : '我'),
                                      h('span', null, item.time))))),
                            selectedAlbumItem
                              ? h('div', { className: 'lw-album-bar' },
                                  h('button', {
                                    type: 'button', className: 'lw-appbar-btn', disabled: busy,
                                    onClick: () => {
                                      setChatPhoto(selectedAlbumItem.caption)
                                      setSelectedAlbumId('')
                                      setPlusView('')
                                    },
                                  }, '挂为草稿配文'),
                                  h('button', {
                                    type: 'button', className: 'lw-appbar-btn is-accent', disabled: busy,
                                    onClick: () => sendWechatPayload(chatDraft, selectedAlbumItem.caption),
                                  }, '直接发送给林微'))
                              : null))
                : null)
          : h('div', { className: 'lw-readonly-note' }, '历史轮次快照 · 请在最新轮次发送消息'))
    }

    // --- module: ui/phone-moments.js ---
    // 《同居女友（林微）· MVU》随身手机：朋友圈列表、发动态、相册选图、评论与点赞

    function renderPhoneMomentsView({
      isLatest,
      posting,
      setPosting,
      notice,
      setNotice,
      busy,
      postText,
      setPostText,
      postPhoto,
      setPostPhoto,
      postLoc,
      setPostLoc,
      postSync,
      setPostSync,
      momentAlbumOpen,
      setMomentAlbumOpen,
      album,
      moments,
      commentTarget,
      setCommentTarget,
      commentText,
      setCommentText,
      commentSync,
      setCommentSync,
      commentInputRef,
      handlePostMoment,
      handleToggleLike,
      handleCommentMoment,
    }) {
      return h('div', { className: 'lw-phone-body' },
        h('div', { className: 'lw-appbar' },
          h('div', { className: 'lw-appbar-title' }, '朋友圈'),
          isLatest
            ? h('button', {
                type: 'button', className: 'lw-appbar-btn is-accent',
                onClick: () => setPosting(v => !v),
              }, posting ? '收起' : '＋ 发动态')
            : h('span', { style: { fontSize: 10.5, opacity: 0.6 } }, '历史快照')),

        notice
          ? h('div', { className: `lw-banner is-${notice.type}`, role: notice.type === 'err' ? 'alert' : 'status' },
              h('span', null, notice.text),
              h('button', { type: 'button', className: 'lw-banner-x', onClick: () => setNotice(null) }, '×'))
          : null,

        h('div', { className: 'lw-moments-scroll' },
          h('div', { className: 'lw-cover' },
            h('div', null,
              h('div', { className: 'lw-cover-name' }, '林微'),
              h('div', { className: 'lw-cover-bio' }, '把画架摆在落地窗边，等风也等光。')),
            h('span', { className: 'lw-avatar is-linwei', style: { width: 34, height: 34, fontSize: 14, borderRadius: 10 } }, '微')),

          isLatest && posting
            ? h('div', { className: 'lw-post-box' },
                h('textarea', {
                  className: 'lw-textarea', placeholder: '记录此刻想发的朋友圈（若填了配图画面可留空）…',
                  value: postText, disabled: busy, onChange: e => setPostText(e.target.value),
                }),
                h('input', {
                  type: 'text', className: 'lw-pill-input lw-photo-input', maxLength: 200,
                  placeholder: '📷 配图画面描述（可选，≤200 字，或点下方从相册选）',
                  value: postPhoto, disabled: busy, onChange: e => setPostPhoto(e.target.value),
                }),
                h('div', { className: 'lw-album-pick-row' },
                  h('button', {
                    type: 'button', className: 'lw-appbar-btn', disabled: busy,
                    onClick: () => setMomentAlbumOpen(v => !v),
                  }, momentAlbumOpen ? '收起相册' : `🖼️ 从相册选图 (${album.length})`),
                  postPhoto.trim()
                    ? h('button', {
                        type: 'button', className: 'lw-photo-clear',
                        onClick: () => setPostPhoto(''),
                      }, '清除配图')
                    : null),
                momentAlbumOpen
                  ? (album.length === 0
                      ? h('div', { className: 'lw-empty', style: { margin: 0, padding: '8px' } }, '相册暂无照片，可先在微信「+」里随手拍，或直接上方手写画面。')
                      : h('div', { className: 'lw-album-grid is-compact' },
                          album.map(item => h('button', {
                            key: item.id,
                            type: 'button',
                            className: 'lw-album-item' + (postPhoto.trim() === item.caption ? ' is-selected' : ''),
                            onClick: () => {
                              setPostPhoto(item.caption)
                              if (!postLoc.trim() && item.location) setPostLoc(item.location)
                              setMomentAlbumOpen(false)
                            },
                          },
                            h('div', { className: 'lw-album-thumb' }, item.caption),
                            h('div', { className: 'lw-album-meta' },
                              h('span', { className: 'lw-album-src' }, item.source === 'linwei' ? '微' : '我'),
                              h('span', null, item.time))))))
                  : null,
                h('input', {
                  type: 'text', className: 'lw-pill-input', placeholder: '可选定位（如 客厅沙发 / 街角咖啡馆）',
                  value: postLoc, disabled: busy, onChange: e => setPostLoc(e.target.value),
                }),
                h('div', { className: 'lw-post-foot' },
                  h('label', { className: 'lw-check' },
                    h('input', { type: 'checkbox', checked: postSync, onChange: e => setPostSync(e.target.checked) }),
                    '同步进主对话'),
                  h('button', {
                    type: 'button', className: 'lw-appbar-btn is-accent',
                    disabled: busy || (!postText.trim() && !postPhoto.trim()), onClick: handlePostMoment,
                  }, '发布')))
            : null,

          moments.length === 0
            ? h('div', { className: 'lw-empty' }, '朋友圈暂时还没有动态。')
            : moments.map(mom => {
                const isChenyan = mom.author === 'chenyan'
                const liked = Array.isArray(mom.likes) && mom.likes.includes('陈言')
                const commenting = commentTarget === mom.id
                return h('div', { key: mom.id, className: 'lw-moment-card' },
                  h('span', { className: 'lw-avatar ' + (isChenyan ? 'is-chenyan' : 'is-linwei') }, isChenyan ? '陈' : '微'),
                  h('div', { className: 'lw-moment-main' },
                    h('div', { className: 'lw-moment-head' },
                      h('span', { className: 'lw-moment-author' + (isChenyan ? ' is-chenyan' : '') }, mom.authorName || (isChenyan ? '陈言' : '林微')),
                      h('span', { className: 'lw-moment-time' }, mom.gameTime)),
                    mom.text ? h('div', { className: 'lw-moment-text' }, mom.text) : null,
                    mom.photo ? h(PolaroidPhotoCard, { photo: mom.photo, gameTime: mom.gameTime, location: mom.location, variant: 'moment' }) : null,
                    mom.location ? h('div', { className: 'lw-moment-loc' }, `📍 ${mom.location}`) : null,
                    isLatest
                      ? h('div', { className: 'lw-moment-ops' },
                          h('button', {
                            type: 'button', className: 'lw-op-btn' + (liked ? ' is-liked' : ''),
                            disabled: busy, onClick: () => handleToggleLike(mom.id),
                          }, liked ? `♥ 已赞 (${mom.likes.length})` : `♡ 赞${mom.likes.length ? ` (${mom.likes.length})` : ''}`),
                          h('button', {
                            type: 'button', className: 'lw-op-btn', disabled: busy,
                            onClick: () => { setCommentTarget(commenting ? '' : mom.id); setCommentText('') },
                          }, commenting ? '取消' : `评论${mom.comments.length ? ` (${mom.comments.length})` : ''}`))
                      : null,
                    (mom.likes.length > 0 || mom.comments.length > 0)
                      ? h('div', { className: 'lw-social-box' },
                          mom.likes.length > 0 ? h('div', { className: 'lw-likes-line' }, `♥ ${mom.likes.join('、')}`) : null,
                          mom.comments.map(cmt => h('div', { key: cmt.id },
                            h('span', { className: 'lw-cmt-author' }, `${cmt.authorName}：`),
                            h('span', null, cmt.text),
                            h('span', { className: 'lw-cmt-time' }, cmt.gameTime))))
                      : null,
                    isLatest && commenting
                      ? h('div', { className: 'lw-cmt-form' },
                          h('div', { className: 'lw-cmt-row' },
                            h('textarea', {
                              ref: commentInputRef,
                              rows: 1,
                              className: 'lw-chat-textarea lw-cmt-textarea',
                              placeholder: '写一条评论…',
                              value: commentText, disabled: busy,
                              onChange: e => {
                                setCommentText(e.target.value)
                                syncTextareaHeight(e.target, CMT_TEXTAREA_MAX_HEIGHT)
                              },
                              onKeyDown: e => {
                                if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !e.nativeEvent?.isComposing) {
                                  e.preventDefault()
                                  handleCommentMoment(mom.id)
                                }
                              },
                            }),
                            h('button', {
                              type: 'button', className: 'lw-appbar-btn is-accent',
                              disabled: busy || !commentText.trim(), onClick: () => handleCommentMoment(mom.id),
                            }, '发')),
                          h('label', { className: 'lw-check' },
                            h('input', { type: 'checkbox', checked: commentSync, onChange: e => setCommentSync(e.target.checked) }),
                            '带入主对话互动'))
                      : null))
              })))
    }

    // --- module: ui/inline-cards.js ---
    // 《同居女友（林微）· MVU》正文就地内嵌媒体卡片（微信 / 朋友圈）

    function InlineWechatMediaCard({ item }) {
      const data = item && typeof item.data === 'object' ? item.data : {}
      const isPlayer = data.sender === 'player' || data.sender === 'chenyan'
      const senderKey = isPlayer ? 'player' : 'linwei'
      const defaultName = isPlayer ? '陈言' : '林微'
      const senderName = String(data.senderName || defaultName).trim() || defaultName
      const text = String(data.text || '').trim()
      const photo = String(data.photo || '').trim()
      const emoji = String(data.emoji || '').trim()
      const gameTime = String(data.gameTime || '').trim()
      const displayText = text
        ? (emoji && !text.includes(emoji) ? `${text} ${emoji}` : text)
        : emoji
      if (!displayText && !photo) return null
      return h('div', {
        className:
          'lw-inline-card lw-inline-wechat ' +
          (isPlayer ? 'is-player' : 'is-linwei') +
          (item?.streaming ? ' is-streaming' : ''),
        'data-sender': senderKey,
        role: 'group',
        'aria-label': `${senderName}的微信消息`,
      },
        h('div', { className: 'lw-inline-hd' },
          h('span', { className: 'lw-inline-badge ' + (isPlayer ? 'is-player' : 'is-linwei') },
            h('span', { className: 'lw-inline-dot is-wechat ' + (isPlayer ? 'is-player' : 'is-linwei'), 'aria-hidden': true }),
            h('span', null, `${senderName} · 微信`)),
          gameTime ? h('span', { className: 'lw-inline-time' }, gameTime) : null),
        h('div', { className: 'lw-inline-body' },
          photo
            ? h('div', { className: 'lw-inline-polaroid' },
                h(PolaroidPhotoCard, { photo, gameTime, variant: 'wechat' }))
            : null,
          displayText ? h('div', { className: 'lw-inline-text' }, displayText) : null))
    }

    function InlineMomentMediaCard({ item }) {
      const data = item && typeof item.data === 'object' ? item.data : {}
      const action = String(data.action || 'post')
      const isPlayer =
        data.sender === 'player' ||
        data.sender === 'chenyan' ||
        data.actor === 'player' ||
        data.actor === 'chenyan'
      const senderKey = isPlayer ? 'player' : 'linwei'
      const defaultName = isPlayer ? '陈言' : '林微'
      const actorName = String(data.actorName || data.senderName || defaultName).trim() || defaultName
      const text = String(data.text || '').trim()
      const photo = String(data.photo || '').trim()
      const location = String(data.location || '').trim()
      const momentAuthorName = String(data.momentAuthorName || '').trim()
      const momentText = String(data.momentText || '').trim()
      const gameTime = String(data.gameTime || '').trim()
      const actionLabel = action === 'comment'
        ? '朋友圈评论'
        : action === 'like'
          ? '朋友圈点赞'
          : '朋友圈'
      if (action === 'post' && !text && !photo) return null
      if (action === 'comment' && !text) return null
      return h('div', {
        className:
          'lw-inline-card lw-inline-moment ' +
          (isPlayer ? 'is-player' : 'is-linwei') +
          (item?.streaming ? ' is-streaming' : ''),
        'data-sender': senderKey,
        role: 'group',
        'aria-label': `${actorName}的${actionLabel}`,
      },
        h('div', { className: 'lw-inline-hd' },
          h('span', { className: 'lw-inline-badge ' + (isPlayer ? 'is-player' : 'is-linwei') },
            h('span', { className: 'lw-inline-dot is-moment ' + (isPlayer ? 'is-player' : 'is-linwei'), 'aria-hidden': true }),
            h('span', null, `${actorName} · ${actionLabel}`)),
          gameTime ? h('span', { className: 'lw-inline-time' }, gameTime) : null),
        h('div', { className: 'lw-inline-body' },
          action === 'like'
            ? h(React.Fragment, null,
                h('div', { className: 'lw-inline-text' },
                  `赞了${momentAuthorName ? ` ${momentAuthorName} 的` : ''}朋友圈动态`),
                momentText ? h('div', { className: 'lw-inline-quote' }, momentText) : null)
            : action === 'comment'
              ? h(React.Fragment, null,
                  momentText
                    ? h('div', { className: 'lw-inline-quote' },
                        `${momentAuthorName ? `${momentAuthorName}：` : ''}${momentText}`)
                    : null,
                  h('div', { className: 'lw-inline-text' }, text))
              : h(React.Fragment, null,
                  text ? h('div', { className: 'lw-inline-text' }, text) : null,
                  photo
                    ? h('div', { className: 'lw-inline-polaroid' },
                        h(PolaroidPhotoCard, { photo, gameTime, location, variant: 'moment' }))
                    : null,
                  !photo && location ? h('div', { className: 'lw-inline-loc' }, `📍 ${location}`) : null)))
    }

    // --- module: ui/entry.js ---
    // 《同居女友（林微）· MVU》主面板、随身手机外壳与 registerStatusSection / registerMediaRenderer 装配入口

    function SlenderPhone({ ui, gameId, phone, context, isLatest, turn, textVersion, onUpdate }) {
      const [app, setApp] = useState('wechat')
      const [busy, setBusy] = useState(false)
      const [notice, setNotice] = useState(null)

      const messages = Array.isArray(phone?.messages) ? phone.messages : []
      const candCacheKey = buildWechatCandidateCacheKey({
        gameId,
        turn,
        textVersion,
        messagesLength: messages.length,
      })
      const initialCached = readWechatCandidateCache(candCacheKey)

      const [chatDraft, setChatDraft] = useState('')
      const [chatPhoto, setChatPhoto] = useState('')
      const [plusView, setPlusView] = useState('') // '' | 'menu' | 'snap' | 'album'
      const [snapDraft, setSnapDraft] = useState('')
      const [selectedAlbumId, setSelectedAlbumId] = useState('')
      const [candidates, setCandidates] = useState(() => (initialCached ? initialCached.candidates : []))
      const [candOpen, setCandOpen] = useState(() => Boolean(initialCached?.open))
      const [candLoading, setCandLoading] = useState(false)
      const [candError, setCandError] = useState('')
      const [selectedCandIdx, setSelectedCandIdx] = useState(() => (initialCached ? initialCached.selectedIdx : -1))
      const listRef = useRef(null)
      const chatInputRef = useRef(null)
      const commentInputRef = useRef(null)
      const candCacheKeyRef = useRef(candCacheKey)

      const [posting, setPosting] = useState(false)
      const [postText, setPostText] = useState('')
      const [postPhoto, setPostPhoto] = useState('')
      const [postLoc, setPostLoc] = useState('')
      const [postSync, setPostSync] = useState(true)
      const [momentAlbumOpen, setMomentAlbumOpen] = useState(false)

      const [commentTarget, setCommentTarget] = useState('')
      const [commentText, setCommentText] = useState('')
      const [commentSync, setCommentSync] = useState(true)

      useEffect(() => {
        if (!isLatest || app !== 'wechat' || !gameId) return
        if ((phone?.unreadFromLinwei || 0) > 0) {
          call(ui, 'phone:wechat-read', { gameId })
            .then(res => { if (res?.phone) onUpdate(res.phone, res.context) })
            .catch(() => {})
        }
      }, [isLatest, app, gameId, phone?.unreadFromLinwei, ui])

      useEffect(() => {
        if (app === 'wechat' && listRef.current) {
          listRef.current.scrollTop = listRef.current.scrollHeight
        }
      }, [app, phone?.messages?.length])

      useEffect(() => {
        syncTextareaHeight(chatInputRef.current, CHAT_TEXTAREA_MAX_HEIGHT)
      }, [chatDraft, app, isLatest])

      useEffect(() => {
        syncTextareaHeight(commentInputRef.current, CMT_TEXTAREA_MAX_HEIGHT)
      }, [commentText, commentTarget, app])

      useEffect(() => {
        candCacheKeyRef.current = candCacheKey
        const cached = readWechatCandidateCache(candCacheKey)
        if (cached) {
          setCandidates(cached.candidates)
          setCandOpen(Boolean(cached.open))
          setSelectedCandIdx(cached.selectedIdx)
          setCandError('')
        } else {
          setCandidates([])
          setCandOpen(false)
          setSelectedCandIdx(-1)
          setCandError('')
        }
      }, [candCacheKey])

      const status = presenceMeta(context)
      const unread = phone?.unreadFromLinwei || 0
      const clockShort = String(context?.clock || '12:00').slice(0, 5)
      const moments = Array.isArray(phone?.moments) ? phone.moments : []
      const album = Array.isArray(phone?.album) ? phone.album : []
      const selectedAlbumItem = album.find(item => item.id === selectedAlbumId) || null
      const hasCandidates = candidates.length > 0

      const sendWechatPayload = async (textOverride, photoOverride) => {
        const text = String(textOverride ?? chatDraft).trim()
        const photo = String(photoOverride ?? chatPhoto).trim()
        if ((!text && !photo) || busy || !isLatest) return
        setBusy(true)
        setNotice(null)
        try {
          const res = await call(ui, 'phone:wechat-send', { gameId, text, photo })
          setChatDraft('')
          setChatPhoto('')
          setSnapDraft('')
          setSelectedAlbumId('')
          setPlusView('')
          clearWechatCandidateCache(candCacheKey)
          setCandidates([])
          setCandOpen(false)
          setCandError('')
          setSelectedCandIdx(-1)
          if (res?.phone) onUpdate(res.phone, res.context)
          if (res?.held && res?.notice) {
            setNotice({ type: 'warn', text: res.notice })
          } else if (res?.triggerMainChat && res?.mainChatText) {
            await sendToMainChat(ui, gameId, res.mainChatText)
          }
        } catch (err) {
          setNotice({ type: 'err', text: String(err?.message || err || '发送失败') })
        } finally {
          setBusy(false)
        }
      }

      const handleSendWechat = () => sendWechatPayload(chatDraft, chatPhoto)

      const setCandidateOpenState = nextOpen => {
        setCandOpen(nextOpen)
        if (candidates.length > 0) {
          writeWechatCandidateCache(candCacheKey, {
            candidates,
            open: nextOpen,
            selectedIdx: selectedCandIdx,
          })
        }
      }

      const handleGenerateCandidates = async () => {
        if (candLoading || busy || !isLatest || !gameId) return
        const requestKey = candCacheKey
        setCandOpen(true)
        setCandLoading(true)
        setCandError('')
        setSelectedCandIdx(-1)
        try {
          const res = await call(ui, 'phone:candidates', { gameId, count: 3 })
          if (res?.ok && Array.isArray(res.candidates) && res.candidates.length > 0) {
            writeWechatCandidateCache(requestKey, {
              candidates: res.candidates,
              open: true,
              selectedIdx: -1,
            })
            if (candCacheKeyRef.current === requestKey) {
              setCandidates(res.candidates)
              setCandOpen(true)
              setCandError('')
              setSelectedCandIdx(-1)
            }
          } else {
            if (candCacheKeyRef.current === requestKey) {
              setCandError(String(res?.error || '未能生成微信候选项，请重试'))
            }
          }
        } catch (err) {
          if (candCacheKeyRef.current === requestKey) {
            setCandError(String(err?.message || err || '生成微信候选项失败'))
          }
        } finally {
          setCandLoading(false)
        }
      }

      const handleToggleCandidates = () => {
        if (candLoading) return
        if (hasCandidates) {
          setCandidateOpenState(!candOpen)
          return
        }
        return handleGenerateCandidates()
      }

      const handlePickCandidate = (cand, idx) => {
        if (!cand?.text || busy) return
        setChatDraft(cand.text)
        setSelectedCandIdx(idx)
        setCandOpen(false)
        writeWechatCandidateCache(candCacheKey, {
          candidates,
          open: false,
          selectedIdx: idx,
        })
        if (chatInputRef.current && typeof chatInputRef.current.focus === 'function') {
          chatInputRef.current.focus()
        }
      }

      const handleAlbumSnapOnly = async () => {
        const caption = snapDraft.trim()
        if (!caption || busy || !isLatest) return
        setBusy(true)
        setNotice(null)
        try {
          const res = await call(ui, 'phone:album-snap', { gameId, caption })
          setSnapDraft('')
          if (res?.phone) onUpdate(res.phone, res.context)
          if (res?.photo?.id) setSelectedAlbumId(res.photo.id)
          setPlusView('album')
          setNotice({ type: 'warn', text: res?.duplicated ? '相册里已有相同画面，已为你定位。' : '已存入手机相册（0 Token），可随时选发。' })
        } catch (err) {
          setNotice({ type: 'err', text: String(err?.message || err || '拍摄保存失败') })
        } finally {
          setBusy(false)
        }
      }

      const handleToggleLike = async momentId => {
        if (busy || !isLatest) return
        setBusy(true)
        try {
          const res = await call(ui, 'phone:moment-like', { gameId, momentId })
          if (res?.phone) onUpdate(res.phone, res.context)
        } catch (err) {
          setNotice({ type: 'err', text: String(err?.message || err || '点赞失败') })
        } finally {
          setBusy(false)
        }
      }

      const handlePostMoment = async () => {
        const text = postText.trim()
        const photo = postPhoto.trim()
        if ((!text && !photo) || busy || !isLatest) return
        setBusy(true)
        setNotice(null)
        try {
          const res = await call(ui, 'phone:moment-post', {
            gameId,
            text,
            photo,
            location: postLoc.trim(),
            syncToChat: postSync,
          })
          setPostText('')
          setPostPhoto('')
          setPostLoc('')
          setMomentAlbumOpen(false)
          setPosting(false)
          if (res?.phone) onUpdate(res.phone, res.context)
          if (res?.held && res?.notice) {
            setNotice({ type: 'warn', text: res.notice })
          } else if (res?.triggerMainChat && res?.mainChatText) {
            await sendToMainChat(ui, gameId, res.mainChatText)
          }
        } catch (err) {
          setNotice({ type: 'err', text: String(err?.message || err || '发布失败') })
        } finally {
          setBusy(false)
        }
      }

      const handleCommentMoment = async momentId => {
        const text = commentText.trim()
        if (!text || busy || !isLatest) return
        setBusy(true)
        setNotice(null)
        try {
          const res = await call(ui, 'phone:moment-comment', { gameId, momentId, text, syncToChat: commentSync })
          setCommentText('')
          setCommentTarget('')
          if (res?.phone) onUpdate(res.phone, res.context)
          if (res?.held && res?.notice) {
            setNotice({ type: 'warn', text: res.notice })
          } else if (res?.triggerMainChat && res?.mainChatText) {
            await sendToMainChat(ui, gameId, res.mainChatText)
          }
        } catch (err) {
          setNotice({ type: 'err', text: String(err?.message || err || '评论失败') })
        } finally {
          setBusy(false)
        }
      }

      return h('div', { className: 'lw-phone-stage' },
        h('div', { className: 'lw-iphone' },
          h('div', { className: 'lw-screen' },
            h('div', { className: 'lw-statusbar' },
              h('span', null, clockShort),
              h('div', { className: 'lw-island', 'aria-hidden': true }),
              h('span', { className: 'lw-sys-icons' }, h(SignalIcon), h('span', null, '5G'), h(BatteryIcon))),

            app === 'home'
              ? h('div', { className: 'lw-homescreen' },
                  h('div', { className: 'lw-lock-clock' },
                    h('div', { className: 'lw-lock-time' }, clockShort),
                    h('div', { className: 'lw-lock-date' }, `第${context.day || 1}天 · ${context.weekday || '周一'} · 林微${status.label}`)),
                  h('div', { className: 'lw-app-grid' },
                    h('button', { type: 'button', className: 'lw-app-icon-btn', onClick: () => setApp('wechat') },
                      h('span', { className: 'lw-app-tile is-wx' }, '💬'),
                      unread > 0 ? h('span', { className: 'lw-red-dot' }, String(unread)) : null,
                      h('span', null, '微信')),
                    h('button', { type: 'button', className: 'lw-app-icon-btn', onClick: () => setApp('moments') },
                      h('span', { className: 'lw-app-tile is-pyq' }, '✨'),
                      h('span', null, '朋友圈'))),
                  h('div', { style: { fontSize: 10.5, opacity: 0.6 } }, '点击图标进入 · 点击底部横条切换'))
              : app === 'wechat'
                ? renderPhoneWechatView({
                    status,
                    context,
                    notice,
                    setNotice,
                    listRef,
                    messages,
                    isLatest,
                    candOpen,
                    candLoading,
                    candError,
                    candidates,
                    selectedCandIdx,
                    hasCandidates,
                    busy,
                    chatDraft,
                    setChatDraft,
                    chatPhoto,
                    setChatPhoto,
                    chatInputRef,
                    plusView,
                    setPlusView,
                    snapDraft,
                    setSnapDraft,
                    album,
                    selectedAlbumId,
                    setSelectedAlbumId,
                    selectedAlbumItem,
                    handleGenerateCandidates,
                    setCandidateOpenState,
                    handleToggleCandidates,
                    handlePickCandidate,
                    sendWechatPayload,
                    handleSendWechat,
                    handleAlbumSnapOnly,
                  })
                : renderPhoneMomentsView({
                    isLatest,
                    posting,
                    setPosting,
                    notice,
                    setNotice,
                    busy,
                    postText,
                    setPostText,
                    postPhoto,
                    setPostPhoto,
                    postLoc,
                    setPostLoc,
                    postSync,
                    setPostSync,
                    momentAlbumOpen,
                    setMomentAlbumOpen,
                    album,
                    moments,
                    commentTarget,
                    setCommentTarget,
                    commentText,
                    setCommentText,
                    commentSync,
                    setCommentSync,
                    commentInputRef,
                    handlePostMoment,
                    handleToggleLike,
                    handleCommentMoment,
                  }),

            h('div', { className: 'lw-tabbar', role: 'tablist' },
              h('button', {
                type: 'button', role: 'tab', 'aria-selected': app === 'wechat',
                className: 'lw-tabbar-btn' + (app === 'wechat' ? ' is-active' : ''),
                onClick: () => setApp('wechat'),
              }, '💬 微信', unread > 0 ? h('span', { className: 'lw-tabbar-badge' }, String(unread)) : null),
              h('button', {
                type: 'button', role: 'tab', 'aria-selected': app === 'moments',
                className: 'lw-tabbar-btn' + (app === 'moments' ? ' is-active' : ''),
                onClick: () => setApp('moments'),
              }, `✨ 朋友圈 (${moments.length})`)),

            h('button', {
              type: 'button', className: 'lw-home-bar',
              title: app === 'home' ? '回到微信' : '返回手机主屏',
              onClick: () => setApp(prev => (prev === 'home' ? 'wechat' : 'home')),
            }, h('i')))))
    }

    function UnifiedStatusBar({ ui, gameId, turn, settled }) {
      const [tab, setTab] = useState('overview')
      const [payload, setPayload] = useState(null)
      const [apptPayload, setApptPayload] = useState(null)
      const [histOpen, setHistOpen] = useState(false)

      useEffect(() => {
        if (!gameId) return
        let alive = true
        const safeLoadPhone = () => {
          if (!gameId || !alive) return
          call(ui, 'phone:state', { gameId, ...(turn ? { turn } : {}) })
            .then(res => { if (alive && res) setPayload(res) })
            .catch(() => {})
        }
        const safeLoadAppts = () => {
          if (!gameId || !alive) return
          call(ui, 'appointments:state', { gameId, ...(turn ? { turn } : {}) })
            .then(res => { if (alive && res) setApptPayload(res) })
            .catch(() => {})
        }
        safeLoadPhone()
        safeLoadAppts()
        let stopPhone = null
        let stopAppts = null
        try { stopPhone = ui.watchState?.(gameId, 'phone', safeLoadPhone) } catch {}
        try { stopAppts = ui.watchState?.(gameId, 'appointments', safeLoadAppts) } catch {}
        return () => {
          alive = false
          try { stopPhone?.() } catch {}
          try { stopAppts?.() } catch {}
        }
      }, [ui, gameId, turn, settled])

      if (!gameId) return null

      const data = payload?.statData || {}
      const ts = data.时空 || {}
      const sch = data.日程 || {}
      const cyc = data.生理周期 || {}
      const rel = data.关系 || {}
      const mem = data.记忆与扩展 || {}
      const ext = mem.预留扩展 || {}

      const day = str(ts.累计天数, '1')
      const weekday = str(ts.星期, '周一')
      const clock = str(ts.当前时间, '12:00')
      const slot = str(ts.时段, '午后')
      const heroLoc = str(ts.主角位置, '客厅画架')
      const linweiLoc = str(ts.林微位置, '客厅画架')
      const presence = str(ts.林微在场状态 || sch.林微在场状态, ts.是否同处一室 === false ? '各自独处' : '同处一室')
      const stageIdx = Number(rel.阶段索引) || 1
      const stageName = str(rel.关系阶段, '陌生合租')
      const aff = Math.max(0, Math.min(100, Number(rel.好感度 ?? 15)))
      const cap = Math.max(1, Math.min(100, Number(rel.阶段好感上限 ?? 25)))
      const mood = str(rel.林微心境, '礼貌克制')
      const cyclePhase = str(cyc.周期阶段, '经前敏感')
      const cycleDay = Math.max(1, Math.min(28, Number(cyc.周期天数 ?? 27)))
      const sensation = getCycleSensationText(cyclePhase, cyc.体感状态)
      const apptText = ext.待办约定 && ext.待办约定 !== '无' ? String(ext.待办约定) : ''
      const memories = Array.isArray(mem.关键记忆) ? mem.关键记忆.filter(Boolean) : []
      const pendingAppointments = Array.isArray(apptPayload?.appointments) ? apptPayload.appointments : []
      const completedAppointments = Array.isArray(apptPayload?.completedAppointments)
        ? apptPayload.completedAppointments
        : Array.isArray(apptPayload?.allAppointments)
          ? apptPayload.allAppointments.filter(item => item && item.status === 'completed')
          : []
      const tasks = getStageTasks(stageIdx, rel.当前阶段任务, day)
      const doneCount = tasks.filter(x => x.done).length
      const { rows: schedRows, activeLabel } = parseScheduleRows(sch.今日作息概要, clock)

      const phone = payload?.phone || { messages: [], moments: [], unreadFromLinwei: 0 }
      const context = payload?.context || { day: Number(day) || 1, weekday, clock, gameTime: `第${day}天 ${clock}`, presence, unavailableReason: '' }
      const isLatest = payload ? payload.isLatest !== false : true
      const unread = phone.unreadFromLinwei || 0

      if (!isLatest && !histOpen) {
        return h('div', { className: 'lw-panel-root' },
          h('button', {
            type: 'button',
            className: 'lw-hist-bar',
            onClick: () => setHistOpen(true),
          },
            h('span', null, `第 ${day} 天 ${clock} · 阶段 ${stageIdx}/4 ${stageName} · ♥ ${aff}/${cap}`),
            h('span', null, '展开历史状态 ▾')))
      }

      const presCls = presence === '同处一室' ? 'lw-pill-emerald' : presence === '各自独处' ? 'lw-pill-amber' : 'lw-pill-violet'
      const cycCls = cyclePhase === '生理期' ? ' lw-pill-rose' : cyclePhase === '经前敏感' ? ' lw-pill-amber' : ''
      const quietSensation = !sensation || sensation === '平稳'

      return h('div', { className: 'lw-panel-root' },
        h('div', { className: 'lw-panel', role: 'region', 'aria-label': '同居女友状态与随身手机' },
          // Header
          h('div', { className: 'lw-hero' },
            h('div', { className: 'lw-clock-col' },
              h('div', { className: 'lw-clock-row' },
                h('span', { className: 'lw-clock' }, clock),
                h('span', { className: 'lw-date-meta' }, `第 ${day} 天 · ${weekday}`),
                h('span', { className: 'lw-pill lw-pill-violet' }, slot)),
              h('div', { className: 'lw-pill-row' },
                h('span', { className: `lw-pill ${presCls}` }, presence),
                h('span', { className: `lw-pill${cycCls}` }, `${cyclePhase} · 第 ${cycleDay}/28 天`))),
            h('div', { className: 'lw-rel-col' },
              h('div', { className: 'lw-rel-top' },
                h('span', { className: 'lw-pill lw-pill-rose' }, `阶段 ${stageIdx}/4 · ${stageName}`),
                h('span', { className: 'lw-pill' }, `心境：${mood}`)),
              h('div', null,
                h('div', { className: 'lw-aff-meta' },
                  h('span', null, '♥ 好感度'),
                  h('span', { className: 'lw-aff-val' }, `${aff} / ${cap}${aff >= cap && cap < 100 ? '（已达上限）' : ''}`)),
                h('div', { className: 'lw-bar-track' },
                  h('div', { className: 'lw-bar-fill', style: { width: `${Math.min(100, aff)}%` } }),
                  cap < 100 ? h('div', { className: 'lw-bar-cap-mark', style: { left: `${cap}%` } }) : null)))),

          // 5 Tabs
          h('div', { className: 'lw-tabs', role: 'tablist' },
            [
              ['overview', '概览'],
              ['space', '时空作息'],
              ['relation', '关系周期'],
              ['memory', '记忆穿搭'],
              ['phone', '随身手机'],
            ].map(([id, label]) => h('button', {
              key: id,
              type: 'button',
              role: 'tab',
              'aria-selected': tab === id,
              className: 'lw-tab-btn' + (tab === id ? ' active' : ''),
              onClick: () => setTab(id),
            }, label, id === 'phone' && unread > 0 ? h('span', { className: 'lw-tab-dot' }, String(unread)) : null))),

          // Tab Panes
          h('div', { className: 'lw-body' },
            tab === 'overview'
              ? renderOverviewTab({
                  ext,
                  day,
                  clock,
                  heroLoc,
                  linweiLoc,
                  presence,
                  tasks,
                  doneCount,
                  pendingAppointments,
                  completedAppointments,
                  apptText,
                })
              : tab === 'space'
                ? renderSpaceTab({
                    day,
                    clock,
                    heroLoc,
                    linweiLoc,
                    presence,
                    pendingAppointments,
                    completedAppointments,
                    schedRows,
                    activeLabel,
                  })
                : tab === 'relation'
                  ? renderRelationTab({ stageIdx, cap, tasks, cyclePhase, cycleDay, sensation, quietSensation })
                  : tab === 'memory'
                    ? renderMemoryTab({ day, clock, ext, pendingAppointments, completedAppointments, apptText, memories })
                    : h(SlenderPhone, {
                        ui,
                        gameId,
                        phone,
                        context,
                        isLatest,
                        turn: payload?.turn ?? turn ?? 0,
                        textVersion: payload?.textVersion || '',
                        onUpdate: (nextPhone, nextCtx) => setPayload(prev => ({
                          ...(prev || {}),
                          phone: nextPhone,
                          context: nextCtx || context,
                        })),
                      })),

          // Footer
          h('div', { className: 'lw-foot' },
            h('span', null, 'linwei-mvu-controller · 程序自动同步时空 / 周期 / 作息 / 封顶晋升 / 随身手机 / 日程与约定'),
            !isLatest
              ? h('button', {
                  type: 'button',
                  style: { border: 0, background: 'transparent', color: 'inherit', cursor: 'pointer', fontSize: 10.5 },
                  onClick: () => setHistOpen(false),
                }, '收起历史状态 ▴')
              : h('span', null, '一体化 MVU 状态面板'))))
    }

    function createLinweiClientPlugin() {
      return {
        name: PLUGIN,
        inject: ['tavernUi'],
        apply(ctx) {
          const ui = ctx.tavernUi
          if (!ui) return
          ensureStyles()
          if (typeof ui.registerStatusSection === 'function') {
            try {
              ui.registerStatusSection({
                id: VIEW_ID,
                title: '林微状态与手机',
                render({ gameId }) {
                  if (!gameId) return null
                  return h(UnifiedStatusBar, { ui, gameId })
                },
              })
            } catch {}
          }
          if (typeof ui.registerMediaRenderer === 'function') {
            try {
              ui.registerMediaRenderer(MEDIA_WECHAT_KIND, InlineWechatMediaCard)
            } catch {}
            try {
              ui.registerMediaRenderer(MEDIA_MOMENT_KIND, InlineMomentMediaCard)
            } catch {}
          }
        },
        __test: {
          PLUGIN,
          VIEW_ID,
          STYLE_ID,
          MEDIA_WECHAT_KIND,
          MEDIA_MOMENT_KIND,
          UNIFIED_CSS,
          UnifiedStatusBar,
          SlenderPhone,
          PolaroidPhotoCard,
          InlineWechatMediaCard,
          InlineMomentMediaCard,
          wechatCandidateCache,
          buildWechatCandidateCacheKey,
          readWechatCandidateCache,
          writeWechatCandidateCache,
          clearWechatCandidateCache,
          syncTextareaHeight,
        },
      }
    }

    return createLinweiClientPlugin()
  },
})
