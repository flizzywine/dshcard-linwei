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

.lw-tabs {
  padding: 6px 8px 3px;
  border-bottom: 1px solid var(--border);
  background: var(--bg-sub);
}
.lw-tabs-primary, .lw-tabs-secondary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 3px;
}
.lw-tabs-primary {
  padding: 2px;
  border: 1px solid var(--border);
  border-radius: 9px;
  background: var(--bg-card);
}
.lw-tabs-secondary { margin-top: 3px; }
.lw-tab-btn {
  min-width: 0;
  min-height: 28px;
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
.lw-econ, .lw-routes, .lw-checkout { display: grid; gap: 7px; font-size: 12px; color: var(--ink-2); font-variant-numeric: tabular-nums; }
.lw-econ button { appearance: none; cursor: pointer; font: inherit; color: var(--ink); background: var(--bg-sub); border: 1px solid var(--border); border-radius: 8px; padding: 6px; }
.lw-econ button:hover:not(:disabled) { border-color: var(--violet); }
.lw-econ button[aria-pressed=true] { background: var(--violet-soft); border-color: var(--violet); color: var(--violet); }
.lw-econ button:disabled { opacity: .48; cursor: default; }
.lw-econ b { color: var(--emerald); }
.lw-market, .lw-market-list { display:grid; gap:8px; min-width:0; }
.lw-market nav button { min-width:0; font-weight:600; }
.lw-market-card { display:grid; gap:8px; padding:10px; border-radius:10px; background:var(--bg-hero); }
.lw-market-metrics { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,100px),1fr)); gap:7px 10px; }
.lw-market-metric { display:grid; align-content:start; gap:2px; min-width:0; overflow-wrap:anywhere; }
.lw-market-metric > span, .lw-stock-name small, .lw-position-heading > span:not(.lw-market-metric) { color:var(--ink-2); font-size:11px; }
.lw-market-metric strong { color:var(--ink); font-size:13px; }
.lw-market-assets > .lw-market-metric strong, .lw-market-stock .lw-position-heading .lw-market-metric strong { font-size:20px; }
.lw-market-stock h3 { margin:0; color:var(--ink); font-size:16px; }
.lw-market-card .lw-market-metrics { border-top:1px solid var(--border); padding-top:7px; }
.lw-market-change { display:grid; gap:2px; text-align:right; overflow-wrap:anywhere; }
.lw-market-change span { font-size:11px; }
.lw-econ .lw-quote-row { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,.72fr) minmax(0,.8fr) auto;
  align-items:center; gap:6px; padding:8px; text-align:right; overflow-wrap:anywhere; }
.lw-stock-name { display:flex; align-items:center; flex-wrap:wrap; gap:2px 6px; text-align:left; }
.lw-stock-name small { padding:1px 4px; border-radius:4px; color:var(--violet); background:var(--violet-soft); }
.lw-econ .lw-position-row { display:grid; gap:7px; padding:9px; text-align:left; }
.lw-position-heading { display:flex; justify-content:space-between; align-items:center; gap:4px 10px; flex-wrap:wrap; }
.lw-position-heading > strong { color:var(--ink); font-size:14px; }
.lw-market-back { justify-self:start; }
.lw-market-empty { margin:4px 0; }
.lw-market svg { display:block; width:100%; }
.lw-chart-buy { color:var(--emerald); }
.lw-chart-sell { color:var(--rose); }
.lw-chart-fill { fill:currentColor; }
.lw-chart-fill line { stroke:currentColor; stroke-opacity:.4; }
.lw-chart-fill circle { stroke:var(--bg-card); stroke-width:1; }
.lw-chart-fill rect { fill:var(--bg-card); stroke:currentColor; }
.lw-chart-fill text { font-size:11px; font-weight:700; }
.lw-items input { width:100%; box-sizing:border-box; background:var(--bg-sub); color:var(--ink); border:1px solid var(--border); border-radius:8px; padding:8px; }
.lw-order { display:grid; gap:8px; min-width:0; padding:10px; border:1px solid var(--border); border-radius:10px; background:var(--bg-sub); }
.lw-order-total { display:flex; align-items:baseline; justify-content:space-between; gap:4px 10px; flex-wrap:wrap;
  border-top:1px solid var(--border); padding-top:7px; }
