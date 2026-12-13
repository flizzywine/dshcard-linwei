// 《同居女友（林微）》随身手机模块（不单开手机 Agent，直接复用主前台对话）
// 提供 2 个结构化前台工具（phone_wechat / phone_moment）、时间线安全快照（saveTurnData + saveGameData 镜像）、
// 洗浴/入睡 0 Token 状态感知扣押、以及醒来后按需唤醒的轻量 turnSection 提醒。

import { resolvePresenceStatus } from './controller.mjs'

export const PHONE_PLUGIN_NAME = 'linwei-mvu-controller'
export const PHONE_STATE_CHANNEL = 'phone'
export const PHONE_MAX_MESSAGES = 80
export const PHONE_MAX_MOMENTS = 40
export const PHONE_MAX_COMMENTS_PER_MOMENT = 30
export const PROACTIVE_COOLDOWN_TURNS = 3
export const INITIAL_PROACTIVE_TURN = -99
const WALK_JUMPS = 8
const WALK_STEP = 16

export const UNAVAILABLE_PRESENCES = Object.freeze(new Set(['洗浴中', '已入睡']))

export function createInitialPhoneState() {
  return {
    version: 1,
    messages: [],
    moments: [
      {
        id: 'mom_init_2',
        author: 'linwei',
        authorName: '林微',
        text: '楼下转角那家咖啡馆的手冲耶加雪菲意外顺口，靠窗的位置还能看见梧桐树影，以后下午画稿有去处了。',
        location: '街角咖啡馆',
        gameTime: '第1天 11:15',
        day: 1,
        clock: '11:15',
        likes: [],
        comments: [],
        seenByLinwei: true,
        createdAt: '2026-01-01T11:15:00.000Z',
      },
      {
        id: 'mom_init_1',
        author: 'linwei',
        authorName: '林微',
        text: '新合租的客厅采光比想象中还好，把木质画架摆在落地窗旁边，连炭笔灰都像在发光。希望新室友也是好相处的人。',
        location: '客厅画架',
        gameTime: '第1天 09:40',
        day: 1,
        clock: '09:40',
        likes: ['林微'],
        comments: [],
        seenByLinwei: true,
        createdAt: '2026-01-01T09:40:00.000Z',
      },
    ],
    unreadFromLinwei: 0,
    lastProactiveTurn: INITIAL_PROACTIVE_TURN,
  }
}

function makeId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

function cleanText(value, maxLen) {
  return String(value ?? '')
    .replace(/\r\n/g, '\n')
    .trim()
    .slice(0, maxLen)
}

export function extractLinweiPhoneContext(variablesOrStatData) {
  const root =
    variablesOrStatData &&
    typeof variablesOrStatData === 'object' &&
    variablesOrStatData.stat_data &&
    typeof variablesOrStatData.stat_data === 'object'
      ? variablesOrStatData.stat_data
      : variablesOrStatData && typeof variablesOrStatData === 'object'
        ? variablesOrStatData
        : {}

  const day = Math.max(1, Math.floor(Number(root?.时空?.累计天数) || 1))
  const weekday = String(root?.时空?.星期 || '周一')
  const clock = String(root?.时空?.当前时间 || '12:00')
  const heroLocation = String(root?.时空?.主角位置 || '客厅画架')
  const linweiLocation = String(root?.时空?.林微位置 || '客厅画架')
  const rawPresence = String(root?.日程?.林微在场状态 || '').trim()
  const presence = rawPresence || resolvePresenceStatus(clock, heroLocation, linweiLocation)
  const unavailableReason = UNAVAILABLE_PRESENCES.has(presence) ? presence : ''
  const isApart = root?.时空?.是否同处一室 === false || presence === '各自独处'
  const isLifeNode = Boolean(root?.系统门控?.应当注入日程 === true || root?.系统门控?.应当注入时空 === true)

  return {
    day,
    weekday,
    clock,
    gameTime: `第${day}天 ${clock}`,
    heroLocation,
    linweiLocation,
    presence,
    online: !unavailableReason,
    unavailableReason,
    isApart,
    isLifeNode,
  }
}

export function sanitizePhoneState(raw) {
  if (!raw || typeof raw !== 'object') return createInitialPhoneState()
  const rawMessages = Array.isArray(raw.messages) ? raw.messages : []
  const rawMoments = Array.isArray(raw.moments) ? raw.moments : []

  const messages = rawMessages
    .filter(item => item && typeof item === 'object' && cleanText(item.text, 800))
    .slice(-PHONE_MAX_MESSAGES)
    .map((item, idx) => ({
      id: cleanText(item.id, 64) || `msg_${idx + 1}`,
      sender: item.sender === 'chenyan' ? 'chenyan' : 'linwei',
      text: cleanText(item.text, 800),
      emoji: cleanText(item.emoji, 16),
      gameTime: cleanText(item.gameTime, 32) || '第1天 12:00',
      day: Math.max(1, Math.floor(Number(item.day) || 1)),
      clock: cleanText(item.clock, 12) || '12:00',
      status: item.status === 'unread' ? 'unread' : 'read',
      heldReason: UNAVAILABLE_PRESENCES.has(item.heldReason) ? item.heldReason : '',
      createdAt: cleanText(item.createdAt, 40) || new Date().toISOString(),
    }))

  const moments = rawMoments
    .filter(item => item && typeof item === 'object' && cleanText(item.text, 600))
    .slice(0, PHONE_MAX_MOMENTS)
    .map((item, idx) => {
      const author = item.author === 'chenyan' ? 'chenyan' : 'linwei'
      const likes = Array.isArray(item.likes)
        ? [...new Set(item.likes.map(v => cleanText(v, 24)).filter(Boolean))].slice(0, 20)
        : []
      const comments = Array.isArray(item.comments)
        ? item.comments
            .filter(c => c && typeof c === 'object' && cleanText(c.text, 300))
            .slice(-PHONE_MAX_COMMENTS_PER_MOMENT)
            .map((c, cIdx) => {
              const cAuthor = c.author === 'chenyan' ? 'chenyan' : 'linwei'
              return {
                id: cleanText(c.id, 64) || `cmt_${idx + 1}_${cIdx + 1}`,
                author: cAuthor,
                authorName: cleanText(c.authorName, 24) || (cAuthor === 'chenyan' ? '陈言' : '林微'),
                text: cleanText(c.text, 300),
                gameTime: cleanText(c.gameTime, 32) || '第1天 12:00',
              }
            })
        : []
      return {
        id: cleanText(item.id, 64) || `mom_${idx + 1}`,
        author,
        authorName: cleanText(item.authorName, 24) || (author === 'chenyan' ? '陈言' : '林微'),
        text: cleanText(item.text, 600),
        location: cleanText(item.location, 40),
        gameTime: cleanText(item.gameTime, 32) || '第1天 12:00',
        day: Math.max(1, Math.floor(Number(item.day) || 1)),
        clock: cleanText(item.clock, 12) || '12:00',
        likes,
        comments,
        seenByLinwei: item.seenByLinwei !== false,
        createdAt: cleanText(item.createdAt, 40) || new Date().toISOString(),
      }
    })

  const unreadFromLinwei = Math.max(0, Math.floor(Number(raw.unreadFromLinwei) || 0))
  const rawProactive = Number(raw.lastProactiveTurn)
  const lastProactiveTurn = Number.isFinite(rawProactive)
    ? Math.floor(rawProactive)
    : INITIAL_PROACTIVE_TURN
  return { version: 1, messages, moments, unreadFromLinwei, lastProactiveTurn }
}

