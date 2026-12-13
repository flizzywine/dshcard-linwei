// 《同居女友（林微）· MVU》浏览器侧「随身手机」拟真手机 UI
// 纯 CSS/SVG 实现（零外部图片资产），参考原程序主导卡 iPhone 灵动岛外壳质感，
// 自适应浅色/深色主题，直接嵌入酒馆状态栏并同步提供独立侧栏面板与输入框快捷入口。
window.__ModuleLoader__.load({
  id: 'linwei-mvu-controller',
  factory: require => {
    const React = require('react')
    const { useState, useEffect, useCallback, useRef } = React
    const h = React.createElement

    const PLUGIN = 'linwei-mvu-controller'
    const PANEL_ID = 'linwei-phone'
    const STYLE_ID = 'linwei-phone-styles-v2'
    const PHONE_ICON_PATH =
      'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 2v13h10V4H7zm5 15.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2z'
    const QUICK_EMOJIS = ['😊', '😳', '😂', '🥺', '🍵', '🎨', '❤️', '🙏']

    const PHONE_CSS = `
/* ========== 外壳容器与主题变量 ========== */
.lw-phone-host {
  --lp-bezel-edge: #4e4c56;
  --lp-bezel-body: #111118;
  --lp-bezel-inner: #060609;
  --lp-screen-bg: linear-gradient(168deg, #faf7fc 0%, #f3eff8 58%, #ece7f4 100%);
  --lp-screen-ink: #1f1b2e;
  --lp-screen-muted: #68607d;
  --lp-screen-subtle: #8c84a3;
  --lp-topbar-bg: rgba(255, 255, 255, 0.78);
  --lp-topbar-border: rgba(31, 27, 46, 0.08);
  --lp-card-bg: rgba(255, 255, 255, 0.92);
  --lp-card-border: rgba(31, 27, 46, 0.09);
  --lp-bubble-her-bg: #ffffff;
  --lp-bubble-her-border: rgba(31, 27, 46, 0.08);
  --lp-bubble-her-ink: #1f1b2e;
  --lp-bubble-me-bg: linear-gradient(135deg, #34c759 0%, #1fb148 100%);
  --lp-bubble-me-ink: #ffffff;
  --lp-input-bg: rgba(255, 255, 255, 0.95);
  --lp-input-border: rgba(31, 27, 46, 0.14);
  --lp-tabbar-bg: rgba(252, 250, 255, 0.92);
  --lp-rose: #d95b90;
  --lp-violet: #7f6ae8;
  --lp-blue: #3b6fd8;
  --lp-ok: #1ea866;
  --lp-warn: #c47f17;
  --lp-err: #d64545;
  --lp-home-bar: rgba(31, 27, 46, 0.32);
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", sans-serif;
  box-sizing: border-box;
  width: 100%;
}
@media (prefers-color-scheme: dark) {
  .lw-phone-host {
    --lp-bezel-edge: #56535f;
    --lp-bezel-body: #0c0c12;
    --lp-bezel-inner: #050507;
    --lp-screen-bg: linear-gradient(165deg, #2a203b 0%, #171525 56%, #0f101a 100%);
    --lp-screen-ink: #f6f3ff;
    --lp-screen-muted: rgba(244, 239, 250, 0.72);
    --lp-screen-subtle: rgba(244, 239, 250, 0.48);
    --lp-topbar-bg: rgba(15, 14, 24, 0.72);
    --lp-topbar-border: rgba(255, 255, 255, 0.09);
    --lp-card-bg: rgba(255, 255, 255, 0.075);
    --lp-card-border: rgba(255, 255, 255, 0.1);
    --lp-bubble-her-bg: rgba(255, 255, 255, 0.13);
    --lp-bubble-her-border: rgba(255, 255, 255, 0.09);
    --lp-bubble-her-ink: #f6f3ff;
    --lp-input-bg: rgba(255, 255, 255, 0.1);
    --lp-input-border: rgba(255, 255, 255, 0.16);
    --lp-tabbar-bg: rgba(12, 12, 20, 0.86);
    --lp-rose: #f49bba;
    --lp-violet: #a79bff;
    --lp-blue: #8ec5ff;
    --lp-ok: #5be09d;
    --lp-warn: #f6c453;
    --lp-err: #ff9c9c;
    --lp-home-bar: rgba(255, 255, 255, 0.5);
  }
}
[data-theme="dark"] .lw-phone-host,
.dark .lw-phone-host {
  --lp-bezel-edge: #56535f;
  --lp-bezel-body: #0c0c12;
  --lp-bezel-inner: #050507;
  --lp-screen-bg: linear-gradient(165deg, #2a203b 0%, #171525 56%, #0f101a 100%);
  --lp-screen-ink: #f6f3ff;
  --lp-screen-muted: rgba(244, 239, 250, 0.72);
  --lp-screen-subtle: rgba(244, 239, 250, 0.48);
  --lp-topbar-bg: rgba(15, 14, 24, 0.72);
  --lp-topbar-border: rgba(255, 255, 255, 0.09);
  --lp-card-bg: rgba(255, 255, 255, 0.075);
  --lp-card-border: rgba(255, 255, 255, 0.1);
  --lp-bubble-her-bg: rgba(255, 255, 255, 0.13);
  --lp-bubble-her-border: rgba(255, 255, 255, 0.09);
  --lp-bubble-her-ink: #f6f3ff;
  --lp-input-bg: rgba(255, 255, 255, 0.1);
  --lp-input-border: rgba(255, 255, 255, 0.16);
  --lp-tabbar-bg: rgba(12, 12, 20, 0.86);
  --lp-rose: #f49bba;
  --lp-violet: #a79bff;
  --lp-blue: #8ec5ff;
  --lp-ok: #5be09d;
  --lp-warn: #f6c453;
  --lp-err: #ff9c9c;
  --lp-home-bar: rgba(255, 255, 255, 0.5);
}
.lw-phone-host * { box-sizing: border-box; }

.lw-phone-panel-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  height: 100%;
  min-height: 0;
  padding: 8px;
}
.lw-phone-embed-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
}
.lw-embed-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 2px 2px 0;
  font-size: 11.5px;
  color: var(--dsw-alias-label-secondary, inherit);
}
.lw-embed-actions {
  display: flex;
  align-items: center;
  gap: 5px;
}
.lw-mini-btn {
  appearance: none;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 128, 148, 0.28));
  background: var(--dsw-alias-bg-layer-1, rgba(128, 128, 148, 0.08));
  color: var(--dsw-alias-label-primary, inherit);
  border-radius: 999px;
  padding: 2px 8px;
  font: inherit;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
.lw-mini-btn:hover { opacity: 0.88; }

/* ========== iPhone 拟真外壳 ========== */
.lw-iphone {
  position: relative;
  width: 100%;
  max-width: 390px;
  margin: 0 auto;
  border: 2.5px solid var(--lp-bezel-edge);
  border-radius: 32px;
  padding: 5px;
  background: var(--lp-bezel-body);
  box-shadow:
    0 12px 30px rgba(0, 0, 0, 0.34),
    inset 0 0 0 1px rgba(255, 255, 255, 0.1);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.lw-iphone.is-full {
  flex: 1 1 auto;
  height: 100%;
  min-height: 420px;
}
.lw-iphone.is-embedded {
  height: 500px;
  max-height: 68vh;
  min-height: 380px;
}
.lw-iphone::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: 28px;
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
  border-radius: 24px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background: var(--lp-screen-bg);
  color: var(--lp-screen-ink);
}

/* 顶部系统状态栏 + 灵动岛 */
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
.lw-sys-icons {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  font-size: 10px;
  opacity: 0.88;
}

/* App 顶部导航栏 */
.lw-appbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 6px 12px 7px;
  border-bottom: 1px solid var(--lp-topbar-border);
  background: var(--lp-topbar-bg);
  backdrop-filter: blur(10px);
  flex: none;
}
.lw-appbar-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 700;
  min-width: 0;
}
.lw-presence-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 600;
  border: 1px solid var(--lp-card-border);
  background: var(--lp-card-bg);
  color: var(--lp-screen-muted);
  white-space: nowrap;
}
.lw-presence-pill.is-online { color: var(--lp-ok); border-color: color-mix(in srgb, var(--lp-ok) 36%, transparent); }
.lw-presence-pill.is-bath { color: var(--lp-warn); border-color: color-mix(in srgb, var(--lp-warn) 40%, transparent); }
.lw-presence-pill.is-sleep { color: var(--lp-screen-muted); }
.lw-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  flex: none;
}
.lw-appbar-btn {
  appearance: none;
  border: 1px solid var(--lp-card-border);
  background: var(--lp-card-bg);
  color: var(--lp-screen-ink);
  border-radius: 999px;
  padding: 3px 9px;
  font: inherit;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
.lw-appbar-btn:hover { opacity: 0.85; }
.lw-appbar-btn.is-accent {
  background: linear-gradient(135deg, #d95b90, #7f6ae8);
  border-color: transparent;
  color: #fff;
}

/* 提示条 */
.lw-banner {
  margin: 6px 10px 0;
  padding: 6px 9px;
  border-radius: 10px;
  font-size: 11px;
  line-height: 1.45;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 6px;
  flex: none;
  border: 1px solid var(--lp-card-border);
  background: var(--lp-card-bg);
}
.lw-banner.is-warn {
  color: var(--lp-warn);
  border-color: color-mix(in srgb, var(--lp-warn) 42%, transparent);
  background: color-mix(in srgb, var(--lp-warn) 12%, transparent);
}
.lw-banner.is-err {
  color: var(--lp-err);
  border-color: color-mix(in srgb, var(--lp-err) 42%, transparent);
  background: color-mix(in srgb, var(--lp-err) 12%, transparent);
}
.lw-banner-x {
  appearance: none;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font-size: 13px;
  line-height: 1;
  padding: 0 2px;
}

/* 主内容区 */
.lw-body {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* 头像徽章 */
.lw-avatar {
  width: 26px;
  height: 26px;
  border-radius: 8px;
  display: grid;
  place-items: center;
  font-size: 12px;
  font-weight: 800;
  flex: none;
  color: #fff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.16);
}
.lw-avatar.is-linwei {
  background: linear-gradient(135deg, #f48fb8, #8b7ae8);
}
.lw-avatar.is-chenyan {
  background: linear-gradient(135deg, #38bdf8, #22c55e);
}

/* ========== 微信聊天流 ========== */
.lw-chat-list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 10px 10px 8px;
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.lw-empty {
  margin: 14px 4px;
  padding: 16px 12px;
  text-align: center;
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--lp-screen-subtle);
  border: 1px dashed var(--lp-card-border);
  border-radius: 14px;
}
.lw-msg-row {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  width: 100%;
}
.lw-msg-row.is-self { flex-direction: row-reverse; }
.lw-msg-col {
  display: flex;
  flex-direction: column;
  max-width: 78%;
  gap: 2px;
}
.lw-msg-row.is-self .lw-msg-col { align-items: flex-end; }
.lw-msg-row.is-other .lw-msg-col { align-items: flex-start; }
.lw-bubble {
  padding: 7px 11px;
  font-size: 12px;
  line-height: 1.48;
  word-break: break-word;
  white-space: pre-wrap;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
}
.lw-msg-row.is-self .lw-bubble {
  border-radius: 15px 15px 4px 15px;
  background: var(--lp-bubble-me-bg);
  color: var(--lp-bubble-me-ink);
}
.lw-msg-row.is-other .lw-bubble {
  border-radius: 15px 15px 15px 4px;
  background: var(--lp-bubble-her-bg);
  border: 1px solid var(--lp-bubble-her-border);
  color: var(--lp-bubble-her-ink);
}
.lw-msg-foot {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 9.5px;
  color: var(--lp-screen-subtle);
  padding: 0 2px;
}
.lw-unread-tag {
  color: var(--lp-warn);
  font-weight: 700;
}

/* 快捷表情条 + 微信输入条 */
.lw-emoji-bar {
  display: flex;
  gap: 4px;
  padding: 4px 9px 2px;
  overflow-x: auto;
  border-top: 1px solid var(--lp-topbar-border);
  background: var(--lp-topbar-bg);
  flex: none;
}
.lw-emoji-btn {
  appearance: none;
  border: 0;
  background: var(--lp-card-bg);
  border-radius: 7px;
  padding: 2px 6px;
  font-size: 12.5px;
  cursor: pointer;
  flex: none;
}
.lw-emoji-btn:hover { transform: scale(1.08); }
.lw-composer {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 9px 7px;
  background: var(--lp-topbar-bg);
  flex: none;
}
.lw-pill-input {
  flex: 1 1 auto;
  min-width: 0;
  border-radius: 999px;
  border: 1px solid var(--lp-input-border);
  background: var(--lp-input-bg);
  color: var(--lp-screen-ink);
  font: inherit;
  font-size: 12px;
  padding: 6px 11px;
  outline: none;
}
.lw-pill-input:focus-visible {
  border-color: var(--lp-rose);
}
.lw-send-circle {
  appearance: none;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 0;
  background: linear-gradient(135deg, #34c759, #1fb148);
  color: #fff;
  font-size: 14px;
  font-weight: 800;
  display: grid;
  place-items: center;
  cursor: pointer;
  flex: none;
}
.lw-send-circle:disabled { opacity: 0.42; cursor: not-allowed; }

/* ========== 朋友圈页 ========== */
.lw-moments-scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 10px;
}
.lw-cover {
  position: relative;
  padding: 14px 12px 12px;
  background: linear-gradient(135deg, rgba(244, 114, 182, 0.85) 0%, rgba(139, 92, 246, 0.88) 100%);
  color: #fff;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 10px;
  flex: none;
}
.lw-cover-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.lw-cover-name {
  font-size: 14px;
  font-weight: 800;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.2);
}
.lw-cover-bio {
  font-size: 10.5px;
  opacity: 0.9;
}
.lw-post-box {
  margin: 0 10px;
  padding: 9px;
  border-radius: 12px;
  border: 1px solid color-mix(in srgb, var(--lp-rose) 48%, transparent);
  background: var(--lp-card-bg);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.lw-textarea {
  width: 100%;
  min-height: 54px;
  resize: vertical;
  border-radius: 9px;
  border: 1px solid var(--lp-input-border);
  background: var(--lp-input-bg);
  color: var(--lp-screen-ink);
  font: inherit;
  font-size: 12px;
  padding: 6px 8px;
  outline: none;
}
.lw-post-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}
.lw-check {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10.5px;
  color: var(--lp-screen-muted);
  cursor: pointer;
}
.lw-moment-card {
  margin: 0 10px;
  padding: 9px 10px;
  border-radius: 13px;
  border: 1px solid var(--lp-card-border);
  background: var(--lp-card-bg);
  display: flex;
  gap: 8px;
}
.lw-moment-main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.lw-moment-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
}
.lw-moment-author {
  font-size: 12px;
  font-weight: 700;
  color: var(--lp-rose);
}
.lw-moment-author.is-chenyan { color: var(--lp-ok); }
.lw-moment-time {
  font-size: 10px;
  color: var(--lp-screen-subtle);
}
.lw-moment-text {
  font-size: 12px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
}
.lw-moment-loc {
  font-size: 10.5px;
  color: var(--lp-blue);
}
.lw-moment-ops {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-top: 2px;
}
.lw-op-btn {
  appearance: none;
  border: 1px solid var(--lp-card-border);
  background: transparent;
  color: var(--lp-screen-muted);
  border-radius: 999px;
  padding: 2px 8px;
  font: inherit;
  font-size: 10.5px;
  font-weight: 600;
  cursor: pointer;
}
.lw-op-btn:hover { background: var(--lp-input-bg); color: var(--lp-screen-ink); }
.lw-op-btn.is-liked {
  color: var(--lp-rose);
  border-color: color-mix(in srgb, var(--lp-rose) 45%, transparent);
  background: color-mix(in srgb, var(--lp-rose) 12%, transparent);
}
.lw-social-box {
  margin-top: 2px;
  padding: 5px 8px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--lp-screen-ink) 5%, transparent);
  font-size: 11px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.lw-likes-line { color: var(--lp-rose); font-weight: 600; }
.lw-cmt-author { font-weight: 700; color: var(--lp-screen-ink); }
.lw-cmt-time { margin-left: 5px; font-size: 9.5px; color: var(--lp-screen-subtle); }
.lw-cmt-form {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-top: 4px;
}
.lw-cmt-row {
  display: flex;
  gap: 5px;
  align-items: center;
}

/* ========== 手机主屏（点底部 Home 条可切换） ========== */
.lw-homescreen {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  padding: 18px 16px 12px;
}
.lw-lock-clock { text-align: center; }
.lw-lock-time { font-size: 40px; font-weight: 700; letter-spacing: -1px; line-height: 1; font-variant-numeric: tabular-nums; }
.lw-lock-date { font-size: 11.5px; color: var(--lp-screen-muted); margin-top: 5px; }
.lw-app-grid {
  display: flex;
  justify-content: center;
  gap: 28px;
  width: 100%;
}
.lw-app-icon-btn {
  position: relative;
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--lp-screen-ink);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  font: inherit;
  font-size: 11px;
  font-weight: 600;
}
.lw-app-tile {
  width: 52px;
  height: 52px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  font-size: 24px;
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.24);
}
.lw-app-tile.is-wx { background: linear-gradient(180deg, #5bf675, #0cbd2a); }
.lw-app-tile.is-pyq { background: linear-gradient(135deg, #f472b6, #8b5cf6); }
.lw-red-dot {
  position: absolute;
  top: -4px;
  right: -2px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: #ff3b30;
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  display: grid;
  place-items: center;
}

/* ========== 底部 App Tab 栏 + Home 指示条 ========== */
.lw-tabbar {
  display: grid;
  grid-template-columns: 1fr 1fr;
  border-top: 1px solid var(--lp-topbar-border);
  background: var(--lp-tabbar-bg);
  backdrop-filter: blur(10px);
  flex: none;
}
.lw-tabbar-btn {
  position: relative;
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--lp-screen-muted);
  padding: 6px 4px 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  font: inherit;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}
.lw-tabbar-btn.is-active { color: var(--lp-rose); }
.lw-tabbar-badge {
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 999px;
  background: #ff3b30;
  color: #fff;
  font-size: 9.5px;
  font-weight: 700;
  display: inline-grid;
  place-items: center;
}
.lw-home-bar {
  appearance: none;
  border: 0;
  background: var(--lp-tabbar-bg);
  height: 16px;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex: none;
}
.lw-home-bar i {
  display: block;
  width: 92px;
  height: 4px;
  border-radius: 999px;
  background: var(--lp-home-bar);
}

/* 正文底部轻提醒条 */
.lw-turn-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--dsh-tavern-accent-border, rgba(217, 91, 144, 0.38));
  background: var(--dsh-tavern-accent-soft, rgba(217, 91, 144, 0.1));
  color: var(--dsw-alias-label-primary, inherit);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}
.lw-turn-pill:hover { opacity: 0.88; }
`

    function ensureStyles() {
      if (typeof document === 'undefined') return
      if (document.getElementById(STYLE_ID)) return
      const el = document.createElement('style')
      el.id = STYLE_ID
      el.textContent = PHONE_CSS
      document.head.appendChild(el)
    }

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

    function PhoneDevice({ ui, gameId, embedded = false }) {
      const [app, setApp] = useState('wechat') // 'wechat' | 'moments' | 'home'
      const [data, setData] = useState(null)
      const [loading, setLoading] = useState(true)
      const [busy, setBusy] = useState(false)
      const [notice, setNotice] = useState(null)

      const [chatDraft, setChatDraft] = useState('')
      const listRef = useRef(null)

      const [posting, setPosting] = useState(false)
      const [postText, setPostText] = useState('')
      const [postLoc, setPostLoc] = useState('')
      const [postSync, setPostSync] = useState(true)

      const [commentTarget, setCommentTarget] = useState('')
      const [commentText, setCommentText] = useState('')
      const [commentSync, setCommentSync] = useState(true)

      useEffect(() => {
        if (!gameId) {
          setLoading(false)
          return
        }
        let alive = true
        setLoading(true)
        const safeLoad = () => {
          if (!gameId || !alive) return
          call(ui, 'phone:state', { gameId })
            .then(res => {
              if (alive) {
                setData(res)
                setLoading(false)
              }
            })
            .catch(() => {
              if (alive) setLoading(false)
            })
        }
        safeLoad()
        let stop = null
        try {
          stop = ui.watchState?.(gameId, 'phone', safeLoad)
        } catch {}
        return () => {
          alive = false
          try {
            stop?.()
          } catch {}
        }
      }, [ui, gameId])

      useEffect(() => {
        if (app !== 'wechat' || !gameId) return
        if ((data?.phone?.unreadFromLinwei || 0) > 0) {
          call(ui, 'phone:wechat-read', { gameId })
            .then(res => {
              if (res?.phone) setData(prev => (prev ? { ...prev, phone: res.phone } : prev))
            })
            .catch(() => {})
        }
      }, [app, gameId, data?.phone?.unreadFromLinwei, ui])

      useEffect(() => {
        if (app === 'wechat' && listRef.current) {
          listRef.current.scrollTop = listRef.current.scrollHeight
        }
      }, [app, data?.phone?.messages?.length])

      const phone = data?.phone || { messages: [], moments: [], unreadFromLinwei: 0 }
      const context = data?.context || {
        day: 1,
        weekday: '周一',
        clock: '12:00',
        gameTime: '第1天 12:00',
        presence: '同处一室',
        unavailableReason: '',
      }
      const status = presenceMeta(context)
      const unread = phone.unreadFromLinwei || 0
      const clockShort = String(context.clock || '12:00').slice(0, 5)

      const handleSendWechat = async () => {
        const text = chatDraft.trim()
        if (!text || busy || !gameId) return
        setBusy(true)
        setNotice(null)
        try {
          const res = await call(ui, 'phone:wechat-send', { gameId, text })
          setChatDraft('')
          if (res?.phone) setData(prev => ({ ...(prev || {}), phone: res.phone, context: res.context || context }))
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

      const handleToggleLike = async momentId => {
        if (busy || !gameId) return
        setBusy(true)
        try {
          const res = await call(ui, 'phone:moment-like', { gameId, momentId })
          if (res?.phone) setData(prev => ({ ...(prev || {}), phone: res.phone, context: res.context || context }))
        } catch (err) {
          setNotice({ type: 'err', text: String(err?.message || err || '点赞失败') })
        } finally {
          setBusy(false)
        }
      }

      const handlePostMoment = async () => {
        const text = postText.trim()
        if (!text || busy || !gameId) return
        setBusy(true)
        setNotice(null)
        try {
          const res = await call(ui, 'phone:moment-post', {
            gameId,
            text,
            location: postLoc.trim(),
            syncToChat: postSync,
          })
          setPostText('')
          setPostLoc('')
          setPosting(false)
          if (res?.phone) setData(prev => ({ ...(prev || {}), phone: res.phone, context: res.context || context }))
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
        if (!text || busy || !gameId) return
        setBusy(true)
        setNotice(null)
        try {
          const res = await call(ui, 'phone:moment-comment', {
            gameId,
            momentId,
            text,
            syncToChat: commentSync,
          })
          setCommentText('')
          setCommentTarget('')
          if (res?.phone) setData(prev => ({ ...(prev || {}), phone: res.phone, context: res.context || context }))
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

      return h('div', { className: 'lw-iphone ' + (embedded ? 'is-embedded' : 'is-full') },
        h('div', { className: 'lw-screen' },
          // iPhone 顶部状态栏 + 灵动岛
          h('div', { className: 'lw-statusbar' },
            h('span', null, clockShort),
            h('div', { className: 'lw-island', 'aria-hidden': true }),
            h('span', { className: 'lw-sys-icons' },
              h(SignalIcon),
              h('span', null, '5G'),
              h(BatteryIcon))),

          // 页面内容
          !gameId
            ? h('div', { className: 'lw-body' }, h('div', { className: 'lw-empty' }, '请先进入一局对话。'))
            : loading
              ? h('div', { className: 'lw-body' }, h('div', { className: 'lw-empty' }, '正在同步随身手机…'))
              : app === 'home'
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
                    h('div', { style: { fontSize: 10.5, opacity: 0.6 } }, '点击图标进入 · 点击底部横条回主屏'))
                : app === 'wechat'
                  ? h('div', { className: 'lw-body' },
                      h('div', { className: 'lw-appbar' },
                        h('div', { className: 'lw-appbar-title' },
                          h('span', null, '林微'),
                          h('span', { className: `lw-presence-pill ${status.cls}` },
                            h('span', { className: 'lw-dot' }),
                            status.label)),
                        h('span', { style: { fontSize: 10.5, opacity: 0.62 } }, `第${context.day || 1}天`)),

                      notice
                        ? h('div', { className: `lw-banner is-${notice.type}`, role: notice.type === 'err' ? 'alert' : 'status' },
                            h('span', null, notice.text),
                            h('button', { type: 'button', className: 'lw-banner-x', 'aria-label': '关闭', onClick: () => setNotice(null) }, '×'))
                        : null,

                      h('div', { className: 'lw-chat-list', ref: listRef },
                        phone.messages.length === 0
                          ? h('div', { className: 'lw-empty' },
                              '还没有微信聊天记录。',
                              h('br'),
                              context.unavailableReason
                                ? `林微此刻${context.unavailableReason}，消息会先留作未读（0 Token）。`
                                : '发一条微信，会在主对话里自然触发林微回复。')
                          : phone.messages.map(msg => {
                              const self = msg.sender === 'chenyan'
                              const unreadTag = self
                                ? (msg.status === 'unread'
                                    ? (msg.heldReason ? `未读·${msg.heldReason}` : '未读')
                                    : '已读')
                                : ''
                              return h('div', { key: msg.id, className: 'lw-msg-row ' + (self ? 'is-self' : 'is-other') },
                                h('span', { className: 'lw-avatar ' + (self ? 'is-chenyan' : 'is-linwei') }, self ? '陈' : '微'),
                                h('div', { className: 'lw-msg-col' },
                                  h('div', { className: 'lw-bubble' }, msg.text, msg.emoji ? ` ${msg.emoji}` : ''),
                                  h('div', { className: 'lw-msg-foot' },
                                    h('span', null, msg.gameTime),
                                    unreadTag
                                      ? h('span', { className: msg.status === 'unread' ? 'lw-unread-tag' : '' }, unreadTag)
                                      : null)))
                            })),

                      h('div', { className: 'lw-emoji-bar' },
                        QUICK_EMOJIS.map(em => h('button', {
                          key: em,
                          type: 'button',
                          className: 'lw-emoji-btn',
                          disabled: busy,
                          onClick: () => setChatDraft(prev => prev + em),
                        }, em))),

                      h('div', { className: 'lw-composer' },
                        h('input', {
                          type: 'text',
                          className: 'lw-pill-input',
                          placeholder: context.unavailableReason
                            ? `林微${context.unavailableReason}（发后留作未读）…`
                            : '发微信给林微…',
                          value: chatDraft,
                          disabled: busy,
                          onChange: e => setChatDraft(e.target.value),
                          onKeyDown: e => {
                            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent?.isComposing) {
                              e.preventDefault()
                              handleSendWechat()
                            }
                          },
                        }),
                        h('button', {
                          type: 'button',
                          className: 'lw-send-circle',
                          title: '发送微信',
                          disabled: busy || !chatDraft.trim(),
                          onClick: handleSendWechat,
                        }, '↑')))
                  : h('div', { className: 'lw-body' },
                      h('div', { className: 'lw-appbar' },
                        h('div', { className: 'lw-appbar-title' }, '朋友圈'),
                        h('button', {
                          type: 'button',
                          className: 'lw-appbar-btn is-accent',
                          onClick: () => setPosting(v => !v),
                        }, posting ? '收起' : '＋ 发动态')),

                      notice
                        ? h('div', { className: `lw-banner is-${notice.type}`, role: notice.type === 'err' ? 'alert' : 'status' },
                            h('span', null, notice.text),
                            h('button', { type: 'button', className: 'lw-banner-x', 'aria-label': '关闭', onClick: () => setNotice(null) }, '×'))
                        : null,

                      h('div', { className: 'lw-moments-scroll' },
                        h('div', { className: 'lw-cover' },
                          h('div', { className: 'lw-cover-meta' },
                            h('div', { className: 'lw-cover-name' }, '林微'),
                            h('div', { className: 'lw-cover-bio' }, '把画架摆在落地窗边，等风也等光。')),
                          h('span', { className: 'lw-avatar is-linwei', style: { width: 36, height: 36, fontSize: 15, borderRadius: 11 } }, '微')),

                        posting
                          ? h('div', { className: 'lw-post-box' },
                              h('textarea', {
                                className: 'lw-textarea',
                                placeholder: '记录此刻想发的朋友圈…',
                                value: postText,
                                disabled: busy,
                                onChange: e => setPostText(e.target.value),
                              }),
                              h('input', {
                                type: 'text',
                                className: 'lw-pill-input',
                                placeholder: '可选定位（如 客厅沙发 / 街角咖啡馆）',
                                value: postLoc,
                                disabled: busy,
                                onChange: e => setPostLoc(e.target.value),
                              }),
                              h('div', { className: 'lw-post-foot' },
                                h('label', { className: 'lw-check' },
                                  h('input', {
                                    type: 'checkbox',
                                    checked: postSync,
                                    onChange: e => setPostSync(e.target.checked),
                                  }),
                                  '同步进主对话'),
                                h('button', {
                                  type: 'button',
                                  className: 'lw-appbar-btn is-accent',
                                  disabled: busy || !postText.trim(),
                                  onClick: handlePostMoment,
                                }, '发布')))
                          : null,

                        phone.moments.length === 0
                          ? h('div', { className: 'lw-empty' }, '朋友圈暂时还没有动态。')
                          : phone.moments.map(mom => {
                              const isChenyan = mom.author === 'chenyan'
                              const liked = Array.isArray(mom.likes) && mom.likes.includes('陈言')
                              const commenting = commentTarget === mom.id
                              return h('div', { key: mom.id, className: 'lw-moment-card' },
                                h('span', { className: 'lw-avatar ' + (isChenyan ? 'is-chenyan' : 'is-linwei') }, isChenyan ? '陈' : '微'),
                                h('div', { className: 'lw-moment-main' },
                                  h('div', { className: 'lw-moment-head' },
                                    h('span', { className: 'lw-moment-author' + (isChenyan ? ' is-chenyan' : '') }, mom.authorName || (isChenyan ? '陈言' : '林微')),
                                    h('span', { className: 'lw-moment-time' }, mom.gameTime)),
                                  h('div', { className: 'lw-moment-text' }, mom.text),
                                  mom.location ? h('div', { className: 'lw-moment-loc' }, `📍 ${mom.location}`) : null,
                                  h('div', { className: 'lw-moment-ops' },
                                    h('button', {
                                      type: 'button',
                                      className: 'lw-op-btn' + (liked ? ' is-liked' : ''),
                                      disabled: busy,
                                      onClick: () => handleToggleLike(mom.id),
                                    }, liked ? `♥ 已赞 (${mom.likes.length})` : `♡ 赞${mom.likes.length ? ` (${mom.likes.length})` : ''}`),
                                    h('button', {
                                      type: 'button',
                                      className: 'lw-op-btn',
                                      disabled: busy,
                                      onClick: () => {
                                        setCommentTarget(commenting ? '' : mom.id)
                                        setCommentText('')
                                      },
                                    }, commenting ? '取消' : `评论${mom.comments.length ? ` (${mom.comments.length})` : ''}`)),
                                  (mom.likes.length > 0 || mom.comments.length > 0)
                                    ? h('div', { className: 'lw-social-box' },
                                        mom.likes.length > 0 ? h('div', { className: 'lw-likes-line' }, `♥ ${mom.likes.join('、')}`) : null,
                                        mom.comments.map(cmt => h('div', { key: cmt.id },
                                          h('span', { className: 'lw-cmt-author' }, `${cmt.authorName}：`),
                                          h('span', null, cmt.text),
                                          h('span', { className: 'lw-cmt-time' }, cmt.gameTime))))
                                    : null,
                                  commenting
                                    ? h('div', { className: 'lw-cmt-form' },
                                        h('div', { className: 'lw-cmt-row' },
                                          h('input', {
                                            type: 'text',
                                            className: 'lw-pill-input',
                                            placeholder: '写一条评论…',
                                            value: commentText,
                                            disabled: busy,
                                            onChange: e => setCommentText(e.target.value),
                                            onKeyDown: e => {
                                              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent?.isComposing) {
                                                e.preventDefault()
                                                handleCommentMoment(mom.id)
                                              }
                                            },
                                          }),
                                          h('button', {
                                            type: 'button',
                                            className: 'lw-appbar-btn is-accent',
                                            disabled: busy || !commentText.trim(),
                                            onClick: () => handleCommentMoment(mom.id),
                                          }, '发')),
                                        h('label', { className: 'lw-check' },
                                          h('input', {
                                            type: 'checkbox',
                                            checked: commentSync,
                                            onChange: e => setCommentSync(e.target.checked),
                                          }),
                                          '带入主对话互动'))
                                    : null))
                            }))),

          // 底部 App Tab 栏
          h('div', { className: 'lw-tabbar', role: 'tablist' },
            h('button', {
              type: 'button',
              role: 'tab',
              'aria-selected': app === 'wechat',
              className: 'lw-tabbar-btn' + (app === 'wechat' ? ' is-active' : ''),
              onClick: () => setApp('wechat'),
            }, '💬 微信', unread > 0 ? h('span', { className: 'lw-tabbar-badge' }, String(unread)) : null),
            h('button', {
              type: 'button',
              role: 'tab',
              'aria-selected': app === 'moments',
              className: 'lw-tabbar-btn' + (app === 'moments' ? ' is-active' : ''),
              onClick: () => setApp('moments'),
            }, `✨ 朋友圈 (${phone.moments.length})`)),

          // iOS 底部 Home 指示条
          h('button', {
            type: 'button',
            className: 'lw-home-bar',
            title: app === 'home' ? '回到微信' : '返回手机主屏',
            onClick: () => setApp(prev => (prev === 'home' ? 'wechat' : 'home')),
          }, h('i'))))
    }

    function PhonePanel({ ui, gameId }) {
      return h('div', { className: 'lw-phone-host lw-phone-panel-wrap' },
        h(PhoneDevice, { ui, gameId, embedded: false }))
    }

    function PhoneStatusSection({ ui, gameId }) {
      const [expanded, setExpanded] = useState(true)
      if (!gameId) return null
      const openFull = () => {
        if (typeof ui?.openPanel === 'function') {
          Promise.resolve(ui.openPanel(PANEL_ID, gameId)).catch(() => {})
        }
      }
      return h('div', { className: 'lw-phone-host lw-phone-embed-wrap' },
        h('div', { className: 'lw-embed-head' },
          h('span', null, '📱 随身手机 · 微信 / 朋友圈'),
          h('div', { className: 'lw-embed-actions' },
            h('button', {
              type: 'button',
              className: 'lw-mini-btn',
              onClick: () => setExpanded(v => !v),
            }, expanded ? '收起' : '展开手机'),
            typeof ui?.openPanel === 'function'
              ? h('button', { type: 'button', className: 'lw-mini-btn', onClick: openFull }, '独立页 ↗')
              : null)),
        expanded ? h(PhoneDevice, { ui, gameId, embedded: true }) : null)
    }

    return {
      name: PLUGIN,
      inject: ['tavernUi'],
      apply(ctx) {
        const ui = ctx.tavernUi
        if (!ui || typeof ui.registerPanel !== 'function') return
        ensureStyles()
        const openPhone = gameId => {
          if (typeof ui.openPanel === 'function') {
            Promise.resolve(ui.openPanel(PANEL_ID, gameId)).catch(() => {})
          }
        }
        try {
          ui.registerPanel({
            id: PANEL_ID,
            title: '随身手机',
            icon: PHONE_ICON_PATH,
            render: ({ gameId }) => h(PhonePanel, { ui, gameId }),
          })
        } catch {}
        if (typeof ui.registerStatusSection === 'function') {
          try {
            ui.registerStatusSection({
              id: PANEL_ID,
              title: '随身手机',
              render: function RenderLinweiPhoneStatus({ gameId }) {
                return PhoneStatusSection({ ui, gameId })
              },
            })
          } catch {}
        }
        if (typeof ui.registerComposerAction === 'function') {
          try {
            ui.registerComposerAction({
              id: 'linwei-phone-action',
              label: '📱 随身手机',
              when: ({ gameId }) => Boolean(gameId),
              run: ({ gameId }) => openPhone(gameId),
            })
          } catch {}
        }
        if (typeof ui.registerTurnView === 'function' && typeof ui.watchState === 'function') {
          try {
            const states = new Map()
            const watched = new Set()
            ui.registerTurnView({
              id: 'linwei-phone-badge',
              label: '随身手机未读提示',
              placement: 'after',
              render({ gameId, settled }) {
                if (!settled || !gameId) return null
                const key = String(gameId)
                if (!watched.has(key)) {
                  watched.add(key)
                  try {
                    ui.watchState(gameId, 'phone', data => {
                      if (data) states.set(key, data)
                    })
                  } catch {
                    watched.delete(key)
                  }
                  return null
                }
                const st = states.get(key)
                const unread = Number(st?.unreadFromLinwei) || 0
                if (unread <= 0) return null
                return h('button', {
                  type: 'button',
                  className: 'lw-turn-pill',
                  onClick: () => openPhone(gameId),
                }, `📱 林微发来 ${unread} 条新微信 · 点击查看`)
              },
            })
          } catch {}
        }
      },
      __test: {
        PLUGIN,
        PANEL_ID,
        STYLE_ID,
        PHONE_ICON_PATH,
        PHONE_CSS,
        PhoneDevice,
        PhonePanel,
        PhoneStatusSection,
      },
    }
  },
})
