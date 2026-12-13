// 《同居女友（林微）· MVU》浏览器侧「随身手机」纯文字侧栏面板
// 零复杂美术资产，完全复用宿主 CSS 变量，自适应浅色/深色主题与窄宽侧栏。
window.__ModuleLoader__.load({
  id: 'linwei-mvu-controller',
  factory: require => {
    const React = require('react')
    const { useState, useEffect, useCallback, useRef } = React
    const h = React.createElement

    const PLUGIN = 'linwei-mvu-controller'
    const PANEL_ID = 'linwei-phone'
    const STYLE_ID = 'linwei-phone-styles'
    const PHONE_ICON_PATH =
      'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 2v13h10V4H7zm5 15.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2z'

    const PHONE_CSS = `
.lw-phone, .lw-phone-status {
  --lp-accent: var(--dsh-tavern-accent, var(--dsw-alias-brand-primary, #3b6fd8));
  --lp-accent-soft: var(--dsh-tavern-accent-soft, color-mix(in srgb, var(--lp-accent) 14%, transparent));
  --lp-accent-border: var(--dsh-tavern-accent-border, color-mix(in srgb, var(--lp-accent) 38%, transparent));
  --lp-ink: var(--dsw-alias-label-primary, var(--dsh-tavern-accent-ink, inherit));
  --lp-muted: var(--dsw-alias-label-secondary, var(--dsh-tavern-accent-muted, color-mix(in srgb, currentColor 64%, transparent)));
  --lp-subtle: var(--dsw-alias-label-tertiary, color-mix(in srgb, currentColor 48%, transparent));
  --lp-bg: var(--dsw-alias-bg-base, transparent);
  --lp-surface: var(--dsw-alias-bg-layer-1, color-mix(in srgb, currentColor 4%, transparent));
  --lp-surface-hover: var(--dsw-alias-interactive-bg-hover, color-mix(in srgb, currentColor 8%, transparent));
  --lp-input-bg: var(--dsw-specific-input-major, var(--dsw-alias-bg-base, color-mix(in srgb, currentColor 5%, transparent)));
  --lp-border: var(--dsw-alias-border-l2, color-mix(in srgb, currentColor 18%, transparent));
  --lp-border-soft: color-mix(in srgb, var(--lp-border) 68%, transparent);
  --lp-ok: var(--dsw-alias-state-success-primary, #248a68);
  --lp-warn: #c47f17;
  --lp-err: var(--dsh-tavern-accent-error, var(--dsw-static-red-500, #c64545));
  --lp-radius-sm: var(--dsh-tavern-radius-sm, 6px);
  --lp-radius-md: var(--dsh-tavern-radius-md, 8px);
  --lp-radius-lg: var(--dsh-tavern-radius-lg, 12px);
  color: var(--lp-ink);
  font-family: var(--dsh-tavern-font-sans, inherit);
  font-size: 12.5px;
  line-height: 1.5;
  box-sizing: border-box;
}
.lw-phone {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  padding: 10px;
  gap: 8px;
}
.lw-phone *, .lw-phone-status * { box-sizing: border-box; }

.lw-phone-status {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 9px 10px;
  border-radius: var(--lp-radius-lg);
  border: 1px solid var(--lp-border-soft);
  background: var(--lp-surface);
}
.lw-status-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}
.lw-status-meta {
  font-size: 11.5px;
  color: var(--lp-muted);
}
.lw-status-preview {
  padding: 5px 8px;
  border-radius: var(--lp-radius-sm);
  border: 1px solid var(--lp-border-soft);
  background: var(--lp-bg);
  font-size: 11.5px;
  color: var(--lp-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.lw-status-preview-who {
  font-weight: 600;
  color: var(--lp-muted);
  margin-right: 4px;
}
.lw-status-open {
  width: 100%;
}

.lw-phone-head {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 9px 10px;
  border-radius: var(--lp-radius-lg);
  border: 1px solid var(--lp-border-soft);
  background: var(--lp-surface);
  flex: none;
}
.lw-phone-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}
.lw-phone-title {
  font-size: 13.5px;
  font-weight: 700;
  letter-spacing: -0.1px;
}
.lw-phone-time {
  font-size: 11.5px;
  color: var(--lp-muted);
}
.lw-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  border: 1px solid var(--lp-border-soft);
  background: var(--lp-bg);
  color: var(--lp-muted);
  white-space: nowrap;
}
.lw-pill.is-online {
  color: var(--lp-ok);
  border-color: color-mix(in srgb, var(--lp-ok) 36%, transparent);
  background: color-mix(in srgb, var(--lp-ok) 10%, transparent);
}
.lw-pill.is-bath {
  color: var(--lp-warn);
  border-color: color-mix(in srgb, var(--lp-warn) 38%, transparent);
  background: color-mix(in srgb, var(--lp-warn) 11%, transparent);
}
.lw-pill.is-sleep {
  color: var(--lp-muted);
  border-color: var(--lp-border);
  background: color-mix(in srgb, currentColor 6%, transparent);
}
.lw-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  flex: none;
}
.lw-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 17px;
  height: 17px;
  padding: 0 5px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 700;
  background: var(--lp-accent);
  color: #fff;
}

.lw-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  flex: none;
}
.lw-tab {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 30px;
  padding: 4px 10px;
  border-radius: var(--lp-radius-md);
  border: 1px solid var(--lp-border);
  background: var(--lp-surface);
  color: var(--lp-muted);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.lw-tab:hover { background: var(--lp-surface-hover); color: var(--lp-ink); }
.lw-tab.is-active {
  background: var(--lp-accent-soft);
  border-color: var(--lp-accent-border);
  color: var(--lp-accent);
}

.lw-notice {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 9px;
  border-radius: var(--lp-radius-md);
  border: 1px solid var(--lp-border);
  background: var(--lp-surface);
  font-size: 11.5px;
  line-height: 1.45;
  flex: none;
}
.lw-notice.is-warn {
  color: var(--lp-warn);
  border-color: color-mix(in srgb, var(--lp-warn) 38%, transparent);
  background: color-mix(in srgb, var(--lp-warn) 10%, transparent);
}
.lw-notice.is-err {
  color: var(--lp-err);
  border-color: color-mix(in srgb, var(--lp-err) 42%, transparent);
  background: color-mix(in srgb, var(--lp-err) 10%, transparent);
}
.lw-notice-close {
  appearance: none;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  padding: 0 2px;
  font-size: 14px;
  line-height: 1;
}

.lw-body {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  gap: 8px;
}

/* 微信气泡流 */
.lw-chat-list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 4px 2px;
}
.lw-empty {
  padding: 20px 12px;
  text-align: center;
  color: var(--lp-subtle);
  font-size: 12px;
  border: 1px dashed var(--lp-border-soft);
  border-radius: var(--lp-radius-md);
}
.lw-msg {
  display: flex;
  flex-direction: column;
  max-width: 88%;
  gap: 2px;
}
.lw-msg.is-self { align-self: flex-end; align-items: flex-end; }
.lw-msg.is-other { align-self: flex-start; align-items: flex-start; }
.lw-msg-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 10.5px;
  color: var(--lp-subtle);
  padding: 0 2px;
}
.lw-bubble {
  padding: 7px 10px;
  border-radius: var(--lp-radius-md);
  border: 1px solid var(--lp-border-soft);
  background: var(--lp-surface);
  color: var(--lp-ink);
  word-break: break-word;
  white-space: pre-wrap;
}
.lw-msg.is-self .lw-bubble {
  background: var(--lp-accent-soft);
  border-color: var(--lp-accent-border);
}
.lw-status-tag {
  font-size: 10.5px;
  color: var(--lp-subtle);
}
.lw-status-tag.is-unread {
  color: var(--lp-warn);
  font-weight: 600;
}

.lw-composer {
  display: flex;
  gap: 6px;
  align-items: center;
  flex: none;
  padding-top: 4px;
  border-top: 1px solid var(--lp-border-soft);
}
.lw-input, .lw-textarea {
  width: 100%;
  min-width: 0;
  border-radius: var(--lp-radius-md);
  border: 1px solid var(--lp-border);
  background: var(--lp-input-bg);
  color: var(--lp-ink);
  font: inherit;
  font-size: 12px;
  line-height: 1.45;
  padding: 6px 9px;
}
.lw-input:focus-visible, .lw-textarea:focus-visible {
  outline: none;
  border-color: var(--lp-accent);
}
.lw-textarea { resize: vertical; min-height: 60px; }

.lw-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 28px;
  padding: 4px 10px;
  border-radius: var(--lp-radius-md);
  border: 1px solid var(--lp-border);
  background: var(--lp-input-bg);
  color: var(--lp-ink);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
}
.lw-btn:hover:not(:disabled) { background: var(--lp-surface-hover); }
.lw-btn:disabled { opacity: 0.48; cursor: not-allowed; }
.lw-btn.is-primary {
  background: var(--lp-accent-soft);
  border-color: var(--lp-accent-border);
  color: var(--lp-accent);
  font-weight: 600;
}
.lw-btn.is-sm {
  min-height: 24px;
  padding: 2px 8px;
  font-size: 11px;
  border-radius: var(--lp-radius-sm);
}
.lw-btn.is-liked {
  color: var(--lp-accent);
  border-color: var(--lp-accent-border);
  background: var(--lp-accent-soft);
}

/* 朋友圈 */
.lw-moments-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex: none;
}
.lw-moments-list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 8px;
}
.lw-post-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 9px 10px;
  border-radius: var(--lp-radius-md);
  border: 1px solid var(--lp-accent-border);
  background: var(--lp-surface);
  flex: none;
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
  gap: 5px;
  font-size: 11.5px;
  color: var(--lp-muted);
  cursor: pointer;
  user-select: none;
}
.lw-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 9px 10px;
  border-radius: var(--lp-radius-md);
  border: 1px solid var(--lp-border-soft);
  background: var(--lp-surface);
}
.lw-card-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}
.lw-card-author {
  font-weight: 700;
  font-size: 12.5px;
}
.lw-card-time {
  font-size: 11px;
  color: var(--lp-subtle);
}
.lw-card-loc {
  font-size: 11px;
  color: var(--lp-muted);
}
.lw-card-text {
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 12.5px;
}
.lw-card-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-top: 2px;
}
.lw-likes {
  font-size: 11.5px;
  color: var(--lp-muted);
  padding: 4px 7px;
  border-radius: var(--lp-radius-sm);
  background: var(--lp-bg);
  border: 1px solid var(--lp-border-soft);
}
.lw-comments {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 5px 7px;
  border-radius: var(--lp-radius-sm);
  background: var(--lp-bg);
  border: 1px solid var(--lp-border-soft);
  font-size: 11.5px;
}
.lw-comment-author {
  font-weight: 600;
  margin-right: 4px;
}
.lw-comment-time {
  margin-left: 6px;
  font-size: 10.5px;
  color: var(--lp-subtle);
}
.lw-comment-form {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-top: 4px;
  border-top: 1px dashed var(--lp-border-soft);
}
.lw-comment-row {
  display: flex;
  gap: 5px;
  align-items: center;
}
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
        } catch {
          // 降级到预填输入框
        }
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

    function PhonePanel({ ui, gameId }) {
      const [tab, setTab] = useState('wechat')
      const [data, setData] = useState(null)
      const [loading, setLoading] = useState(true)
      const [busy, setBusy] = useState(false)
      const [notice, setNotice] = useState(null)

      // 微信输入
      const [chatDraft, setChatDraft] = useState('')
      const listRef = useRef(null)

      // 朋友圈发帖
      const [posting, setPosting] = useState(false)
      const [postText, setPostText] = useState('')
      const [postLoc, setPostLoc] = useState('')
      const [postSync, setPostSync] = useState(true)

      // 朋友圈评论
      const [commentTarget, setCommentTarget] = useState('')
      const [commentText, setCommentText] = useState('')
      const [commentSync, setCommentSync] = useState(true)

      const load = useCallback(async () => {
        if (!gameId) return
        try {
          const res = await call(ui, 'phone:state', { gameId })
          setData(res)
        } catch (err) {
          setNotice({ type: 'err', text: String(err?.message || err || '读取手机数据失败') })
        } finally {
          setLoading(false)
        }
      }, [ui, gameId])

      useEffect(() => {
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

      // 切到微信页且有林微未读时自动清零未读角标
      useEffect(() => {
        if (tab !== 'wechat' || !gameId) return
        if ((data?.phone?.unreadFromLinwei || 0) > 0) {
          call(ui, 'phone:wechat-read', { gameId })
            .then(res => {
              if (res?.phone) setData(prev => (prev ? { ...prev, phone: res.phone } : prev))
            })
            .catch(() => {})
        }
      }, [tab, gameId, data?.phone?.unreadFromLinwei, ui])

      // 微信消息追加时滚动到底部
      useEffect(() => {
        if (tab === 'wechat' && listRef.current) {
          listRef.current.scrollTop = listRef.current.scrollHeight
        }
      }, [tab, data?.phone?.messages?.length])

      if (!gameId) {
        return h('div', { className: 'lw-phone' }, h('div', { className: 'lw-empty' }, '请先进入一局对话。'))
      }

      const phone = data?.phone || { messages: [], moments: [], unreadFromLinwei: 0 }
      const context = data?.context || { gameTime: '第1天 12:00', weekday: '周一', presence: '同处一室', unavailableReason: '' }
      const status = presenceMeta(context)
      const unread = phone.unreadFromLinwei || 0

      const handleSendWechat = async () => {
        const text = chatDraft.trim()
        if (!text || busy) return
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
        if (busy) return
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
        if (!text || busy) return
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
        if (!text || busy) return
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

      return h('div', { className: 'lw-phone' },
        // 顶部状态条
        h('div', { className: 'lw-phone-head' },
          h('div', { className: 'lw-phone-head-row' },
            h('span', { className: 'lw-phone-title' }, '随身手机 · 林微'),
            h('span', { className: `lw-pill ${status.cls}` },
              h('span', { className: 'lw-dot' }),
              status.label)),
          h('div', { className: 'lw-phone-head-row' },
            h('span', { className: 'lw-phone-time' }, `${context.gameTime}${context.weekday ? ' · ' + context.weekday : ''}`),
            unread > 0 ? h('span', { className: 'lw-badge', title: '林微未读消息' }, `${unread} 未读`) : null)),

        // Tab 切换
        h('div', { className: 'lw-tabs', role: 'tablist' },
          h('button', {
            type: 'button',
            role: 'tab',
            'aria-selected': tab === 'wechat',
            className: 'lw-tab' + (tab === 'wechat' ? ' is-active' : ''),
            onClick: () => setTab('wechat'),
          }, '微信', unread > 0 ? h('span', { className: 'lw-badge' }, String(unread)) : null),
          h('button', {
            type: 'button',
            role: 'tab',
            'aria-selected': tab === 'moments',
            className: 'lw-tab' + (tab === 'moments' ? ' is-active' : ''),
            onClick: () => setTab('moments'),
          }, `朋友圈 (${phone.moments.length})`)),

        // 提示条
        notice
          ? h('div', { className: `lw-notice is-${notice.type}`, role: notice.type === 'err' ? 'alert' : 'status' },
              h('span', null, notice.text),
              h('button', {
                type: 'button',
                className: 'lw-notice-close',
                'aria-label': '关闭提示',
                onClick: () => setNotice(null),
              }, '×'))
          : null,

        loading
          ? h('div', { className: 'lw-empty' }, '正在同步手机状态…')
          : tab === 'wechat'
            ? h('div', { className: 'lw-body' },
                h('div', { className: 'lw-chat-list', ref: listRef },
                  phone.messages.length === 0
                    ? h('div', { className: 'lw-empty' },
                        '还没有微信记录。',
                        h('br'),
                        context.unavailableReason
                          ? `林微此刻${context.unavailableReason}，发出的消息会先留作未读。`
                          : '给林微发条微信，会在主对话里自然触发她的回复。')
                    : phone.messages.map(msg => {
                        const self = msg.sender === 'chenyan'
                        const unreadTag = self
                          ? (msg.status === 'unread'
                              ? (msg.heldReason ? `未读 · ${msg.heldReason}` : '未读')
                              : '已读')
                          : ''
                        return h('div', { key: msg.id, className: 'lw-msg ' + (self ? 'is-self' : 'is-other') },
                          h('div', { className: 'lw-msg-meta' },
                            h('span', null, self ? '陈言' : '林微'),
                            h('span', null, msg.gameTime),
                            unreadTag
                              ? h('span', { className: 'lw-status-tag' + (msg.status === 'unread' ? ' is-unread' : '') }, unreadTag)
                              : null),
                          h('div', { className: 'lw-bubble' },
                            msg.text,
                            msg.emoji ? ` ${msg.emoji}` : ''))
                      })),
                h('div', { className: 'lw-composer' },
                  h('input', {
                    type: 'text',
                    className: 'lw-input',
                    placeholder: context.unavailableReason
                      ? `林微${context.unavailableReason}（发送将留作未读）…`
                      : '给林微发微信…',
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
                    className: 'lw-btn is-primary',
                    disabled: busy || !chatDraft.trim(),
                    onClick: handleSendWechat,
                  }, '发送')))
            : h('div', { className: 'lw-body' },
                h('div', { className: 'lw-moments-bar' },
                  h('span', { className: 'lw-phone-time' }, `共 ${phone.moments.length} 条动态`),
                  h('button', {
                    type: 'button',
                    className: 'lw-btn is-sm is-primary',
                    onClick: () => setPosting(v => !v),
                  }, posting ? '收起' : '＋ 发朋友圈')),

                posting
                  ? h('div', { className: 'lw-post-box' },
                      h('textarea', {
                        className: 'lw-textarea',
                        placeholder: '记录此刻想发的朋友圈内容…',
                        value: postText,
                        disabled: busy,
                        onChange: e => setPostText(e.target.value),
                      }),
                      h('input', {
                        type: 'text',
                        className: 'lw-input',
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
                          '顺手发进主对话让林微看到'),
                        h('button', {
                          type: 'button',
                          className: 'lw-btn is-sm is-primary',
                          disabled: busy || !postText.trim(),
                          onClick: handlePostMoment,
                        }, '发布')))
                  : null,

                h('div', { className: 'lw-moments-list' },
                  phone.moments.length === 0
                    ? h('div', { className: 'lw-empty' }, '朋友圈暂时还没有动态。')
                    : phone.moments.map(mom => {
                        const liked = Array.isArray(mom.likes) && mom.likes.includes('陈言')
                        const commenting = commentTarget === mom.id
                        return h('div', { key: mom.id, className: 'lw-card' },
                          h('div', { className: 'lw-card-head' },
                            h('span', { className: 'lw-card-author' }, mom.authorName || (mom.author === 'chenyan' ? '陈言' : '林微')),
                            h('span', { className: 'lw-card-time' }, mom.gameTime)),
                          mom.location ? h('div', { className: 'lw-card-loc' }, `📍 ${mom.location}`) : null,
                          h('div', { className: 'lw-card-text' }, mom.text),
                          h('div', { className: 'lw-card-actions' },
                            h('button', {
                              type: 'button',
                              className: 'lw-btn is-sm' + (liked ? ' is-liked' : ''),
                              disabled: busy,
                              onClick: () => handleToggleLike(mom.id),
                            }, liked ? `♥ 已赞 (${mom.likes.length})` : `♡ 赞${mom.likes.length ? ` (${mom.likes.length})` : ''}`),
                            h('button', {
                              type: 'button',
                              className: 'lw-btn is-sm',
                              disabled: busy,
                              onClick: () => {
                                setCommentTarget(commenting ? '' : mom.id)
                                setCommentText('')
                              },
                            }, commenting ? '取消评论' : `评论${mom.comments.length ? ` (${mom.comments.length})` : ''}`)),
                          mom.likes.length > 0
                            ? h('div', { className: 'lw-likes' }, `♥ ${mom.likes.join('、')}`)
                            : null,
                          mom.comments.length > 0
                            ? h('div', { className: 'lw-comments' },
                                mom.comments.map(cmt => h('div', { key: cmt.id },
                                  h('span', { className: 'lw-comment-author' }, `${cmt.authorName}：`),
                                  h('span', null, cmt.text),
                                  h('span', { className: 'lw-comment-time' }, cmt.gameTime))))
                            : null,
                          commenting
                            ? h('div', { className: 'lw-comment-form' },
                                h('div', { className: 'lw-comment-row' },
                                  h('input', {
                                    type: 'text',
                                    className: 'lw-input',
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
                                    className: 'lw-btn is-sm is-primary',
                                    disabled: busy || !commentText.trim(),
                                    onClick: () => handleCommentMoment(mom.id),
                                  }, '发送')),
                                h('label', { className: 'lw-check' },
                                  h('input', {
                                    type: 'checkbox',
                                    checked: commentSync,
                                    onChange: e => setCommentSync(e.target.checked),
                                  }),
                                  '带入主对话互动'))
                            : null)
                      }))))
    }

    function PhoneStatusCard({ ui, gameId }) {
      const [data, setData] = useState(null)

      useEffect(() => {
        if (!gameId) return
        let alive = true
        const safeLoad = () => {
          if (!gameId || !alive) return
          call(ui, 'phone:state', { gameId })
            .then(res => { if (alive) setData(res) })
            .catch(() => {})
        }
        safeLoad()
        let stop = null
        try { stop = ui.watchState?.(gameId, 'phone', safeLoad) } catch {}
        return () => {
          alive = false
          try { stop?.() } catch {}
        }
      }, [ui, gameId])

      if (!gameId) return null

      const phone = data?.phone || { messages: [], moments: [], unreadFromLinwei: 0 }
      const context = data?.context || { gameTime: '第1天 12:00', presence: '同处一室', unavailableReason: '' }
      const status = presenceMeta(context)
      const unread = phone.unreadFromLinwei || 0
      const latest = phone.messages.length ? phone.messages[phone.messages.length - 1] : null
      const openPhone = () => {
        if (typeof ui?.openPanel === 'function') {
          Promise.resolve(ui.openPanel(PANEL_ID, gameId)).catch(() => {})
        }
      }

      return h('div', { className: 'lw-phone-status' },
        h('div', { className: 'lw-status-row' },
          h('span', { className: `lw-pill ${status.cls}` },
            h('span', { className: 'lw-dot' }),
            `林微 · ${status.label}`),
          unread > 0
            ? h('span', { className: 'lw-badge', title: '林微未读消息' }, `${unread} 未读`)
            : h('span', { className: 'lw-status-meta' }, context.gameTime)),
        h('div', { className: 'lw-status-meta' },
          `微信 ${phone.messages.length} 条 · 朋友圈 ${phone.moments.length} 条`),
        latest
          ? h('div', { className: 'lw-status-preview', title: latest.text },
              h('span', { className: 'lw-status-preview-who' }, latest.sender === 'chenyan' ? '陈言：' : '林微：'),
              latest.text,
              latest.emoji ? ` ${latest.emoji}` : '')
          : null,
        h('button', {
          type: 'button',
          className: 'lw-btn is-primary lw-status-open',
          onClick: openPhone,
        }, unread > 0 ? `打开随身手机（${unread} 条未读）>` : '打开随身手机 >'))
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
                return PhoneStatusCard({ ui, gameId })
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
      },
      __test: {
        PLUGIN,
        PANEL_ID,
        STYLE_ID,
        PHONE_ICON_PATH,
        PHONE_CSS,
        PhonePanel,
        PhoneStatusCard,
      },
    }
  },
})