/**
 * [前台工具：phone_wechat]
 * 林微通过微信给陈言发/回一条消息（支持单轮连发）：
 * - 若林微处于洗浴中/已入睡且未显式 force，则温和拦截，避免脏数据；
 * - 正常发送时自动附带当前游戏内时间，并把此前未读的陈言微信全部标为已读。
 */
export function applyLinweiWechatTool(
  currentState,
  args = {},
  ctxInfo = extractLinweiPhoneContext(null),
  options = {},
) {
  const text = cleanText(args?.text, 800)
  const emoji = cleanText(args?.emoji, 16)
  if (!text) {
    return { ok: false, error: '消息内容 text 不能为空。', state: sanitizePhoneState(currentState) }
  }
  if (ctxInfo.unavailableReason && args?.force !== true) {
    const label = ctxInfo.unavailableReason === '洗浴中' ? '正在浴室洗澡' : '已经入睡休息'
    return {
      ok: false,
      blocked: true,
      unavailableReason: ctxInfo.unavailableReason,
      message: `林微此刻${label}（${ctxInfo.gameTime}），暂时不便看手机或回复微信。请等她忙完/睡醒后再处理未读消息。`,
      state: sanitizePhoneState(currentState),
    }
  }

  const next = sanitizePhoneState(currentState)
  let markedReadCount = 0
  for (const msg of next.messages) {
    if (msg.sender === 'chenyan' && msg.status === 'unread') {
      msg.status = 'read'
      msg.heldReason = ''
      markedReadCount += 1
    }
  }

  const message = {
    id: makeId('msg'),
    sender: 'linwei',
    text,
    emoji,
    gameTime: ctxInfo.gameTime,
    day: ctxInfo.day,
    clock: ctxInfo.clock,
    status: 'read',
    heldReason: '',
    createdAt: new Date().toISOString(),
  }
  next.messages = [...next.messages, message].slice(-PHONE_MAX_MESSAGES)
  next.unreadFromLinwei = Math.min(99, (next.unreadFromLinwei || 0) + 1)
  if (options?.markProactive === true && Number.isFinite(Number(options.proactiveTurn))) {
    next.lastProactiveTurn = Math.floor(Number(options.proactiveTurn))
  }

  return {
    ok: true,
    state: next,
    message,
    markedReadCount,
  }
}

/**
 * [前台工具：phone_moment]
 * 林微的朋友圈统一工具（post / like / comment）：
 * - 若林微处于洗浴中/已入睡且未显式 force，则温和拦截，避免脏数据；
 * - 支持发新朋友圈、给指定朋友圈点赞（幂等）、或评论指定朋友圈，并同步标为林微已查看。
 */
export function applyLinweiMomentTool(
  currentState,
  args = {},
  ctxInfo = extractLinweiPhoneContext(null),
  options = {},
) {
  const action = cleanText(args?.action, 16)
  if (!['post', 'like', 'comment'].includes(action)) {
    return { ok: false, error: 'action 只能是 post、like 或 comment。', state: sanitizePhoneState(currentState) }
  }
  if (ctxInfo.unavailableReason && args?.force !== true) {
    const label = ctxInfo.unavailableReason === '洗浴中' ? '正在浴室洗澡' : '已经入睡休息'
    return {
      ok: false,
      blocked: true,
      unavailableReason: ctxInfo.unavailableReason,
      message: `林微此刻${label}（${ctxInfo.gameTime}），暂时不便刷或发朋友圈。`,
      state: sanitizePhoneState(currentState),
    }
  }

  const next = sanitizePhoneState(currentState)

  if (action === 'post') {
    const text = cleanText(args?.text, 600)
    if (!text) return { ok: false, error: '发朋友圈时 text 不能为空。', state: next }
    const location = cleanText(args?.location, 40)
    const moment = {
      id: makeId('mom'),
      author: 'linwei',
      authorName: '林微',
      text,
      location,
      gameTime: ctxInfo.gameTime,
      day: ctxInfo.day,
      clock: ctxInfo.clock,
      likes: [],
      comments: [],
      seenByLinwei: true,
      createdAt: new Date().toISOString(),
    }
    next.moments = [moment, ...next.moments].slice(0, PHONE_MAX_MOMENTS)
    if (options?.markProactive === true && Number.isFinite(Number(options.proactiveTurn))) {
      next.lastProactiveTurn = Math.floor(Number(options.proactiveTurn))
      next.unreadFromLinwei = Math.min(99, (next.unreadFromLinwei || 0) + 1)
    }
    return { ok: true, action: 'post', state: next, moment }
  }

  const momentId = cleanText(args?.momentId, 64)
  const target = next.moments.find(item => item.id === momentId)
  if (!target) {
    return { ok: false, error: `找不到编号为 ${momentId || '(空)'} 的朋友圈动态。`, state: next }
  }

  if (action === 'like') {
    if (!target.likes.includes('林微')) {
      target.likes = [...target.likes, '林微']
    }
    target.seenByLinwei = true
    if (options?.markProactive === true && Number.isFinite(Number(options.proactiveTurn))) {
      next.lastProactiveTurn = Math.floor(Number(options.proactiveTurn))
      next.unreadFromLinwei = Math.min(99, (next.unreadFromLinwei || 0) + 1)
    }
    return { ok: true, action: 'like', state: next, moment: target }
  }

  const text = cleanText(args?.text, 300)
  if (!text) return { ok: false, error: '评论朋友圈时 text 不能为空。', state: next }
  const comment = {
    id: makeId('cmt'),
    author: 'linwei',
    authorName: '林微',
    text,
    gameTime: ctxInfo.gameTime,
  }
  target.comments = [...target.comments, comment].slice(-PHONE_MAX_COMMENTS_PER_MOMENT)
  target.seenByLinwei = true
  if (options?.markProactive === true && Number.isFinite(Number(options.proactiveTurn))) {
    next.lastProactiveTurn = Math.floor(Number(options.proactiveTurn))
    next.unreadFromLinwei = Math.min(99, (next.unreadFromLinwei || 0) + 1)
  }
  return { ok: true, action: 'comment', state: next, moment: target, comment }
}