.lw-order-total strong { color:var(--ink); font-size:19px; overflow-wrap:anywhere; }
.lw-order-fields { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,104px),1fr)); gap:6px; }
.lw-order-field { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; gap:3px; border:1px solid var(--border);
  border-radius:8px; background:var(--bg-card); padding:5px 8px; cursor:text; }
.lw-order-field > :first-child { grid-column:1 / -1; font-size:11px; }
.lw-order-field input { width:100%; min-width:0; box-sizing:border-box; background:transparent; color:var(--ink);
  border:0; padding:2px 0; font:inherit; font-size:16px; }
.lw-order-field:focus-within { border-color:var(--violet); }
.lw-order .lw-shifts { flex-wrap:nowrap; }
.lw-order .lw-shifts button { min-width:0; padding-inline:2px; white-space:nowrap; }
.lw-order .lw-confirm { padding:10px; }
.lw-market summary { cursor:pointer; }
.lw-fill { padding:6px 0; border-bottom:1px solid var(--border); }
.lw-cash, .lw-totals, .lw-shifts { display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; }
.lw-cash { background: var(--bg-hero); border-radius: 10px; padding: 9px 11px; line-height: 1.6; }
.lw-cash strong { display: block; font-size: 18px; color: var(--ink); }
.lw-cash > :last-child { text-align: right; }
.lw-route { display: grid; grid-template-columns: 1fr auto; text-align: left; gap: 3px; }
.lw-route b { grid-row: span 2; align-self: center; }
.lw-route small { color: var(--ink-3); font-size: 11px; }
.lw-product { display: grid; grid-template-columns: 1fr auto 26px 18px 26px; align-items: center; gap: 4px; text-align: center; }
.lw-product > :first-child { text-align: left; }
.lw-product button { padding: 3px; font-size: 14px; }
.lw-product b { color: var(--ink); margin-right: 4px; }
.lw-shifts button { flex: 1; }
.lw-econ .lw-confirm { background: #6351cf; color: white; flex: 2; font-weight: 600; }
.lw-checkout { position: sticky; bottom: 0; padding: 9px 0 3px; background: var(--bg-card); border-top: 1px solid var(--border); }
.lw-econ [role=alert] { color: var(--rose); }
.lw-tab-btn:hover { background: var(--bg-hover); color: var(--ink); }
.lw-tabs-primary .lw-tab-btn { font-size: 12px; }
.lw-tabs-primary .lw-tab-btn.active { background: var(--rose-soft); border-color: var(--rose-border); color: var(--rose); }
.lw-tabs-secondary .lw-tab-btn.active { color: var(--rose); box-shadow: inset 0 -2px var(--rose-border); }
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
.lw-cycle-legend { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; }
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
.lw-agenda-day + .lw-agenda-day { margin-top: 9px; }
.lw-agenda-date { display: flex; align-items: center; gap: 9px; color: var(--ink-2); font-size: 11px; font-weight: 700; }
.lw-agenda-date::after { content: ""; height: 1px; flex: 1; background: var(--border); }
.lw-appt-list { list-style: none; margin: 5px 0 0; padding: 0; }
.lw-appt-item { display: grid; grid-template-columns: 40px minmax(0, 1fr); position: relative; padding: 3px 0 7px 14px; }
.lw-appt-item:last-child { padding-bottom: 0; }
.lw-appt-item:not(:last-child)::before { content: ""; position: absolute; top: 11px; bottom: -11px; left: 4px; width: 1px; background: var(--border); }
.lw-appt-item::after { content: ""; position: absolute; top: 9px; left: 2px; width: 5px; height: 5px; border-radius: 50%; background: var(--violet); }
.lw-appt-item.is-scene::after { background: var(--ink-3); opacity: .55; }
.lw-appt-item.is-due::after { background: var(--emerald); box-shadow: 0 0 0 3px var(--emerald-soft); }
.lw-appt-item.is-overdue::after { background: var(--rose); }
.lw-appt-details { min-width: 0; overflow-wrap: anywhere; white-space: normal; }
.lw-appt-meta { font-size: 11px; color: var(--ink-3); line-height: 1.5; margin-top: 1px; }
.lw-appt-row { display: flex; align-items: center; gap: 2px 6px; flex-wrap: wrap; }
.lw-appt-time { font-size: 11px; color: var(--ink-2); line-height: 17px; font-variant-numeric: tabular-nums; }
.lw-appt-time span { display: block; }
.lw-appt-badges { display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap; }
.lw-appt-src { font-size: 9.5px; line-height: 1.25; padding: 1.5px 5.5px; border-radius: 999px; font-weight: 700; border: 1px solid var(--border); background: var(--bg-soft); color: var(--ink-3); }
.lw-appt-src.is-appointment { border-color: var(--violet-border, var(--rose-border)); background: var(--violet-soft, var(--rose-soft)); color: var(--violet, var(--rose)); }
.lw-appt-badge { font-size: 10px; line-height: 1.25; padding: 2px 6px; border-radius: 999px; font-weight: 700; border: 1px solid var(--border); background: var(--bg-soft); color: var(--ink-2); }
.lw-appt-badge.is-upcoming { border-color: var(--border); background: var(--bg-soft); color: var(--ink-2); }
.lw-appt-badge.is-due { border-color: var(--emerald-border); background: var(--emerald-soft); color: var(--emerald); }
.lw-appt-badge.is-overdue { border-color: var(--rose-border); background: var(--rose-soft); color: var(--rose); }
.lw-appt-badge.is-completed { border-color: var(--emerald-border); background: var(--bg-soft); color: var(--ink-3); }
.lw-appt-title { font-size: 12px; font-weight: 600; color: var(--ink); line-height: 1.45; }
.lw-appt-done-details { margin-top: 6px; border-top: 1px dashed var(--border); padding-top: 6px; }
.lw-appt-done-summary { display: flex; align-items: center; justify-content: space-between; cursor: pointer; font-size: 11px; font-weight: 600; color: var(--ink-2); list-style: none; user-select: none; }
.lw-appt-done-summary::-webkit-details-marker { display: none; }
.lw-appt-done-summary + .lw-agenda-day { margin-top: 8px; }
.lw-outfit-tags { display: flex; flex-wrap: wrap; gap: 5px; }
.lw-otag { font-size: 11px; padding: 3px 8px; border-radius: 7px; background: var(--bg-card); border: 1px solid var(--border); color: var(--ink-2); font-weight: 500; }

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

/* 极简纯文字照片框 */
.lw-polaroid {
  width: 100%;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--lp-photo-canvas-bg);
  border: 1px solid var(--lp-photo-frame-border);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.lw-polaroid-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 10px;
  line-height: 1.3;
  color: var(--lp-photo-meta);
}
.lw-polaroid-label {
  font-weight: 600;
  opacity: 0.78;
}
.lw-polaroid-meta {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  opacity: 0.72;
  font-variant-numeric: tabular-nums;
}
.lw-polaroid-desc {
  font-size: 12px;
  line-height: 1.58;
  color: var(--lp-photo-ink);
  white-space: pre-wrap;
  word-break: break-word;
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
.lw-camera { max-height: 85%; overflow-y: auto; }
.lw-camera > * { flex: none; }
.lw-camera .lw-chat-textarea { flex: none; width: 100%; overflow-y: auto; border-radius: 10px; }
.lw-camera .lw-polaroid { max-height: 110px; overflow-y: auto; }
.lw-snap-actions {
  flex-wrap: wrap;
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
  const current = document.getElementById(STYLE_ID)
  if (current) {
    // 热替换会复用页面，旧组件插入的样式节点仍在。
    if (current.textContent !== UNIFIED_CSS) current.textContent = UNIFIED_CSS
    return
  }
  const el = document.createElement('style')
  el.id = STYLE_ID
  el.textContent = UNIFIED_CSS
  document.head.appendChild(el)
}
