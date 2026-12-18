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
  const [plusView, setPlusView] = useState('') // '' | 'menu' | 'snap' | 'preview' | 'album'
  const [snapDraft, setSnapDraft] = useState('')
  const [snapCaption, setSnapCaption] = useState('')
  const sending = useRef(false)

  useEffect(() => {
    setPlusView('')
    setSnapDraft('')
    setSnapCaption('')
  }, [gameId, turn, textVersion])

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
    if ((!text && !photo) || busy || sending.current || !isLatest) return
    sending.current = true
    setBusy(true)
    setNotice(null)
    try {
      const res = await call(ui, 'phone:wechat-send', { gameId, text, photo })
      setChatDraft('')
      setChatPhoto('')
      setSnapDraft('')
      setSnapCaption('')
      setSelectedAlbumId('')
      setPlusView('')
      clearWechatCandidateCache(candCacheKey)
      setCandidates([])
      setCandOpen(false)
      setCandError('')
      setSelectedCandIdx(-1)
      if (res?.phone) onUpdate(res.phone, res.context)
      if (res?.triggerMainChat && res?.mainChatText) {
        await sendToMainChat(ui, gameId, res.mainChatText)
      }
    } catch (err) {
      setNotice({ type: 'err', text: String(err?.message || err || '发送失败') })
    } finally {
      sending.current = false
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
      setSnapCaption('')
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
      if (res?.triggerMainChat && res?.mainChatText) {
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
      if (res?.triggerMainChat && res?.mainChatText) {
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
                snapCaption,
                setSnapCaption,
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

const statusTabGroups = [
  { id: 'status', label: '状态', tabs: [['overview', '概览'], ['space', '时空作息'], ['relation', '关系周期']] },
  { id: 'daily', label: '日常', tabs: [['memory', '日程穿搭'], ['phone', '微信'], ['gift', '物品']] },
  { id: 'economy', label: '经济', tabs: [['work', '打工'], ['shop', '网购'], ['trade', '股市']] },
]

function UnifiedStatusBar({ ui, gameId, turn, settled }) {
  const economyDrafts = useRef({})
  const [groupId, setGroupId] = useState('status')
  const [selectedTabs, setSelectedTabs] = useState({})
  const group = statusTabGroups.find(item => item.id === groupId)
  const tab = selectedTabs[groupId] || group.tabs[0][0]
  const [payload, setPayload] = useState(null)
  const [apptPayload, setApptPayload] = useState(null)
  const [turnBusy, setTurnBusy] = useState(false)
  const [histOpen, setHistOpen] = useState(false)

  useEffect(() => {
    if (!gameId) return
    let alive = true
    let phoneRead = 0, appointmentRead = 0
    const safeLoadPhone = () => {
      const request = ++phoneRead
      if (!gameId || !alive) return
      call(ui, 'phone:state', { gameId, ...(turn ? { turn } : {}) })
        .then(res => {
          if (!alive || request !== phoneRead || !res) return
          setPayload(res.openingPending ? { unavailable: true } : res)
        })
        .catch(() => {
          if (alive && request === phoneRead) setPayload(previous => previous || { unavailable: true })
        })
    }
    const safeLoadAppts = () => {
      const request = ++appointmentRead
      if (!gameId || !alive) return
      call(ui, 'appointments:state', { gameId, ...(turn ? { turn } : {}) })
        .then(res => { if (alive && request === appointmentRead && res) setApptPayload(res) })
        .catch(() => {})
    }
    safeLoadPhone()
    safeLoadAppts()
    let stopPhone = null
    let stopAppts = null
    // 切换开场白不会触发日程任务。结算后的底稿也无需等待模型。
    let stopStage = null
    let stopTurn = null
    try {
      stopTurn = ui.watchTurnState?.(gameId, state => {
        setTurnBusy(!!state.busy || state.settled === false)
        if (state.greeting && !stopStage) {
          stopStage = ui.watchStage?.(gameId, () => {
            safeLoadPhone()
            safeLoadAppts()
          })
        } else if (!state.greeting) {
          stopStage?.()
          stopStage = null
          if (state.settled) {
            safeLoadPhone()
            safeLoadAppts()
          }
        }
      })
    } catch {}
    try { stopPhone = ui.watchState?.(gameId, 'phone', safeLoadPhone) } catch {}
    try { stopAppts = ui.watchState?.(gameId, 'appointments', safeLoadAppts) } catch {}
    return () => {
      alive = false
      try { stopPhone?.() } catch {}
      try { stopStage?.() } catch {}
      try { stopTurn?.() } catch {}
      try { stopAppts?.() } catch {}
    }
  }, [ui, gameId, turn, settled])

  const draftKey = JSON.stringify([gameId, payload?.turn, payload?.textVersion])
  if (economyDrafts.current.key !== draftKey) {
    const market = economyDrafts.current.gameId === gameId ? economyDrafts.current.market : {}
    economyDrafts.current = { key: draftKey, gameId, market }
  }
  if (!gameId) return null

  if (!payload || payload.unavailable) {
    return h('div', { className: 'lw-panel-root', role: 'status' },
      payload ? '暂时无法读取林微状态' : '正在读取林微状态…')
  }
  const data = payload.statData || {}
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
  const cyclePhase = str(cyc.周期阶段, '经前敏感')
  const cycleDay = Math.max(1, Math.min(28, Number(cyc.周期天数 ?? 27)))
  const sensation = getCycleSensationText(cyclePhase, cyc.体感状态)
  const scenes = [...(apptPayload?.recentScenes || []), ...(apptPayload?.scenes || [])]
  const pendingAppointments = Array.isArray(apptPayload?.appointments) ? apptPayload.appointments : []
  const completedAppointments = Array.isArray(apptPayload?.completedAppointments)
    ? apptPayload.completedAppointments
    : Array.isArray(apptPayload?.allAppointments)
      ? apptPayload.allAppointments.filter(item => item && item.status === 'completed')
      : []
  const tasks = getStageTasks(stageIdx, rel.当前阶段任务, day)
  const doneCount = tasks.filter(x => x.done).length

  const phone = payload?.phone || { messages: [], moments: [], unreadFromLinwei: 0 }
  const context = payload?.context || { day: Number(day) || 1, weekday, clock, gameTime: `第${day}天 ${clock}`, presence }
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
  const unreadBadge = unread > 0 ? h('span', { className: 'lw-tab-dot', 'aria-label': `${unread} 条未读微信` }, String(unread)) : null

  return h('div', { className: 'lw-panel-root' },
    h('div', { className: 'lw-panel', 'data-linwei-client': CLIENT_REVISION, role: 'region', 'aria-label': '林微状态与微信' },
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
            h('span', { className: 'lw-pill lw-pill-rose' }, `阶段 ${stageIdx}/4 · ${stageName}`)),
          h('div', null,
            h('div', { className: 'lw-aff-meta' },
              h('span', null, '♥ 好感度'),
              h('span', { className: 'lw-aff-val' }, `${aff} / ${cap}${aff >= cap && cap < 100 ? '（已达上限）' : ''}`)),
            h('div', { className: 'lw-bar-track' },
              h('div', { className: 'lw-bar-fill', style: { width: `${Math.min(100, aff)}%` } }),
              cap < 100 ? h('div', { className: 'lw-bar-cap-mark', style: { left: `${cap}%` } }) : null)))),

      h('div', { className: 'lw-tabs' },
        h('div', { className: 'lw-tabs-primary', role: 'group', 'aria-label': '林微面板分类' },
          statusTabGroups.map(({ id, label }) => h('button', {
            key: id,
            type: 'button',
            'aria-pressed': groupId === id,
            className: 'lw-tab-btn' + (groupId === id ? ' active' : ''),
            onClick: () => setGroupId(id),
          }, label, id === 'daily' && groupId !== 'daily' ? unreadBadge : null))),
        h('div', { className: 'lw-tabs-secondary', role: 'tablist', 'aria-label': group.label },
          group.tabs.map(([id, label]) => h('button', {
            key: id,
            type: 'button',
            role: 'tab',
            'aria-selected': tab === id,
            className: 'lw-tab-btn' + (tab === id ? ' active' : ''),
            onClick: () => setSelectedTabs(previous => ({ ...previous, [groupId]: id })),
          }, label, id === 'phone' ? unreadBadge : null)))),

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
              pendingAppointments, scenes,
              completedAppointments,
            })
          : tab === 'space'
            ? renderSpaceTab({
                day,
                clock,
                heroLoc,
                linweiLoc,
                presence,
                pendingAppointments, scenes,
                completedAppointments,
              })
            : tab === 'relation'
              ? renderRelationTab({ stageIdx, cap, tasks, cyclePhase, cycleDay, sensation, quietSensation })
              : tab === 'memory'
                ? renderMemoryTab({ day, clock, ext, pendingAppointments, scenes, completedAppointments })
                : ['work', 'shop', 'trade', 'gift'].includes(tab)
                  ? data.时空?.当前时间
                    ? h(EconomyTab, {
                        key: [gameId, payload.turn, payload.textVersion, day, clock, tab].join('/'),
                        cache: economyDrafts.current, pendingAppointments,
                        ui, gameId, payload, kind: tab === 'work' ? 'delivery' : tab, isLatest, turnBusy,
                      })
                    : h('div', { role: 'status' }, '等待本局时空初始化…')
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
                  }))))
}

function createLinweiClientPlugin() {
  return {
    name: PLUGIN,
    inject: ['tavernUi'],
    apply(ctx) {
      const ui = ctx.tavernUi
      if (!ui) return
      ensureStyles()
      ui.registerVariableReceiptSummary?.(summarizeTradeReceipt)
      ui.registerVariableReceiptSummary?.(summarizeInventoryReceipt)
      if (typeof ui.registerStatusSection === 'function') {
        try {
          ui.registerStatusSection({
            id: VIEW_ID,
            title: '林微状态与微信',
            render({ gameId }) {
              if (!gameId) return null
              return h(UnifiedStatusBar, { key: gameId, ui, gameId })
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
      HOME_ROOMS,
      OUT_ROOMS,
      RoomGrid,
      AppointmentList,
      scheduleDays,
      renderScheduleItemRow,
      renderSpaceTab,
      renderMemoryTab,
      UnifiedStatusBar,
      EconomyTab,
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