/**
 * [玩家手机微信发送 + 状态感知 0 Token 扣押]
 * - 林微处于洗浴中 / 已入睡：0 Token 扣押，写入手机记录标为 unread，不触发主对话；
 * - 林微清醒中：写入手机记录，并返回主对话自然文本供触发前台演出与 phone_wechat 回复。
 */
export function applyPlayerWechatMessage(currentState, { text } = {}, ctxInfo = extractLinweiPhoneContext(null)) {
  const clean = cleanText(text, 800)
  if (!clean) {
    return { ok: false, error: '发送内容不能为空。', state: sanitizePhoneState(currentState) }
  }
  const next = sanitizePhoneState(currentState)
  const held = Boolean(ctxInfo.unavailableReason)
  const message = {
    id: makeId('msg'),
    sender: 'chenyan',
    text: clean,
    emoji: '',
    gameTime: ctxInfo.gameTime,
    day: ctxInfo.day,
    clock: ctxInfo.clock,
    status: 'unread',
    heldReason: ctxInfo.unavailableReason || '',
    createdAt: new Date().toISOString(),
  }
  next.messages = [...next.messages, message].slice(-PHONE_MAX_MESSAGES)
  next.unreadFromLinwei = 0

  if (held) {
    const notice =
      ctxInfo.unavailableReason === '洗浴中'
        ? '林微正在洗澡，消息已发送（未读），等她忙完后会自动看到。'
        : '林微已入睡，消息已发送（未读），等她睡醒后会自动看到。'
    return {
      ok: true,
      state: next,
      message,
      held: true,
      heldReason: ctxInfo.unavailableReason,
      notice,
      triggerMainChat: false,
      mainChatText: '',
    }
  }

  return {
    ok: true,
    state: next,
    message,
    held: false,
    heldReason: '',
    notice: '',
    triggerMainChat: true,
    mainChatText: `[手机微信] 我给林微发了条微信：「${clean}」`,
  }
}

/**
 * [玩家朋友圈互动：0 Token 点赞 Fast Path / 发动态 / 评论]
 */
export function applyPlayerMomentAction(
  currentState,
  { action, text, location, momentId, syncToChat = true } = {},
  ctxInfo = extractLinweiPhoneContext(null),
) {
  const next = sanitizePhoneState(currentState)
  const held = Boolean(ctxInfo.unavailableReason)

  if (action === 'toggle_like') {
    const id = cleanText(momentId, 64)
    const target = next.moments.find(item => item.id === id)
    if (!target) return { ok: false, error: '找不到该条朋友圈。', state: next }
    const liked = target.likes.includes('陈言')
    target.likes = liked ? target.likes.filter(name => name !== '陈言') : [...target.likes, '陈言']
    return {
      ok: true,
      action: 'toggle_like',
      liked: !liked,
      state: next,
      moment: target,
      held: false,
      triggerMainChat: false,
      mainChatText: '',
    }
  }

  if (action === 'post') {
    const clean = cleanText(text, 600)
    if (!clean) return { ok: false, error: '朋友圈内容不能为空。', state: next }
    const loc = cleanText(location, 40)
    const moment = {
      id: makeId('mom'),
      author: 'chenyan',
      authorName: '陈言',
      text: clean,
      location: loc,
      gameTime: ctxInfo.gameTime,
      day: ctxInfo.day,
      clock: ctxInfo.clock,
      likes: [],
      comments: [],
      seenByLinwei: false,
      createdAt: new Date().toISOString(),
    }
    next.moments = [moment, ...next.moments].slice(0, PHONE_MAX_MOMENTS)
    const shouldTrigger = Boolean(syncToChat) && !held
    const notice =
      Boolean(syncToChat) && held
        ? ctxInfo.unavailableReason === '洗浴中'
          ? '朋友圈已发布；林微正在洗澡，等她忙完后会看到。'
          : '朋友圈已发布；林微已入睡，等她睡醒后会看到。'
        : ''
    return {
      ok: true,
      action: 'post',
      state: next,
      moment,
      held: Boolean(syncToChat) && held,
      notice,
      triggerMainChat: shouldTrigger,
      mainChatText: shouldTrigger
        ? `[手机朋友圈] 我发了条新朋友圈：「${clean}」${loc ? `（定位：${loc}）` : ''}`
        : '',
    }
  }

  if (action === 'comment') {
    const id = cleanText(momentId, 64)
    const clean = cleanText(text, 300)
    if (!clean) return { ok: false, error: '评论内容不能为空。', state: next }
    const target = next.moments.find(item => item.id === id)
    if (!target) return { ok: false, error: '找不到该条朋友圈。', state: next }
    const comment = {
      id: makeId('cmt'),
      author: 'chenyan',
      authorName: '陈言',
      text: clean,
      gameTime: ctxInfo.gameTime,
    }
    target.comments = [...target.comments, comment].slice(-PHONE_MAX_COMMENTS_PER_MOMENT)
    target.seenByLinwei = false
    const shouldTrigger = Boolean(syncToChat) && !held
    const notice =
      Boolean(syncToChat) && held
        ? ctxInfo.unavailableReason === '洗浴中'
          ? '评论已发送；林微正在洗澡，等她忙完后会看到。'
          : '评论已发送；林微已入睡，等她睡醒后会看到。'
        : ''
    return {
      ok: true,
      action: 'comment',
      state: next,
      moment: target,
      comment,
      held: Boolean(syncToChat) && held,
      notice,
      triggerMainChat: shouldTrigger,
      mainChatText: shouldTrigger
        ? `[手机朋友圈] 我在${target.authorName}的朋友圈下评论：「${clean}」`
        : '',
    }
  }

  return { ok: false, error: `不支持的朋友圈操作：${action}`, state: next }
}

/**
 * [动态上下文提醒（0 Token 静默门控）]
 * 1. 若本轮输入以 `[手机微信]` 或 `[手机朋友圈]` 开头，动态注入「手机互动模式 · 二选一分支指令」；
 * 2. 当林微清醒（非洗浴/非入睡），且手机里有陈言的未读微信或未查看的朋友圈新动态/评论时，追加未读提醒；
 * 3. 普通剧情轮次无未读时，若林微清醒、距上次主动互动满 3 轮冷却、且处于「各自独处」或「新时段/日程生活节点」，
 *    轻柔注入「自主互动」提示；其余情况返回空串（0 Token 静默）。
 */
export function buildPhoneTurnReminder(
  currentState,
  ctxInfo = extractLinweiPhoneContext(null),
  input = '',
  currentTurn = 0,
) {
  const trimmedInput = String(input || '').trim()
  const isWechatTurn = trimmedInput.startsWith('[手机微信]')
  const isMomentTurn = trimmedInput.startsWith('[手机朋友圈]')
  const blocks = []

  if (isWechatTurn) {
    blocks.push(
      [
        '【手机微信互动模式 · 二选一分支指令】',
        '请结合林微当前人设、关系阶段与在场情境，在以下两种方式中自然二选一：',
        '- 分支 A · 通过手机回复（最常见）：',
        '  1. 完全根据当下情境与情绪，模仿真实人类的微信聊天习惯调用 phone_wechat——可以随手回几个字或一个表情、可以连续发几条碎片消息、也可以认真打一整段长消息倾诉或解释，条数与长短不限；',
        '  2. 正文以简洁的 Markdown 引用块逐条原样列出刚刚通过工具发出的每一条微信消息（格式：`> **林微**（微信）：消息原文`），并在引用块前后自然衔接 1~3 句简短的现场动作或场景续写（例如发完「我马上出来」后，顺手补一句门锁轻响、她擦着手走出来的画面；不铺陈冗长环境散文，让手机聊天与现实场景丝滑衔接）；',
        '  3. 重要排版：每条微信消息单独作为一个独立引用块，两条之间必须空一行（双换行），否则 Markdown 会把相邻的 `>` 合并粘连成同一行。多条示例：',
        '     > **林微**（微信）：好呀，正好我也还没吃 😊',
        '',
        '     > **林微**（微信）：不过我下午一点半要去咖啡馆写生，可能吃不了太久哦，介意吗？',
        '- 分支 B · 此刻选择不回手机（如害羞、赌气、手头正忙、或两人就在对面懒得打字直接抬头开口）：',
        '  1. 不调用 phone_wechat；',
        '  2. 改为输出正常正文，生动描写她看到消息后为何不回、或直接抬头开口回应你的真实反应。',
      ].join('\n'),
    )
  } else if (isMomentTurn) {
    blocks.push(
      [
        '【手机朋友圈互动模式 · 二选一分支指令】',
        '请结合林微当前人设、关系阶段与在场情境，在以下两种方式中自然二选一：',
        '- 分支 A · 通过手机互动（最常见）：',
        '  1. 完全根据当下情境与情绪，模仿真实人类习惯调用 phone_moment（like / comment / post）或 phone_wechat 回应（条数与长短不限）；',
        '  2. 正文以简洁的 Markdown 引用块逐条原样列出刚刚通过工具发出的每一条朋友圈动态/评论（或微信消息）（例如 `> **林微**（朋友圈）：动态/评论内容`，微信消息用 `> **林微**（微信）：消息原文`），并在引用块前后自然衔接 1~3 句简短的现场动作或场景续写（不铺陈冗长环境散文，让手机互动与现实场景丝滑衔接）；',
        '  3. 重要排版：每条动态/评论/微信消息单独作为一个独立引用块，多条之间必须空一行（双换行），避免相邻 `>` 合并粘连。',
        '- 分支 B · 此刻选择不在手机上回应（如害羞、手头正忙、或恰好同处一室直接当面聊起）：',
        '  1. 不调用 phone_moment / phone_wechat；',
        '  2. 改为输出正常正文，生动描写她刷到这条动态后的真实神态或当面反应。',
      ].join('\n'),
    )
  }

  if (!ctxInfo.unavailableReason) {
    const state = sanitizePhoneState(currentState)
    const unreadMsgs = state.messages.filter(msg => msg.sender === 'chenyan' && msg.status === 'unread')
    const unseenMoments = state.moments.filter(mom => mom.seenByLinwei === false)

    if (unreadMsgs.length || unseenMoments.length) {
      const lines = ['【随身手机提醒 · 林微此刻可查看手机】']
      if (unreadMsgs.length) {
        lines.push(`- 微信有 ${unreadMsgs.length} 条陈言发来的未读消息：`)
        for (const msg of unreadMsgs.slice(-6)) {
          const heldTag = msg.heldReason ? `（发于林微${msg.heldReason}时）` : ''
          lines.push(`  · [${msg.gameTime}]${heldTag} 陈言：「${msg.text}」`)
        }
        lines.push('  → 如剧情自然，可用 phone_wechat 回复（支持单轮连发，回复后会自动标为已读）。')
      }
      if (unseenMoments.length) {
        lines.push(`- 朋友圈有 ${unseenMoments.length} 条陈言相关的新动态/新评论待林微查看：`)
        for (const mom of unseenMoments.slice(0, 4)) {
          const lastCmt = mom.comments.filter(c => c.author === 'chenyan').at(-1)
          if (mom.author === 'chenyan') {
            lines.push(`  · [momentId=${mom.id}] 陈言新发朋友圈（${mom.gameTime}）：「${mom.text.slice(0, 80)}」`)
          } else if (lastCmt) {
            lines.push(`  · [momentId=${mom.id}] 陈言评论了林微的朋友圈：「${lastCmt.text.slice(0, 80)}」`)
          }
        }
        lines.push('  → 如剧情自然，可用 phone_moment（like / comment / post）互动。')
      }
      blocks.push(lines.join('\n'))
    } else if (!isWechatTurn && !isMomentTurn) {
      const turnNum = Math.max(1, Math.floor(Number(currentTurn) || 1))
      const cooldownOk = turnNum - state.lastProactiveTurn >= PROACTIVE_COOLDOWN_TURNS
      const sceneTrigger = Boolean(ctxInfo.isApart || ctxInfo.isLifeNode)
      if (cooldownOk && sceneTrigger) {
        blocks.push(
          '[随身手机 · 自主互动] 此刻林微清醒且适合随手用手机（当前为各自独处或新时段节点）。若符合她此刻的心情、作息与关系阶段，可以顺手主动调用 phone_wechat 给陈言发条微信，或调用 phone_moment 发条日常朋友圈；若当下没什么想发，完全不必勉强，照常写正文即可。',
        )
      }
    }
  }

  return blocks.join('\n\n')
}

export function registerLinweiPhoneModule(ctx) {
  const tavern = ctx?.tavern
  if (!tavern) return

  // 每局内存缓存与待落盘缓冲：
  // - pendingByGame: 独立于 cache，记录前台生成期间由工具产生的未锚定状态，绝不被 loadPhoneState 覆盖；
  // - 同时镜像到 saveGameData.pending，确保热重载/刷新/重启后也能恢复并自愈刷盘到 saveTurnData。
  const cache = new Map() // gameId -> { turn, state }
  const pendingByGame = new Map() // gameId -> { baseTurn, targetTurn, stagedAtKey, state, at }
  const gauges = new Map() // gameId -> { phoneTurn, mirror, pending }
  const turnInputMeta = new Map() // gameId -> { turn, isPhoneTurn }
  const flushQueue = new Map()
  const gameLocks = new Map()

  function withGameLock(gameId, fn) {
    if (!gameId) return Promise.resolve().then(fn)
    const prev = gameLocks.get(gameId) || Promise.resolve()
    const run = prev.catch(() => {}).then(fn)
    const tracked = run.finally(() => {
      if (gameLocks.get(gameId) === tracked) gameLocks.delete(gameId)
    })
    gameLocks.set(gameId, tracked)
    return run
  }

  async function readGauge(gameId) {
    const hit = gauges.get(gameId)
    if (hit) return hit
    let loaded = null
    try {
      if (typeof tavern.readGameData === 'function') {
        loaded = await tavern.readGameData({ gameId })
      }
    } catch {
      loaded = null
    }
    const value = loaded && typeof loaded === 'object' ? { ...loaded } : {}
    gauges.set(gameId, value)
    return value
  }

  async function flushGauge(gameId) {
    const value = gauges.get(gameId)
    if (!value || typeof tavern.saveGameData !== 'function') return
    const prev = flushQueue.get(gameId) || Promise.resolve()
    const next = prev.then(() => tavern.saveGameData({ gameId, data: value })).catch(() => {})
    flushQueue.set(gameId, next)
    return next
  }

  async function readTurnHead(gameId) {
    try {
      if (typeof tavern.getTurnState === 'function') {
        const live = await tavern.getTurnState({ gameId })
        if (live) {
          return {
            turn: Math.max(0, Math.floor(Number(live.turn) || 0)),
            textVersion: live.textVersion ?? null,
            generating: live.generating === true,
            settling: live.settling === true,
            settled: live.settled === true,
          }
        }
      }
    } catch {}
    return { turn: 0, textVersion: null, generating: false, settling: false, settled: false }
  }

  async function readTurnStatData(gameId, turnHint = 0) {
    const turn = turnHint > 0 ? turnHint : (await readTurnHead(gameId)).turn
    if (turn > 0 && typeof tavern.getTurn === 'function') {
      try {
        const snap = await tavern.getTurn({ gameId, turn })
        if (snap?.variables?.stat_data && typeof snap.variables.stat_data === 'object') {
          return snap.variables.stat_data
        }
      } catch {}
      if (turn > 1) {
        try {
          const prevSnap = await tavern.getTurn({ gameId, turn: turn - 1 })
          if (prevSnap?.variables?.stat_data && typeof prevSnap.variables.stat_data === 'object') {
            return prevSnap.variables.stat_data
          }
        } catch {}
      }
    }
    return null
  }

  async function readCurrentContext(gameId, turnHint = 0) {
    const statData = await readTurnStatData(gameId, turnHint)
    return extractLinweiPhoneContext(statData)
  }

  async function commitTurnSnapshot(gameId, clean, { turn, textVersion } = {}) {
    const at = new Date().toISOString()
    let savedTurn = false
    const hasSaveTurnData = typeof tavern.saveTurnData === 'function'
    if (turn >= 1 && hasSaveTurnData) {
      try {
        await tavern.saveTurnData({
          gameId,
          turn,
          ...(textVersion ? { textVersion } : {}),
          data: { phone: clean, at },
        })
        savedTurn = true
      } catch (err) {
        if (err?.code === 'TAVERN_PLUGIN_STALE_VERSION') {
          try {
            await tavern.saveTurnData({
              gameId,
              turn,
              data: { phone: clean, at },
            })
            savedTurn = true
          } catch {}
        }
      }
    }
    const gauge = await readGauge(gameId)
    const anchoredTurn = Math.max(1, turn || 1)
    gauge.phoneTurn = anchoredTurn
    gauge.mirror = { turn: anchoredTurn, phone: clean, at }
    if (savedTurn || !hasSaveTurnData || turn < 1) {
      delete gauge.pending
      pendingByGame.delete(gameId)
    }
    await flushGauge(gameId)
    cache.set(gameId, { turn: anchoredTurn, state: clean })
    return { savedTurn, turn: anchoredTurn }
  }

  async function resolvePendingFor(gameId) {
    const mem = pendingByGame.get(gameId)
    if (mem) return mem
    const gauge = await readGauge(gameId)
    if (gauge?.pending?.phone) {
      const restored = {
        baseTurn: Math.max(0, Math.floor(Number(gauge.pending.baseTurn) || 0)),
        targetTurn: Math.max(1, Math.floor(Number(gauge.pending.targetTurn) || 1)),
        stagedAtKey: typeof gauge.pending.stagedAtKey === 'string' ? gauge.pending.stagedAtKey : null,
        state: sanitizePhoneState(gauge.pending.phone),
        at: String(gauge.pending.at || new Date().toISOString()),
      }
      pendingByGame.set(gameId, restored)
      return restored
    }
    return null
  }

  async function loadPhoneState(gameId, turnOverride = null, { allowAutoCommit = true } = {}) {
    const head = await readTurnHead(gameId)
    const targetTurn = turnOverride !== null ? Math.max(0, Math.floor(Number(turnOverride) || 0)) : head.turn

    // 优先检查是否有未锚定到 saveTurnData 的前台工具写入（内存或 saveGameData.pending）：
    // 绝不让生成中占位消息或结算窗口期读回旧轮快照把工具写入覆盖掉。
    const pending = await resolvePendingFor(gameId)
    if (pending && (turnOverride === null || targetTurn >= pending.baseTurn)) {
      const canSelfHeal =
        allowAutoCommit &&
        !head.generating &&
        !head.settling &&
        head.settled &&
        head.turn >= pending.targetTurn &&
        Boolean(head.textVersion) &&
        head.textVersion !== pending.stagedAtKey
      if (canSelfHeal) {
        // 自愈刷盘：若热重载/事件错过导致 onTurnSettled 未刷盘，此时锚定到最终已结算的 saveTurnData
        const commitTurn = head.turn > pending.targetTurn ? pending.targetTurn : head.turn
        const commitTextVersion = head.turn > pending.targetTurn ? undefined : head.textVersion
        await commitTurnSnapshot(gameId, pending.state, { turn: commitTurn, textVersion: commitTextVersion })
        return { state: pending.state, turn: commitTurn, head }
      }
      return { state: pending.state, turn: Math.max(targetTurn, pending.baseTurn), head }
    }

    const cached = cache.get(gameId)
    if (cached && cached.turn === targetTurn) {
      return { state: cached.state, turn: targetTurn, head }
    }

    const gauge = await readGauge(gameId)
    let turnRecord = null
    if (targetTurn >= 1 && typeof tavern.readTurnData === 'function') {
      try {
        const direct = await tavern.readTurnData({ gameId, turn: targetTurn })
        if (direct?.data?.phone) turnRecord = direct
      } catch {}
      if (!turnRecord) {
        const start = Math.min(targetTurn, gauge.phoneTurn ?? targetTurn)
        for (let jump = 0, at = start; jump < WALK_JUMPS && at >= 1; jump += 1, at -= WALK_STEP) {
          let record = null
          try {
            record = await tavern.readTurnData({ gameId, turn: at })
          } catch {
            break
          }
          if (record?.data?.phone) {
            turnRecord = record
            break
          }
          if (at === 1) break
        }
      }
    }

    const mirrorTurn = Number(gauge.mirror?.turn) || 0
    const canUseMirror = Boolean(gauge.mirror?.phone) && mirrorTurn <= Math.max(1, targetTurn)

    let state
    if (turnRecord?.data?.phone) {
      // 若同时间线最新轮存在更新的 mirror（如 saveTurnData 曾因轮次未就绪失败），以较新轮为准；回退时严格以 turnRecord 为准
      if (canUseMirror && mirrorTurn > turnRecord.turn && targetTurn >= head.turn) {
        state = sanitizePhoneState(gauge.mirror.phone)
      } else {
        state = sanitizePhoneState(turnRecord.data.phone)
      }
    } else if (canUseMirror) {
      state = sanitizePhoneState(gauge.mirror.phone)
    } else {
      state = createInitialPhoneState()
    }

    cache.set(gameId, { turn: targetTurn, state })
    return { state, turn: targetTurn, head }
  }

  async function publishPhone(gameId, state, context, reason = 'update', turn = null) {
    if (typeof tavern.publishState !== 'function') return
    try {
      await tavern.publishState({
        gameId,
        name: PHONE_STATE_CHANNEL,
        data: {
          reason,
          ...(Number.isSafeInteger(turn) ? { turn } : {}),
          at: new Date().toISOString(),
          unreadFromLinwei: state.unreadFromLinwei || 0,
          messageCount: state.messages.length,
          momentCount: state.moments.length,
          gameTime: context.gameTime,
          presence: context.presence,
        },
      })
    } catch {}
  }

  async function persistPhoneState(
    gameId,
    nextState,
    context,
    { head, fromTool = false, stageForNextTurn = false, reason = 'update' } = {},
  ) {
    const clean = sanitizePhoneState(nextState)
    const liveHead = head || (await readTurnHead(gameId))
    const now = new Date().toISOString()

    // 以下写入必须暂存到 pending（待 turn-settled 锚定到最终 (turn, finalKey)），绝不写入占位消息 key 或污染上一轮：
    // 1. 玩家在手机面板发微信/发同步朋友圈并触发主对话（stageForNextTurn: true）→ 归属 N+1；
    // 2. 前台工具写入（fromTool: true）→ 宿主此时可能已创建空占位 assistant 消息，其 key 在正文生成完后会变更，必须等 turn-settled 落盘；
    // 3. 已有未结算 pending 或当前轮处于 generating/settling/!settled 状态。
    const existing = await resolvePendingFor(gameId)
    const shouldStage =
      stageForNextTurn ||
      fromTool ||
      Boolean(existing) ||
      liveHead.generating ||
      liveHead.settling ||
      !liveHead.settled
    if (shouldStage) {
      const meta = turnInputMeta.get(gameId)
      let targetTurn
      if (stageForNextTurn) {
        targetTurn = Math.max(1, liveHead.turn + 1)
      } else if (fromTool) {
        if (meta?.turn && meta.turn >= liveHead.turn) {
          targetTurn = meta.turn
        } else if (existing?.targetTurn && existing.targetTurn >= liveHead.turn) {
          targetTurn = existing.targetTurn
        } else {
          targetTurn = liveHead.settled && liveHead.generating ? liveHead.turn + 1 : Math.max(1, liveHead.turn)
        }
      } else {
        targetTurn = existing?.targetTurn || Math.max(1, liveHead.turn)
      }
      const baseTurn = existing
        ? Math.min(existing.baseTurn, Math.max(0, targetTurn - 1))
        : Math.max(0, targetTurn - 1)
      const stagedAtKey = liveHead.textVersion || existing?.stagedAtKey || null
      const pendingEntry = { baseTurn, targetTurn, stagedAtKey, state: clean, at: now }
      pendingByGame.set(gameId, pendingEntry)
      const gauge = await readGauge(gameId)
      gauge.pending = { baseTurn, targetTurn, stagedAtKey, phone: clean, at: now }
      await flushGauge(gameId)
      await publishPhone(gameId, clean, context, reason, liveHead.turn)
      return { ok: true, deferred: true }
    }

    await commitTurnSnapshot(gameId, clean, { turn: liveHead.turn, textVersion: liveHead.textVersion })
    await publishPhone(gameId, clean, context, reason, liveHead.turn)
    return { ok: true, deferred: false }
  }

  const resolveToolGameId = (args, execCtx) =>
    String(
      execCtx?.agent?.session?.id ||
        execCtx?.session?.id ||
        execCtx?.gameId ||
        args?.gameId ||
        '',
    ).trim()

  // 1. 注册前台结构化工具：phone_wechat & phone_moment
  if (typeof tavern.registerTool === 'function') {
    tavern.registerTool({
      name: 'phone_wechat',
      description:
        '林微通过手机微信给陈言发或回一条消息（支持单轮连发，自动附带当前游戏时间并把陈言此前未读微信标为已读）。',
      parameters: {
        type: 'object',
        additionalProperties: false,
        required: ['text'],
        properties: {
          text: { type: 'string', description: '微信消息正文（贴合林微日常口吻，可短可长，最多 800 字）' },
          emoji: { type: 'string', description: '可选表情符号（如 😊、🐱、☕ 等）' },
        },
      },
      output: {
        schema: { type: 'string' },
        render: (_args, text) => [{ type: 'text', text: String(text || '') }],
      },
      modes: ['play', 'story'],
      instruction: [
        '【随身手机工具 · phone_wechat】',
        '- 当两人通过手机微信聊天、或林微回复陈言发来的微信时，调用 phone_wechat 发送微信消息（可单轮连发多条短消息）。',
        '- 若林微此刻正在洗浴中或已入睡，切勿调用手机工具；若收到手机未读提醒且剧情自然，可顺手回复。',
      ].join('\n'),
      async execute(args = {}, execCtx = {}) {
        const gameId = resolveToolGameId(args, execCtx)
        if (!gameId) return JSON.stringify({ ok: false, error: '无法定位当前对局会话' })
        return withGameLock(gameId, async () => {
          const { state, head } = await loadPhoneState(gameId, null, { allowAutoCommit: false })
          const context = await readCurrentContext(gameId, head.turn)
          const meta = turnInputMeta.get(gameId)
          const activeTurn = meta?.turn || (head.settled ? head.turn + 1 : Math.max(1, head.turn))
          const hasUnread = state.messages.some(m => m.sender === 'chenyan' && m.status === 'unread')
          const markProactive = !meta?.isPhoneTurn && !hasUnread
          const res = applyLinweiWechatTool(state, args, context, {
            markProactive,
            proactiveTurn: activeTurn,
          })
          if (!res.ok) {
            return JSON.stringify({
              ok: false,
              blocked: Boolean(res.blocked),
              message: res.message || res.error,
            })
          }
          await persistPhoneState(gameId, res.state, context, { head, fromTool: true, reason: 'phone_wechat' })
          return JSON.stringify({
            ok: true,
            gameTime: context.gameTime,
            messageId: res.message.id,
            markedReadCount: res.markedReadCount,
          })
        })
      },
    })

    tavern.registerTool({
      name: 'phone_moment',
      description:
        '林微操作手机朋友圈的统一工具：支持发朋友圈（post）、给指定朋友圈点赞（like）、或评论指定朋友圈（comment）。',
      parameters: {
        type: 'object',
        additionalProperties: false,
        required: ['action'],
        properties: {
          action: {
            type: 'string',
            enum: ['post', 'like', 'comment'],
            description: '朋友圈操作类型：post（发动态）/ like（点赞）/ comment（评论）',
          },
          text: { type: 'string', description: 'post 或 comment 时的文案内容' },
          location: { type: 'string', description: 'post 时的可选定位（如 街角咖啡馆、客厅画架）' },
          momentId: { type: 'string', description: 'like 或 comment 时的目标朋友圈 ID' },
        },
      },
      output: {
        schema: { type: 'string' },
        render: (_args, text) => [{ type: 'text', text: String(text || '') }],
      },
      modes: ['play', 'story'],
      instruction: [
        '【随身手机工具 · phone_moment】',
        '- 当林微在剧情中发朋友圈、点赞或评论陈言的朋友圈时调用 phone_moment；无相关剧情时无需主动调用。',
      ].join('\n'),
      async execute(args = {}, execCtx = {}) {
        const gameId = resolveToolGameId(args, execCtx)
        if (!gameId) return JSON.stringify({ ok: false, error: '无法定位当前对局会话' })
        return withGameLock(gameId, async () => {
          const { state, head } = await loadPhoneState(gameId, null, { allowAutoCommit: false })
          const context = await readCurrentContext(gameId, head.turn)
          const meta = turnInputMeta.get(gameId)
          const activeTurn = meta?.turn || (head.settled ? head.turn + 1 : Math.max(1, head.turn))
          const markProactive = !meta?.isPhoneTurn
          const res = applyLinweiMomentTool(state, args, context, {
            markProactive,
            proactiveTurn: activeTurn,
          })
          if (!res.ok) {
            return JSON.stringify({
              ok: false,
              blocked: Boolean(res.blocked),
              message: res.message || res.error,
            })
          }
          await persistPhoneState(gameId, res.state, context, { head, fromTool: true, reason: 'phone_moment' })
          return JSON.stringify({
            ok: true,
            action: res.action,
            momentId: res.moment?.id || '',
            gameTime: context.gameTime,
          })
        })
      },
    })
  }

  // 2. 动态上下文提醒（手机互动模式二选一 + 未读提醒 + 3 轮冷却主动互动提示；其余 0 Token 静默）
  if (typeof tavern.turnSection === 'function') {
    tavern.turnSection({
      name: 'linwei-phone-inbox',
      position: 'after',
      async text({ gameId, turn, input }) {
        if (!gameId) return ''
        const trimmed = String(input || '').trim()
        const isPhoneTurn = trimmed.startsWith('[手机微信]') || trimmed.startsWith('[手机朋友圈]')
        const { state, head } = await loadPhoneState(gameId, Number(turn) || null, { allowAutoCommit: false })
        const activeTurn = Number(turn) > 0 ? Math.floor(Number(turn)) : Math.max(1, head.turn)
        turnInputMeta.set(gameId, { turn: activeTurn, isPhoneTurn })
        const context = await readCurrentContext(gameId, Number(turn) || head.turn)
        return buildPhoneTurnReminder(state, context, input, activeTurn)
      },
    })
  }

  // 3. 时间线回退 / 重生成 / 分叉 / 结算同步
  const invalidateGame = async gameId => {
    if (!gameId) return
    return withGameLock(gameId, async () => {
      pendingByGame.delete(gameId)
      cache.delete(gameId)
      turnInputMeta.delete(gameId)

      const head = await readTurnHead(gameId)
      const gauge = await readGauge(gameId).catch(() => null)
      if (gauge) {
        let changed = false
        if (gauge.pending) {
          delete gauge.pending
          changed = true
        }
        if (gauge.mirror && Number(gauge.mirror.turn) > head.turn) {
          delete gauge.mirror
          changed = true
        }
        if (Number(gauge.phoneTurn) > head.turn) {
          gauge.phoneTurn = head.turn
          changed = true
        }
        if (changed) await flushGauge(gameId)
      }
      gauges.delete(gameId)

      const { state } = await loadPhoneState(gameId).catch(() => ({ state: createInitialPhoneState() }))
      const context = await readCurrentContext(gameId, head.turn).catch(() => extractLinweiPhoneContext(null))
      await publishPhone(gameId, state, context, 'timeline-changed', head.turn)
    })
  }

  const settleGameTurn = async ({ gameId, turn, textVersion, variables } = {}) => {
    if (!gameId) return
    return withGameLock(gameId, async () => {
      const head = await readTurnHead(gameId)
      const settledTurn = Number(turn) > 0 ? Math.floor(Number(turn)) : head.turn
      const resolvedTextVersion =
        typeof textVersion === 'string' && textVersion
          ? textVersion
          : head.turn === settledTurn
            ? head.textVersion
            : null
      const context = variables
        ? extractLinweiPhoneContext(variables)
        : await readCurrentContext(gameId, settledTurn)
      const pending = await resolvePendingFor(gameId)
      if (pending && (!settledTurn || settledTurn >= pending.targetTurn)) {
        const commitTurn = settledTurn > 0 ? settledTurn : pending.targetTurn
        await commitTurnSnapshot(gameId, pending.state, {
          turn: commitTurn,
          textVersion: resolvedTextVersion,
        })
        await publishPhone(gameId, pending.state, context, 'turn-settled', commitTurn)
        return
      }
      const { state } = await loadPhoneState(gameId, settledTurn || null, { allowAutoCommit: false })
      await publishPhone(gameId, state, context, 'turn-settled', settledTurn || null)
    })
  }

  if (typeof tavern.on === 'function') {
    try {
      tavern.on('story-rewound', ({ gameId }) => {
        void invalidateGame(gameId)
      })
    } catch {}
    try {
      tavern.on('turn-discarded', ({ gameId }) => {
        void invalidateGame(gameId)
      })
    } catch {}
    try {
      tavern.on('turn-settled', payload => {
        void settleGameTurn(payload)
      })
    } catch {}
  }
  if (typeof tavern.onTimelineChanged === 'function') {
    try {
      tavern.onTimelineChanged(({ gameId }) => {
        void invalidateGame(gameId)
      })
    } catch {}
  }
  if (typeof tavern.onGameRemoved === 'function') {
    try {
      tavern.onGameRemoved(({ gameId }) => {
        pendingByGame.delete(gameId)
        cache.delete(gameId)
        gauges.delete(gameId)
      })
    } catch {}
  }
  if (typeof tavern.onTurnSettled === 'function') {
    try {
      tavern.onTurnSettled(payload => settleGameTurn(payload))
    } catch {}
  }

  // 4. 注册面板 RPC 处理函数（callHost）
  if (typeof tavern.handle === 'function') {
    const reg = (sub, fn) => {
      try {
        tavern.handle(`${PHONE_PLUGIN_NAME}/${sub}`, fn)
      } catch {}
    }

    reg('phone:state', async ({ gameId, turn } = {}) => {
      if (!gameId) throw new Error('缺少 gameId')
      return withGameLock(gameId, async () => {
        const requestedTurn = Number(turn) > 0 ? Math.floor(Number(turn)) : null
        const { state, head, turn: resolvedTurn } = await loadPhoneState(gameId, requestedTurn)
        const statData = await readTurnStatData(gameId, resolvedTurn || head.turn)
        const context = extractLinweiPhoneContext(statData)
        return {
          phone: state,
          context,
          statData,
          turn: resolvedTurn || head.turn,
          latestTurn: head.turn,
          isLatest: !head.turn || !requestedTurn || requestedTurn >= head.turn,
          textVersion: head.textVersion,
        }
      })
    })

    reg('phone:wechat-read', async ({ gameId } = {}) => {
      if (!gameId) throw new Error('缺少 gameId')
      return withGameLock(gameId, async () => {
        const { state, head } = await loadPhoneState(gameId)
        const context = await readCurrentContext(gameId, head.turn)
        if (!state.unreadFromLinwei) return { ok: true, phone: state, context }
        const next = { ...state, unreadFromLinwei: 0 }
        await persistPhoneState(gameId, next, context, { head, reason: 'wechat-read' })
        return { ok: true, phone: next, context }
      })
    })

    reg('phone:wechat-send', async ({ gameId, text } = {}) => {
      if (!gameId) throw new Error('缺少 gameId')
      return withGameLock(gameId, async () => {
        const { state, head } = await loadPhoneState(gameId)
        const context = await readCurrentContext(gameId, head.turn)
        const res = applyPlayerWechatMessage(state, { text }, context)
        if (!res.ok) throw new Error(res.error || '发送失败')
        await persistPhoneState(gameId, res.state, context, {
          head,
          stageForNextTurn: res.triggerMainChat === true,
          reason: 'player-wechat',
        })
        return {
          ok: true,
          phone: res.state,
          context,
          message: res.message,
          held: res.held,
          heldReason: res.heldReason,
          notice: res.notice,
          triggerMainChat: res.triggerMainChat,
          mainChatText: res.mainChatText,
        }
      })
    })

    reg('phone:moment-like', async ({ gameId, momentId } = {}) => {
      if (!gameId) throw new Error('缺少 gameId')
      return withGameLock(gameId, async () => {
        const { state, head } = await loadPhoneState(gameId)
        const context = await readCurrentContext(gameId, head.turn)
        const res = applyPlayerMomentAction(state, { action: 'toggle_like', momentId }, context)
        if (!res.ok) throw new Error(res.error || '点赞失败')
        await persistPhoneState(gameId, res.state, context, { head, reason: 'moment-like' })
        return { ok: true, liked: res.liked, phone: res.state, context }
      })
    })

    reg('phone:moment-post', async ({ gameId, text, location, syncToChat = true } = {}) => {
      if (!gameId) throw new Error('缺少 gameId')
      return withGameLock(gameId, async () => {
        const { state, head } = await loadPhoneState(gameId)
        const context = await readCurrentContext(gameId, head.turn)
        const res = applyPlayerMomentAction(state, { action: 'post', text, location, syncToChat }, context)
        if (!res.ok) throw new Error(res.error || '发布失败')
        await persistPhoneState(gameId, res.state, context, {
          head,
          stageForNextTurn: res.triggerMainChat === true,
          reason: 'moment-post',
        })
        return {
          ok: true,
          phone: res.state,
          context,
          moment: res.moment,
          held: res.held,
          notice: res.notice,
          triggerMainChat: res.triggerMainChat,
          mainChatText: res.mainChatText,
        }
      })
    })

    reg('phone:moment-comment', async ({ gameId, momentId, text, syncToChat = true } = {}) => {
      if (!gameId) throw new Error('缺少 gameId')
      return withGameLock(gameId, async () => {
        const { state, head } = await loadPhoneState(gameId)
        const context = await readCurrentContext(gameId, head.turn)
        const res = applyPlayerMomentAction(
          state,
          { action: 'comment', momentId, text, syncToChat },
          context,
        )
        if (!res.ok) throw new Error(res.error || '评论失败')
        await persistPhoneState(gameId, res.state, context, {
          head,
          stageForNextTurn: res.triggerMainChat === true,
          reason: 'moment-comment',
        })
        return {
          ok: true,
          phone: res.state,
          context,
          moment: res.moment,
          comment: res.comment,
          held: res.held,
          notice: res.notice,
          triggerMainChat: res.triggerMainChat,
          mainChatText: res.mainChatText,
        }
      })
    })
  }
}
