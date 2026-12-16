// 《同居女友（林微）》随身手机模块（纯正文投影架构 · Single Source of Truth）
// - 正文（当前对话分支的 transcript + 附着于各楼层的 inline media）是微信与朋友圈的唯一数据源；
// - 右侧随身手机 UI 是当前分支的实时只读投影视图：重生成、回退、切版本、分叉、热推均天然 100% 一致；
// - 仅保留极简轻量状态：洗浴/入睡等离线滞留且尚未进入正文的 pendingQueue（进正文消化即清空）与已读/点赞/随手拍轻量 UI 偏好。

import {
  resolvePresenceStatus,
  detectLinweiOpeningPreset,
  OPENING_PRESET_DEFAULT,
  OPENING_PRESET_AFTERNOON_PHONE,
  OPENING_PRESET_FRIDAY_SCHEDULE,
} from './controller.mjs'
import {
  computeTextDigest,
  extractStatDataRoot,
  normalizeTextVersion,
  readGameTimeInfo,
  resolveActiveTurn,
  isPendingMatchingRegenerate,
  createTimelineStore,
} from './timeline-store.mjs'

export const PHONE_PLUGIN_NAME = 'linwei-mvu-controller'
export const PHONE_STATE_CHANNEL = 'phone'
export const PHONE_MEDIA_WECHAT_KIND = `${PHONE_PLUGIN_NAME}/wechat`
export const PHONE_MEDIA_MOMENT_KIND = `${PHONE_PLUGIN_NAME}/moment`
export const PHONE_MAX_MESSAGES = 80
export const PHONE_MAX_MOMENTS = 40
export const PHONE_MAX_COMMENTS_PER_MOMENT = 30
export const PHONE_MAX_ALBUM = 60
export const PROACTIVE_COOLDOWN_TURNS = 3
export const INITIAL_PROACTIVE_TURN = -99
const PHONE_PENDING_QUEUE_MAX = 20
const PHONE_ALBUM_SNAPS_MAX = 40

export const UNAVAILABLE_PRESENCES = Object.freeze(new Set(['洗浴中', '已入睡']))

const AFTERNOON_PHONE_FALLBACK_STAT_DATA = Object.freeze({
  时空: {
    累计天数: 4,
    星期: '周四',
    当前时间: '14:30',
    主角位置: '公司',
    林微位置: '街角咖啡馆',
    林微在场状态: '各自独处',
  },
  系统门控: {
    应当注入时空: true,
  },
})

const FRIDAY_SCHEDULE_FALLBACK_STAT_DATA = Object.freeze({
  时空: {
    累计天数: 5,
    星期: '周五',
    当前时间: '11:35',
    主角位置: '客厅画架',
    林微位置: '客厅画架',
    林微在场状态: '同处一室',
  },
  系统门控: {
    应当注入时空: true,
  },
})

export function createInitialPhoneState(openingPreset = OPENING_PRESET_DEFAULT) {
  const baseMoments = [
    {
      id: 'mom_init_2',
      author: 'linwei',
      authorName: '林微',
      text: '楼下转角那家咖啡馆的手冲耶加雪菲意外顺口，靠窗的位置还能看见梧桐树影，以后下午画稿有去处了。',
      photo: '靠窗原木小桌上放着一杯琥珀色的手冲咖啡，玻璃杯壁映着窗外斑驳的梧桐树影，旁边摊开一本速写本和一支削好的炭笔。',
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
      photo: '客厅落地窗边立着原木画架，晨光斜斜洒在刚绷好的素描纸上，窗台边摆着一排颜料管和半杯温水，空气里浮着细微的光尘。',
      location: '客厅画架',
      gameTime: '第1天 09:40',
      day: 1,
      clock: '09:40',
      likes: ['林微'],
      comments: [],
      seenByLinwei: true,
      createdAt: '2026-01-01T09:40:00.000Z',
    },
  ]

  const baseAlbum = [
    {
      id: 'pho_init_2',
      caption: '靠窗原木小桌上放着一杯琥珀色的手冲咖啡，玻璃杯壁映着窗外斑驳的梧桐树影，旁边摊开一本速写本和一支削好的炭笔。',
      time: '第1天 11:15',
      location: '街角咖啡馆',
      source: 'linwei',
    },
    {
      id: 'pho_init_1',
      caption: '客厅落地窗边立着原木画架，晨光斜斜洒在刚绷好的素描纸上，窗台边摆着一排颜料管和半杯温水，空气里浮着细微的光尘。',
      time: '第1天 09:40',
      location: '客厅画架',
      source: 'linwei',
    },
  ]

  if (openingPreset === OPENING_PRESET_AFTERNOON_PHONE) {
    const sketchPhoto =
      '街角咖啡馆靠窗的原木桌角，摊开的速写本上刚用铅笔勾出半幅窗外梧桐与行人的草图，旁边放着一杯冒着热气的红枣燕麦拿铁，下午两点的阳光斜斜落在纸页边缘。'
    return {
      version: 1,
      messages: [
        {
          id: 'msg_open2_1',
          sender: 'linwei',
          text: '下午好呀陈言，偷懒发张窗边速写给你看看～你那边忙完这阵了吗？',
          photo: sketchPhoto,
          emoji: '☕',
          gameTime: '第4天 14:29',
          day: 4,
          clock: '14:29',
          status: 'read',
          heldReason: '',
          createdAt: '2026-01-04T14:29:00.000Z',
        },
        {
          id: 'msg_open2_2',
          sender: 'linwei',
          text: '我刚在这边点了一杯热的坐着画画，傍晚顺路去街区商店买点菜，你晚上想吃点什么清淡的？',
          photo: '',
          emoji: '',
          gameTime: '第4天 14:30',
          day: 4,
          clock: '14:30',
          status: 'read',
          heldReason: '',
          createdAt: '2026-01-04T14:30:00.000Z',
        },
      ],
      moments: [
        {
          id: 'mom_open2_1',
          author: 'linwei',
          authorName: '林微',
          text: '周四下午的窗边位子刚刚好晒到一点暖阳，把这周商稿的草图顺手勾完了半页。',
          photo: sketchPhoto,
          location: '街角咖啡馆',
          gameTime: '第4天 13:50',
          day: 4,
          clock: '13:50',
          likes: [],
          comments: [],
          seenByLinwei: true,
          createdAt: '2026-01-04T13:50:00.000Z',
        },
        ...baseMoments,
      ],
      album: [
        {
          id: 'pho_open2_1',
          caption: sketchPhoto,
          time: '第4天 14:29',
          location: '街角咖啡馆',
          source: 'linwei',
        },
        ...baseAlbum,
      ],
      unreadFromLinwei: 2,
      lastProactiveTurn: INITIAL_PROACTIVE_TURN,
    }
  }

  return {
    version: 1,
    messages: [],
    moments: baseMoments,
    album: baseAlbum,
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

function normalizeToolSender(rawSender) {
  const s = String(rawSender ?? '').trim().toLowerCase()
  return s === 'player' || s === 'chenyan' ? 'player' : 'linwei'
}

function joinPhotoText(photo, text, quoteText = true) {
  const p = photo ? `[照片：${photo}]` : ''
  const t = text ? (quoteText ? `「${text}」` : text) : ''
  return p && t ? `${p} ${t}` : p || t
}

function formatHeldNotice(reason, kind) {
  const isBath = reason === '洗浴中'
  if (kind === 'wechat') {
    return isBath
      ? '林微正在洗澡，消息已发送（未读），等她忙完后会自动看到。'
      : '林微已入睡，消息已发送（未读），等她睡醒后会自动看到。'
  }
  const head = kind === 'post' ? '朋友圈已发布' : '评论已发送'
  return isBath ? `${head}；林微正在洗澡，等她忙完后会看到。` : `${head}；林微已入睡，等她睡醒后会看到。`
}

function appendAlbumPhoto(state, { caption, time, location, source } = {}) {
  const cleanCaption = cleanText(caption, 200)
  if (!cleanCaption) return { entry: null, duplicated: false }
  const list = Array.isArray(state.album) ? state.album : []
  const existing = list.find(item => item.caption === cleanCaption)
  if (existing) return { entry: existing, duplicated: true }
  const entry = {
    id: makeId('pho'),
    caption: cleanCaption,
    time: cleanText(time, 32) || '第1天 12:00',
    location: cleanText(location, 40),
    source: source === 'linwei' ? 'linwei' : 'player',
  }
  state.album = [entry, ...list].slice(0, PHONE_MAX_ALBUM)
  return { entry, duplicated: false }
}

function blockedPhoneResult(currentState, ctxInfo, suffix) {
  const label = ctxInfo.unavailableReason === '洗浴中' ? '正在浴室洗澡' : '已经入睡休息'
  return {
    ok: false,
    blocked: true,
    unavailableReason: ctxInfo.unavailableReason,
    message: `林微此刻${label}（${ctxInfo.gameTime}），${suffix}`,
    state: sanitizePhoneState(currentState),
  }
}

function markProactiveState(state, options, bumpUnread = false) {
  if (options?.markProactive === true && Number.isFinite(Number(options.proactiveTurn))) {
    state.lastProactiveTurn = Math.floor(Number(options.proactiveTurn))
    if (bumpUnread) state.unreadFromLinwei = Math.min(99, (state.unreadFromLinwei || 0) + 1)
  }
}

export function extractLinweiPhoneContext(variablesOrStatData) {
  const root = extractStatDataRoot(variablesOrStatData)
  const timeInfo = readGameTimeInfo(root)
  const { day, weekday, clock, gameTime } = timeInfo
  const heroLocation = String(root?.时空?.主角位置 || '客厅画架')
  const linweiLocation = String(root?.时空?.林微位置 || '客厅画架')
  const rawPresence = String(root?.时空?.林微在场状态 || root?.日程?.林微在场状态 || '').trim()
  const presence = rawPresence || resolvePresenceStatus(clock, heroLocation, linweiLocation)
  const unavailableReason = UNAVAILABLE_PRESENCES.has(presence) ? presence : ''
  const isApart = presence === '各自独处' || root?.时空?.是否同处一室 === false
  const isLifeNode = Boolean(root?.系统门控?.应当注入时空 === true || root?.系统门控?.应当注入日程 === true)

  return {
    day,
    weekday,
    clock,
    gameTime,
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
    .filter(item => item && typeof item === 'object' && (cleanText(item.text, 800) || cleanText(item.photo, 200)))
    .slice(-PHONE_MAX_MESSAGES)
    .map((item, idx) => ({
      id: cleanText(item.id, 64) || `msg_${idx + 1}`,
      sender: item.sender === 'chenyan' || item.sender === 'player' ? 'chenyan' : 'linwei',
      text: cleanText(item.text, 800),
      photo: cleanText(item.photo, 200),
      emoji: cleanText(item.emoji, 16),
      gameTime: cleanText(item.gameTime, 32) || '第1天 12:00',
      day: Math.max(1, Math.floor(Number(item.day) || 1)),
      clock: cleanText(item.clock, 12) || '12:00',
      status: item.status === 'unread' ? 'unread' : 'read',
      heldReason: UNAVAILABLE_PRESENCES.has(item.heldReason) ? item.heldReason : '',
      createdAt: cleanText(item.createdAt, 40) || new Date().toISOString(),
    }))

  const moments = rawMoments
    .filter(item => item && typeof item === 'object' && (cleanText(item.text, 600) || cleanText(item.photo, 200)))
    .slice(0, PHONE_MAX_MOMENTS)
    .map((item, idx) => {
      const author = item.author === 'chenyan' || item.author === 'player' ? 'chenyan' : 'linwei'
      const likes = Array.isArray(item.likes)
        ? [...new Set(item.likes.map(v => cleanText(v, 24)).filter(Boolean))].slice(0, 20)
        : []
      const comments = Array.isArray(item.comments)
        ? item.comments
            .filter(c => c && typeof c === 'object' && cleanText(c.text, 300))
            .slice(-PHONE_MAX_COMMENTS_PER_MOMENT)
            .map((c, cIdx) => {
              const cAuthor = c.author === 'chenyan' || c.author === 'player' ? 'chenyan' : 'linwei'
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
        photo: cleanText(item.photo, 200),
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

  const seenCaptions = new Set()
  const album = []
  const rawAlbum = Array.isArray(raw.album) ? raw.album : null
  if (rawAlbum) {
    for (let idx = 0; idx < rawAlbum.length && album.length < PHONE_MAX_ALBUM; idx += 1) {
      const item = rawAlbum[idx]
      if (!item || typeof item !== 'object') continue
      const caption = cleanText(item.caption, 200)
      if (!caption || seenCaptions.has(caption)) continue
      seenCaptions.add(caption)
      album.push({
        id: cleanText(item.id, 64) || `pho_${idx + 1}`,
        caption,
        time: cleanText(item.time, 32) || '第1天 12:00',
        location: cleanText(item.location, 40),
        source: item.source === 'linwei' ? 'linwei' : 'player',
      })
    }
  } else {
    for (const mom of moments) {
      if (!mom.photo || seenCaptions.has(mom.photo) || album.length >= PHONE_MAX_ALBUM) continue
      seenCaptions.add(mom.photo)
      album.push({
        id: `pho_${mom.id}`,
        caption: mom.photo,
        time: mom.gameTime,
        location: mom.location,
        source: mom.author === 'chenyan' ? 'player' : 'linwei',
      })
    }
  }

  const unreadFromLinwei = Math.max(0, Math.floor(Number(raw.unreadFromLinwei) || 0))
  const rawProactive = Number(raw.lastProactiveTurn)
  const lastProactiveTurn = Number.isFinite(rawProactive)
    ? Math.floor(rawProactive)
    : INITIAL_PROACTIVE_TURN
  return { version: 1, messages, moments, album, unreadFromLinwei, lastProactiveTurn }
}

/** [前台工具：phone_wechat] 支持 sender: "linwei" | "player"（默认 "linwei"），林微洗浴/入睡拦截，陈言不受拦截并可被同轮林微回复标为已读 */
export function applyLinweiWechatTool(
  currentState,
  args = {},
  ctxInfo = extractLinweiPhoneContext(null),
  options = {},
) {
  const toolSender = normalizeToolSender(args?.sender)
  const isPlayer = toolSender === 'player'
  const text = cleanText(args?.text, 800)
  const photo = cleanText(args?.photo, 200)
  const emoji = cleanText(args?.emoji, 16)
  if (!text && !photo) {
    return { ok: false, error: '消息内容 text 与照片描述 photo 不能同时为空。', state: sanitizePhoneState(currentState) }
  }
  if (!isPlayer && ctxInfo.unavailableReason && args?.force !== true) {
    return blockedPhoneResult(currentState, ctxInfo, '暂时不便看手机或回复微信。请等她忙完/睡醒后再处理未读消息。')
  }

  const next = sanitizePhoneState(currentState)
  let markedReadCount = 0
  if (!isPlayer) {
    for (const msg of next.messages) {
      if (msg.sender === 'chenyan' && msg.status === 'unread') {
        msg.status = 'read'
        msg.heldReason = ''
        markedReadCount += 1
      }
    }
  }

  const message = {
    id: makeId('msg'),
    sender: isPlayer ? 'chenyan' : 'linwei',
    text,
    photo,
    emoji,
    gameTime: ctxInfo.gameTime,
    day: ctxInfo.day,
    clock: ctxInfo.clock,
    status: isPlayer ? 'unread' : 'read',
    heldReason: isPlayer ? ctxInfo.unavailableReason || '' : '',
    createdAt: new Date().toISOString(),
  }
  next.messages = [...next.messages, message].slice(-PHONE_MAX_MESSAGES)
  if (photo) {
    appendAlbumPhoto(next, {
      caption: photo,
      time: ctxInfo.gameTime,
      location: isPlayer ? ctxInfo.heroLocation : ctxInfo.linweiLocation,
      source: isPlayer ? 'player' : 'linwei',
    })
  }
  if (isPlayer) {
    next.unreadFromLinwei = 0
    return {
      ok: true,
      sender: 'player',
      state: next,
      message,
      markedReadCount: 0,
      held: Boolean(ctxInfo.unavailableReason),
      heldReason: ctxInfo.unavailableReason || '',
    }
  }
  next.unreadFromLinwei = Math.min(99, (next.unreadFromLinwei || 0) + 1)
  markProactiveState(next, options, false)
  return { ok: true, sender: 'linwei', state: next, message, markedReadCount }
}

/** [前台工具：phone_moment] 支持 post/like/comment 与 sender: "linwei" | "player"（默认 "linwei"） */
export function applyLinweiMomentTool(
  currentState,
  args = {},
  ctxInfo = extractLinweiPhoneContext(null),
  options = {},
) {
  const toolSender = normalizeToolSender(args?.sender)
  const isPlayer = toolSender === 'player'
  const action = cleanText(args?.action, 16)
  if (!['post', 'like', 'comment'].includes(action)) {
    return { ok: false, error: 'action 只能是 post、like 或 comment。', state: sanitizePhoneState(currentState) }
  }
  if (!isPlayer && ctxInfo.unavailableReason && args?.force !== true) {
    return blockedPhoneResult(currentState, ctxInfo, '暂时不便刷或发朋友圈。')
  }

  const next = sanitizePhoneState(currentState)
  const actorAuthor = isPlayer ? 'chenyan' : 'linwei'
  const actorName = isPlayer ? '陈言' : '林微'

  if (action === 'post') {
    const text = cleanText(args?.text, 600)
    const photo = cleanText(args?.photo, 200)
    if (!text && !photo) return { ok: false, error: '发朋友圈时 text 与照片描述 photo 不能同时为空。', state: next }
    const location = cleanText(args?.location, 40)
    const moment = {
      id: makeId('mom'),
      author: actorAuthor,
      authorName: actorName,
      text,
      photo,
      location,
      gameTime: ctxInfo.gameTime,
      day: ctxInfo.day,
      clock: ctxInfo.clock,
      likes: [],
      comments: [],
      seenByLinwei: !isPlayer,
      createdAt: new Date().toISOString(),
    }
    next.moments = [moment, ...next.moments].slice(0, PHONE_MAX_MOMENTS)
    if (photo) {
      appendAlbumPhoto(next, {
        caption: photo,
        time: ctxInfo.gameTime,
        location: location || (isPlayer ? ctxInfo.heroLocation : ctxInfo.linweiLocation),
        source: isPlayer ? 'player' : 'linwei',
      })
    }
    if (!isPlayer) markProactiveState(next, options, true)
    return { ok: true, sender: toolSender, action: 'post', state: next, moment }
  }

  const momentId = cleanText(args?.momentId, 64)
  const target = next.moments.find(item => item.id === momentId)
  if (!target) return { ok: false, error: `找不到编号为 ${momentId || '(空)'} 的朋友圈动态。`, state: next }

  if (action === 'like') {
    if (!target.likes.includes(actorName)) target.likes = [...target.likes, actorName]
    if (!isPlayer) {
      target.seenByLinwei = true
      markProactiveState(next, options, true)
    }
    return { ok: true, sender: toolSender, action: 'like', state: next, moment: target }
  }

  const text = cleanText(args?.text, 300)
  if (!text) return { ok: false, error: '评论朋友圈时 text 不能为空。', state: next }
  const comment = { id: makeId('cmt'), author: actorAuthor, authorName: actorName, text, gameTime: ctxInfo.gameTime }
  target.comments = [...target.comments, comment].slice(-PHONE_MAX_COMMENTS_PER_MOMENT)
  target.seenByLinwei = !isPlayer
  if (!isPlayer) markProactiveState(next, options, true)
  return { ok: true, sender: toolSender, action: 'comment', state: next, moment: target, comment }
}

/**
 * [玩家手机微信发送 + 状态感知 0 Token 扣押]
 * - 林微处于洗浴中 / 已入睡：0 Token 扣押，写入手机记录标为 unread，不触发主对话；
 * - 林微清醒中：写入手机记录，并返回主对话自然文本供触发前台演出与 phone_wechat 回复。
 */
export function applyPlayerWechatMessage(
  currentState,
  { text, photo } = {},
  ctxInfo = extractLinweiPhoneContext(null),
) {
  const clean = cleanText(text, 800)
  const cleanPhoto = cleanText(photo, 200)
  if (!clean && !cleanPhoto) {
    return { ok: false, error: '发送内容与照片描述不能同时为空。', state: sanitizePhoneState(currentState) }
  }
  const next = sanitizePhoneState(currentState)
  const held = Boolean(ctxInfo.unavailableReason)
  const message = {
    id: makeId('msg'),
    sender: 'chenyan',
    text: clean,
    photo: cleanPhoto,
    emoji: '',
    gameTime: ctxInfo.gameTime,
    day: ctxInfo.day,
    clock: ctxInfo.clock,
    status: 'unread',
    heldReason: ctxInfo.unavailableReason || '',
    createdAt: new Date().toISOString(),
  }
  next.messages = [...next.messages, message].slice(-PHONE_MAX_MESSAGES)
  if (cleanPhoto) appendAlbumPhoto(next, { caption: cleanPhoto, time: ctxInfo.gameTime, location: ctxInfo.heroLocation, source: 'player' })
  next.unreadFromLinwei = 0

  if (held) {
    return {
      ok: true,
      state: next,
      message,
      held: true,
      heldReason: ctxInfo.unavailableReason,
      notice: formatHeldNotice(ctxInfo.unavailableReason, 'wechat'),
      triggerMainChat: false,
      mainChatText: '',
    }
  }

  const mainChatText = `[手机微信] 我给林微发了条微信：${joinPhotoText(cleanPhoto, clean, !cleanPhoto)}`

  return {
    ok: true,
    state: next,
    message,
    held: false,
    heldReason: '',
    notice: '',
    triggerMainChat: true,
    mainChatText,
  }
}

/**
 * [玩家朋友圈互动：0 Token 点赞 Fast Path / 发动态 / 评论]
 */
export function applyPlayerMomentAction(
  currentState,
  { action, text, photo, location, momentId, syncToChat = true } = {},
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
    const cleanPhoto = cleanText(photo, 200)
    if (!clean && !cleanPhoto) return { ok: false, error: '朋友圈内容与配图描述不能同时为空。', state: next }
    const loc = cleanText(location, 40)
    const moment = {
      id: makeId('mom'),
      author: 'chenyan',
      authorName: '陈言',
      text: clean,
      photo: cleanPhoto,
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
    if (cleanPhoto) appendAlbumPhoto(next, { caption: cleanPhoto, time: ctxInfo.gameTime, location: loc || ctxInfo.heroLocation, source: 'player' })
    const shouldTrigger = Boolean(syncToChat) && !held
    const notice = Boolean(syncToChat) && held ? formatHeldNotice(ctxInfo.unavailableReason, 'post') : ''
    const postBody = joinPhotoText(cleanPhoto, clean, true)
    return {
      ok: true,
      action: 'post',
      state: next,
      moment,
      held: Boolean(syncToChat) && held,
      notice,
      triggerMainChat: shouldTrigger,
      mainChatText: shouldTrigger
        ? `[手机朋友圈] 我发了条新朋友圈：${postBody}${loc ? `（定位：${loc}）` : ''}`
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
    const notice = Boolean(syncToChat) && held ? formatHeldNotice(ctxInfo.unavailableReason, 'comment') : ''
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
 * [玩家随手拍入库（0 Token）：将纯文字照片存入手机相册 album，自动附带当前游戏时间与主角位置]
 */
export function applyPlayerAlbumSnap(
  currentState,
  { caption, location } = {},
  ctxInfo = extractLinweiPhoneContext(null),
) {
  const cleanCaption = cleanText(caption, 200)
  if (!cleanCaption) {
    return { ok: false, error: '照片画面描述不能为空。', state: sanitizePhoneState(currentState) }
  }
  const next = sanitizePhoneState(currentState)
  const { entry, duplicated } = appendAlbumPhoto(next, {
    caption: cleanCaption,
    time: ctxInfo.gameTime,
    location: cleanText(location, 40) || ctxInfo.heroLocation,
    source: 'player',
  })
  return {
    ok: true,
    state: next,
    photo: entry,
    duplicated,
    triggerMainChat: false,
  }
}

const PHONE_WECHAT_TURN_GUIDE = [
  '【手机微信互动模式 · 二选一分支指令】',
  '请结合林微当前人设、关系阶段与在场情境，在以下两种方式中自然二选一：',
  '- 分支 A · 通过手机回复（最常见）：',
  '  1. 必须实际调用 `phone_wechat` 工具发送微信消息（默认 `sender: "linwei"`，只有调用工具才会真正发到玩家手机并消除未读状态）——完全根据当下情境与情绪，模仿真实人类的微信聊天习惯，可以随手回几个字或一个表情、可以连续发几条碎片消息、也可以认真打一整段长消息倾诉或解释，条数与长短不限；在适合分享画面的情境下，还可附带可选参数 `photo`（≤200 字纯文字画面描述，支持只发照片不配文字，或文字+照片同发）；',
  '  2. 系统会自动把你通过 `phone_wechat` 发出的每一条微信消息与拍立得照片，按工具调用发生的精确位置就地内嵌渲染在正文里，并同步到玩家随身手机；**严禁在正文里手写复述、抄录或用引用块写出微信消息原文或照片描述**；',
  '  3. 正文只需自然写出 1~3 句简短的现场动作、神态或场景续写（可在调用工具前先写一句她拿起手机/低头打字的动作，也可在调用工具后顺手补一句发完消息后的神态或现实场景衔接，让手机聊天与现实画面丝滑衔接，不铺陈冗长环境散文）。',
  '- 分支 B · 此刻选择不回手机（如害羞、赌气、手头正忙、或两人就在对面懒得打字直接抬头开口）：',
  '  1. 不调用 phone_wechat；',
  '  2. 改为输出正常正文，生动描写她看到消息后为何不回、或直接抬头开口回应你的真实反应。',
  '- 防重复发送：玩家本轮已通过右侧手机 UI 直接发送（输入带 `[手机微信]` 前缀），该消息已写入手机，**严禁**再传 `sender: "player"` 重复发送。',
].join('\n')

const PHONE_MOMENT_TURN_GUIDE = [
  '【手机朋友圈互动模式 · 二选一分支指令】',
  '请结合林微当前人设、关系阶段与在场情境，在以下两种方式中自然二选一：',
  '- 分支 A · 通过手机互动（最常见）：',
  '  1. 必须实际调用 `phone_moment`（like / comment / post）或 `phone_wechat` 工具回应（默认 `sender: "linwei"`，条数与长短不限；在适合分享画面的情境下，可给 `phone_moment`（`action: "post"`）或 `phone_wechat` 附带可选参数 `photo`（≤200 字纯文字画面描述）模拟发照片），只有真正调用工具才会同步到玩家手机；',
  '  2. 系统会自动把你通过工具发出的朋友圈动态、评论、点赞、拍立得照片或微信消息，按调用位置就地内嵌渲染在正文里；**严禁在正文里手写复述或用引用块抄录朋友圈文案、评论或微信原文**；',
  '  3. 正文只需自然衔接 1~3 句简短的现场动作、神态或场景续写（不铺陈冗长环境散文，让手机互动与现实场景丝滑衔接）。',
  '- 分支 B · 此刻选择不在手机上回应（如害羞、手头正忙、或恰好同处一室直接当面聊起）：',
  '  1. 不调用 phone_moment / phone_wechat；',
  '  2. 改为输出正常正文，生动描写她刷到这条动态后的真实神态或当面反应。',
  '- 防重复发送：玩家本轮已通过右侧手机 UI 直接发送（输入带 `[手机朋友圈]` 前缀），该动态/评论已写入手机，**严禁**再传 `sender: "player"` 重复发送。',
].join('\n')

const PHONE_NATURAL_PLAYER_REGEX =
  /(?:(?:发|回|给林微发|给她发).{0,8}(?:微信|消息|照片)|(?:微信|手机).{0,6}(?:问|说|发|回)|发.{0,6}朋友圈|朋友圈.{0,6}(?:点赞|评论|发))/i

function buildNaturalPlayerSyncGuide(ctxInfo) {
  const unavailableTip = ctxInfo.unavailableReason
    ? `林微此刻${ctxInfo.unavailableReason}不便看手机，陈言发出的消息会保持未读，切勿以 \`sender: "linwei"\` 回复。`
    : '若林微随后要通过手机回复或互动，可再以默认 `sender: "linwei"` 调用 `phone_wechat` / `phone_moment`（会自动将陈言刚才的未读消息标为已读）。'
  return [
    '【随身手机 · 玩家自然语言同步指引】',
    '- 玩家本轮在主输入框用自然语言描述了陈言发微信/照片或发朋友圈/点赞/评论，或剧情自然需要陈言通过手机发言/互动时：可调用 `phone_wechat` 或 `phone_moment` 并传 `sender: "player"`，将陈言的微信或朋友圈内容同步写入手机并就地渲染内嵌卡片。',
    `- ${unavailableTip}`,
  ].join('\n')
}

/**
 * [动态上下文提醒（0 Token 静默门控）]
 * 1. `[手机微信]` / `[手机朋友圈]` 注入二选一分支与防重复约束；主输入框自然语言发手机行为注入 player 同步指引；
 * 2. 林微清醒且有未读消息/未看朋友圈时追加提醒；
 * 3. 普通轮次满 3 轮冷却且各自独处/生活节点时轻柔注入自主互动提示；其余 0 Token 静默。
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
    blocks.push(PHONE_WECHAT_TURN_GUIDE)
  } else if (isMomentTurn) {
    blocks.push(PHONE_MOMENT_TURN_GUIDE)
  } else if (PHONE_NATURAL_PLAYER_REGEX.test(trimmedInput)) {
    blocks.push(buildNaturalPlayerSyncGuide(ctxInfo))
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
          lines.push(`  · [${msg.gameTime}]${heldTag} 陈言：${joinPhotoText(msg.photo, msg.text, true)}`)
        }
        lines.push('  → 如剧情自然要回复微信，必须实际调用 phone_wechat 工具（支持单轮连发与可选 photo 模拟发照片；消息会自动内嵌显示在正文对应位置并同步标为已读，请勿在正文里手写复述微信内容）。')
      }
      if (unseenMoments.length) {
        lines.push(`- 朋友圈有 ${unseenMoments.length} 条陈言相关的新动态/新评论待林微查看：`)
        for (const mom of unseenMoments.slice(0, 4)) {
          const lastCmt = mom.comments.filter(c => c.author === 'chenyan').at(-1)
          if (mom.author === 'chenyan') {
            const body = joinPhotoText(mom.photo.slice(0, 60), mom.text.slice(0, 80), true)
            lines.push(`  · [momentId=${mom.id}] 陈言新发朋友圈（${mom.gameTime}）：${body}`)
          } else if (lastCmt) {
            lines.push(`  · [momentId=${mom.id}] 陈言评论了林微的朋友圈：「${lastCmt.text.slice(0, 80)}」`)
          }
        }
        lines.push('  → 如剧情自然要互动，必须实际调用 phone_moment（like / comment / post，发动态可附带 photo 配图描述；互动卡片会自动内嵌显示在正文对应位置，请勿在正文里手写复述）。')
      }
      blocks.push(lines.join('\n'))
    } else if (!isWechatTurn && !isMomentTurn) {
      const turnNum = Math.max(1, Math.floor(Number(currentTurn) || 1))
      const cooldownOk = turnNum - state.lastProactiveTurn >= PROACTIVE_COOLDOWN_TURNS
      const sceneTrigger = Boolean(ctxInfo.isApart || ctxInfo.isLifeNode)
      if (cooldownOk && sceneTrigger) {
        blocks.push(
          '[随身手机 · 自主互动] 此刻林微清醒且适合随手用手机（当前为各自独处或新时段节点）。若符合她此刻的心情、作息与关系阶段，可以顺手主动以林微身份（默认 `sender: "linwei"`）调用 phone_wechat 给陈言发条微信，或调用 phone_moment 发条日常朋友圈（适合分享画面时可附带可选 photo 参数模拟发照片；工具发出的内容会自动内嵌渲染在正文对应位置，无需在正文手写复述）；若当下没什么想发，完全不必勉强，照常写正文即可。',
        )
      }
    }
  }

  return blocks.join('\n\n')
}

export function sanitizeWechatCandidateText(raw) {
  let text = String(raw ?? '')
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!text) return ''

  const quotePairs = [
    ['「', '」'],
    ['『', '』'],
    ['“', '”'],
    ['"', '"'],
    ['‘', '’'],
    ["'", "'"],
  ]

  for (let pass = 0; pass < 4; pass++) {
    const before = text
    text = text
      .replace(/^[\[【]\s*手机微信\s*[\]】]\s*/i, '')
      .replace(/^(?:（[^）]{1,18}）|\([^)]{1,18}\))\s*/, '')
      .replace(
        /^(?:我?(?:拿起|掏出|打开|点开|低头看|低头刷|低头)?(?:手机)?(?:给林微)?(?:发了?条?微信|发消息|回微信|回消息|回复(?:林微)?)|(?:陈言|我))\s*[:：]\s*/,
        '',
      )
      .trim()

    for (const [open, close] of quotePairs) {
      if (text.length >= 2 && text.startsWith(open) && text.endsWith(close)) {
        text = text.slice(open.length, text.length - close.length).trim()
      }
    }
    if (text === before) break
  }

  return cleanText(text, 120)
}

export function sanitizeWechatCandidates(rawList, maxCount = 3) {
  const list = Array.isArray(rawList) ? rawList : []
  const limit = Math.min(6, Math.max(1, Math.floor(Number(maxCount) || 3)))
  const seen = new Set()
  const out = []
  for (const item of list) {
    const rawText = typeof item === 'string' ? item : item?.text
    const text = sanitizeWechatCandidateText(rawText)
    if (!text || seen.has(text)) continue
    seen.add(text)
    const label = cleanText(typeof item === 'object' && item ? item.label || item.routeTag || '' : '', 24)
    out.push(label ? { text, label } : { text })
    if (out.length >= limit) break
  }
  return out
}

function formatWechatHistoryLines(messages, unreadFromLinwei = 0, limit = 8) {
  const list = Array.isArray(messages) ? messages : []
  if (!list.length) return []
  const recent = list.slice(-limit)
  let unreadLeft = Math.max(0, Math.floor(Number(unreadFromLinwei) || 0))
  const unreadLinweiIds = new Set()
  for (let i = list.length - 1; i >= 0 && unreadLeft > 0; i--) {
    if (list[i]?.sender === 'linwei') {
      unreadLinweiIds.add(list[i].id)
      unreadLeft--
    }
  }
  return recent.map(msg => {
    const who = msg.sender === 'linwei' ? '林微' : '陈言'
    const parts = []
    if (msg.photo) parts.push(`[照片：${msg.photo}]`)
    if (msg.text) parts.push(msg.text)
    if (msg.emoji) parts.push(msg.emoji)
    const content = parts.join(' ').trim() || '（空消息）'
    let statusTag = ''
    if (msg.sender === 'chenyan') {
      statusTag = msg.status === 'unread' ? (msg.heldReason ? `未读·${msg.heldReason}` : '未读') : '已读'
    } else if (unreadLinweiIds.has(msg.id)) {
      statusTag = '未读'
    } else {
      statusTag = '已读'
    }
    return `- [${msg.gameTime || ''}] ${who}（${statusTag}）：${content}`
  })
}

export function buildWechatCandidateGuidance(phoneState, context, count = 3) {
  const state = sanitizePhoneState(phoneState)
  const ctxInfo = context || extractLinweiPhoneContext(null)
  const targetCount = Math.min(6, Math.max(1, Math.floor(Number(count) || 3)))
  const historyLines = formatWechatHistoryLines(state.messages, state.unreadFromLinwei, 8)
  const presenceDesc = ctxInfo.unavailableReason
    ? `${ctxInfo.presence}（她此刻暂时看不到手机，发出的消息会先留作未读，等她回来/醒来再看）`
    : `${ctxInfo.presence}（可随时看到并回复微信）`

  const lines = [
    '【手机微信候选项任务】',
    `当前场景：玩家（陈言）正在手机微信界面里给林微发消息，而不是面对面写大段旁白。`,
    `当前状态：${ctxInfo.gameTime}（${ctxInfo.weekday}）｜陈言在「${ctxInfo.heroLocation}」，林微在「${ctxInfo.linweiLocation}」｜林微在场状态：${presenceDesc}。`,
    historyLines.length
      ? `最近微信记录（按时间顺序，共 ${historyLines.length} 条）：\n${historyLines.join('\n')}`
      : '最近微信记录：暂无历史微信，这是本局发出的第一条微信消息。',
    '',
    `请结合完整剧情脉络与上述微信上下文，为玩家生成 ${targetCount} 条不同风格（例如：温和关心 / 轻巧调侃 / 顺手约时间或日常分享）的简短自然微信口语回复：`,
    '1. 每条候选项都必须是可以直接发出的纯微信对话原文，长度以 10~45 字为宜，可自然带 0~1 个 emoji；',
    '2. 严格禁止包含「我拿起手机」「低头打字」「给林微发微信：」「[手机微信]」等旁白、动作描写或标签前缀，也不要在外层套引号；',
    '3. 贴合当前两人的关系阶段、时间地点与林微在场状态（如她在洗浴中或已入睡，可自然叮嘱洗完/醒了再回）。',
  ]
  return lines.join('\n')
}

export function buildPhoneCandidateSection(phoneState, context) {
  const state = sanitizePhoneState(phoneState)
  if (!state.messages.length) return ''
  const ctxInfo = context || extractLinweiPhoneContext(null)
  const recentLines = formatWechatHistoryLines(state.messages, state.unreadFromLinwei, 3)
  if (!recentLines.length) return ''
  const unreadHint =
    state.unreadFromLinwei > 0 ? `（林微有 ${state.unreadFromLinwei} 条未读微信）` : ''
  return [
    `[随身手机 · 近期微信参考] 林微当前${ctxInfo.presence}${unreadHint}，最近微信：`,
    ...recentLines,
  ].join('\n')
}

export function parsePlayerPhoneInput(input) {
  const trimmed = String(input || '').trim()
  if (!trimmed) return null

  if (trimmed.startsWith('[手机微信]')) {
    const rest = trimmed.slice('[手机微信]'.length).trim()
    const body = rest.replace(/^我给林微发了(?:条微信|张照片)：/, '').trim()
    const photoMatch = body.match(/^\[照片：([\s\S]+?)\](?:\s+([\s\S]*))?$/)
    if (photoMatch) {
      const photo = cleanText(photoMatch[1], 200)
      const tail = String(photoMatch[2] || '').trim()
      const quotedTail = tail.match(/^「([\s\S]+)」$/)
      const text = cleanText(quotedTail ? quotedTail[1] : tail, 800)
      return photo || text ? { type: 'wechat', text, photo, mainChatText: trimmed } : null
    }
    const match = body.match(/^「([\s\S]+)」$/)
    const text = cleanText(match ? match[1] : body, 800)
    return text ? { type: 'wechat', text, photo: '', mainChatText: trimmed } : null
  }

  if (trimmed.startsWith('[手机朋友圈]')) {
    const rest = trimmed.slice('[手机朋友圈]'.length).trim()
    const postMatch = rest.match(
      /^我发了条新朋友圈：(?:\[照片：([\s\S]+?)\])?\s*(?:「([\s\S]+?)」)?(?:（定位：([^）]+)）)?$/,
    )
    if (postMatch && (postMatch[1] || postMatch[2])) {
      const photo = cleanText(postMatch[1] || '', 200)
      const text = cleanText(postMatch[2] || '', 600)
      const location = cleanText(postMatch[3] || '', 40)
      return text || photo ? { type: 'moment-post', text, photo, location, mainChatText: trimmed } : null
    }
    const commentMatch = rest.match(/^我在([^的]+)的朋友圈下评论：「([\s\S]+)」$/)
    if (commentMatch) {
      const authorName = cleanText(commentMatch[1], 24)
      const text = cleanText(commentMatch[2], 300)
      return text ? { type: 'moment-comment', authorName, text, mainChatText: trimmed } : null
    }
  }

  return null
}

function applyTurnUserAction(baseState, action, ctxInfo = extractLinweiPhoneContext(null)) {
  const next = sanitizePhoneState(baseState)
  if (!action || typeof action !== 'object') return next

  if (action.type === 'wechat') {
    if (
      action.message &&
      typeof action.message === 'object' &&
      (cleanText(action.message.text, 800) || cleanText(action.message.photo, 200))
    ) {
      const existingId = cleanText(action.message.id, 64)
      if (existingId && next.messages.some(m => m.id === existingId)) return next
      const restored = {
        id: existingId || makeId('msg'),
        sender: 'chenyan',
        text: cleanText(action.message.text, 800),
        photo: cleanText(action.message.photo, 200),
        emoji: cleanText(action.message.emoji, 16),
        gameTime: cleanText(action.message.gameTime, 32) || ctxInfo.gameTime,
        day: Math.max(1, Math.floor(Number(action.message.day) || ctxInfo.day)),
        clock: cleanText(action.message.clock, 12) || ctxInfo.clock,
        status: 'unread',
        heldReason: '',
        createdAt: cleanText(action.message.createdAt, 40) || new Date().toISOString(),
      }
      next.messages = [...next.messages, restored].slice(-PHONE_MAX_MESSAGES)
      if (restored.photo) {
        appendAlbumPhoto(next, {
          caption: restored.photo,
          time: restored.gameTime,
          location: ctxInfo.heroLocation,
          source: 'player',
        })
      }
      next.unreadFromLinwei = 0
      return next
    }
    const text = cleanText(action.text, 800)
    const photo = cleanText(action.photo, 200)
    if (!text && !photo) return next
    const res = applyPlayerWechatMessage(next, { text, photo }, { ...ctxInfo, unavailableReason: '', online: true })
    return res.ok ? res.state : next
  }

  if (action.type === 'moment-post') {
    if (
      action.moment &&
      typeof action.moment === 'object' &&
      (cleanText(action.moment.text, 600) || cleanText(action.moment.photo, 200))
    ) {
      const existingId = cleanText(action.moment.id, 64)
      if (existingId && next.moments.some(m => m.id === existingId)) return next
      const restored = {
        id: existingId || makeId('mom'),
        author: 'chenyan',
        authorName: '陈言',
        text: cleanText(action.moment.text, 600),
        photo: cleanText(action.moment.photo, 200),
        location: cleanText(action.moment.location, 40),
        gameTime: cleanText(action.moment.gameTime, 32) || ctxInfo.gameTime,
        day: Math.max(1, Math.floor(Number(action.moment.day) || ctxInfo.day)),
        clock: cleanText(action.moment.clock, 12) || ctxInfo.clock,
        likes: [],
        comments: [],
        seenByLinwei: false,
        createdAt: cleanText(action.moment.createdAt, 40) || new Date().toISOString(),
      }
      next.moments = [restored, ...next.moments].slice(0, PHONE_MAX_MOMENTS)
      if (restored.photo) {
        appendAlbumPhoto(next, {
          caption: restored.photo,
          time: restored.gameTime,
          location: restored.location || ctxInfo.heroLocation,
          source: 'player',
        })
      }
      return next
    }
    const res = applyPlayerMomentAction(
      next,
      { action: 'post', text: action.text, photo: action.photo, location: action.location, syncToChat: true },
      { ...ctxInfo, unavailableReason: '', online: true },
    )
    return res.ok ? res.state : next
  }

  if (action.type === 'moment-comment') {
    const target = action.momentId
      ? next.moments.find(m => m.id === action.momentId)
      : next.moments.find(m => m.authorName === action.authorName)
    if (!target) return next
    if (action.comment && typeof action.comment === 'object' && cleanText(action.comment.text, 300)) {
      const existingId = cleanText(action.comment.id, 64)
      if (existingId && target.comments.some(c => c.id === existingId)) return next
      const restored = {
        id: existingId || makeId('cmt'),
        author: 'chenyan',
        authorName: '陈言',
        text: cleanText(action.comment.text, 300),
        gameTime: cleanText(action.comment.gameTime, 32) || ctxInfo.gameTime,
      }
      target.comments = [...target.comments, restored].slice(-PHONE_MAX_COMMENTS_PER_MOMENT)
      target.seenByLinwei = false
      return next
    }
    const res = applyPlayerMomentAction(
      next,
      { action: 'comment', momentId: target.id, text: action.text, syncToChat: true },
      { ...ctxInfo, unavailableReason: '', online: true },
    )
    return res.ok ? res.state : next
  }

  return next
}

/**
 * 根据截至当前工具调用前已输出的正文前缀，构造内嵌媒体卡片的锚点：
 * - 前缀为空（Step 1 无前缀文本直接调工具）：使用开头锚点 { para: 0, end: 0 }，anchor 为空串；
 * - 前缀非空（写了一段再调工具）：提取末段末尾稳健片段作为 anchor，并附带段号 { para }。
 */
export function buildInlineAnchorFromPrefix(replyPrefix = '') {
  const normalized = String(replyPrefix || '').replace(/\r\n?/g, '\n').trim()
  if (!normalized) {
    return { anchor: '', anchorPoint: { para: 0, end: 0 } }
  }
  const paragraphs = normalized
    .split(/\n[ \t]*\n+/)
    .map(p => p.trim())
    .filter(Boolean)
  const para = Math.max(1, paragraphs.length)
  const lastPara = paragraphs.at(-1) || normalized
  let snippet = lastPara
  if (snippet.length > 80) {
    const tail = snippet.slice(-80)
    const boundary = tail.search(/[。！？!?…\n]/)
    snippet = boundary >= 0 && tail.length - (boundary + 1) >= 8 ? tail.slice(boundary + 1).trim() : tail.trim()
  }
  const strippedLen = snippet.replace(/[\s*_~`#>|\u200b]/g, '').length
  if (strippedLen < 2) {
    const fallback = normalized.slice(-80).trim()
    if (fallback.replace(/[\s*_~`#>|\u200b]/g, '').length < 2) {
      return { anchor: '', anchorPoint: { para: 0, end: 0 } }
    }
    snippet = fallback
  }
  return {
    anchor: snippet.slice(0, 500),
    anchorPoint: { para },
  }
}

export function buildWechatMediaItem(message, { anchor = '', anchorPoint = { para: 0, end: 0 } } = {}) {
  const isPlayer = message?.sender === 'chenyan' || message?.sender === 'player'
  return {
    kind: PHONE_MEDIA_WECHAT_KIND,
    status: 'ready',
    anchor: String(anchor || ''),
    anchorPoint,
    data: {
      id: String(message?.id || ''),
      sender: isPlayer ? 'player' : 'linwei',
      senderName: isPlayer ? '陈言' : '林微',
      text: String(message?.text || ''),
      photo: String(message?.photo || ''),
      emoji: String(message?.emoji || ''),
      gameTime: String(message?.gameTime || ''),
      day: Number(message?.day) || 1,
      clock: String(message?.clock || ''),
    },
  }
}

export function buildMomentMediaItem(res, ctxInfo = {}, { anchor = '', anchorPoint = { para: 0, end: 0 } } = {}) {
  const action = String(res?.action || 'post')
  const moment = res?.moment || {}
  const comment = res?.comment || {}
  const isPlayer =
    res?.sender === 'player' ||
    res?.sender === 'chenyan' ||
    (action === 'post' && (moment.author === 'chenyan' || moment.author === 'player')) ||
    (action === 'comment' && (comment.author === 'chenyan' || comment.author === 'player'))
  const actor = isPlayer ? 'player' : 'linwei'
  const actorName = isPlayer ? '陈言' : '林微'
  return {
    kind: PHONE_MEDIA_MOMENT_KIND,
    status: 'ready',
    anchor: String(anchor || ''),
    anchorPoint,
    data: {
      action,
      sender: actor,
      actor,
      actorName,
      momentId: String(moment.id || ''),
      momentAuthorName: String(moment.authorName || ''),
      momentText: cleanText(moment.text, 160),
      text: action === 'comment' ? String(comment.text || '') : String(moment.text || ''),
      photo: action === 'post' ? String(moment.photo || '') : '',
      location: action === 'post' ? String(moment.location || '') : '',
      gameTime: String((action === 'comment' ? comment.gameTime : moment.gameTime) || ctxInfo?.gameTime || ''),
    },
  }
}

function normalizeAnchorMatchText(text) {
  return String(text ?? "").replace(/\s+/g, "")
}

function deterministicProjectedId(prefix, turn, seedText) {
  const digest = computeTextDigest(`${turn}:${seedText}`)
  return `${prefix}_t${turn}_${digest ? digest.slice(0, 10) : "0"}`
}

function isoTimeFromEpoch(ms) {
  const num = Number(ms)
  if (Number.isFinite(num) && num > 0) {
    try {
      return new Date(num).toISOString()
    } catch {}
  }
  return "2026-01-01T00:00:00.000Z"
}

function findTargetMomentInState(state, { momentId = "", momentText = "", momentAuthorName = "" } = {}) {
  const list = Array.isArray(state?.moments) ? state.moments : []
  if (momentId) {
    const byId = list.find(m => m.id === momentId)
    if (byId) return byId
  }
  if (momentText) {
    const cleanTarget = cleanText(momentText, 160)
    const byText = list.find(m => cleanText(m.text, 160) === cleanTarget)
    if (byText) return byText
  }
  if (momentAuthorName) {
    const byAuthor = list.find(m => m.authorName === momentAuthorName)
    if (byAuthor) return byAuthor
  }
  return null
}

function selectTurnMediaItems(mediaItems, turn, assistantRow) {
  const relevant = (Array.isArray(mediaItems) ? mediaItems : []).filter(
    item =>
      item &&
      typeof item === "object" &&
      Number(item.turn) === turn &&
      item.streaming !== true &&
      (item.kind === PHONE_MEDIA_WECHAT_KIND || item.kind === PHONE_MEDIA_MOMENT_KIND),
  )
  if (!relevant.length) return []

  const groupsByKey = new Map()
  for (const item of relevant) {
    const key = typeof item.textVersion === "string" ? item.textVersion : ""
    let group = groupsByKey.get(key)
    if (!group) {
      group = { key, hasCurrent: false, maxCreatedAt: 0, items: [] }
      groupsByKey.set(key, group)
    }
    if (item.current === true) group.hasCurrent = true
    const created = Number(item.createdAt) || 0
    if (created > group.maxCreatedAt) group.maxCreatedAt = created
    group.items.push(item)
  }

  const sortItems = items =>
    [...items].sort((a, b) => (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0))

  // 规则 1：宿主已明确标记 current === true 的版本分组直接命中
  for (const group of groupsByKey.values()) {
    if (group.hasCurrent) return sortItems(group.items)
  }

  // 规则 2：无 current === true（常见于热推更新开场白导致前缀哈希整体漂移，或本轮重生成为 0 工具调用分支）：
  // 2a) 若分组携带 turnSourceDigest，严格要求与当前楼层正文 SHA-256 一致；
  // 2b) 兼容历史旧局（无 turnSourceDigest）：通过内嵌卡片 anchor 文本精确命中当前楼层正文。
  const turnText = String(assistantRow?.sourceText || assistantRow?.text || "")
  const turnDigest = computeTextDigest(turnText)
  const normTurnText = normalizeAnchorMatchText(turnText)

  const candidates = [...groupsByKey.values()].sort((a, b) => b.maxCreatedAt - a.maxCreatedAt)
  for (const group of candidates) {
    const digestItems = group.items.filter(
      item => typeof item?.data?.turnSourceDigest === "string" && item.data.turnSourceDigest,
    )
    if (digestItems.length > 0) {
      if (turnDigest && digestItems.some(item => item.data.turnSourceDigest === turnDigest)) {
        return sortItems(group.items)
      }
      continue
    }
    if (!normTurnText) continue
    const anchorHit = group.items.some(item => {
      const normAnchor = normalizeAnchorMatchText(item?.anchor)
      return normAnchor.length >= 4 && normTurnText.includes(normAnchor)
    })
    if (anchorHit) return sortItems(group.items)
  }

  return []
}

function applyMediaItemToProjectedState(
  state,
  item,
  { turn = 1, isPhoneTurn = false, hadUnreadBeforeTurn = false, fallbackContext = extractLinweiPhoneContext(null) } = {},
) {
  const d = item?.data && typeof item.data === "object" ? item.data : {}
  const ctxTime = cleanText(d.gameTime, 32) || fallbackContext.gameTime
  const ctxDay = Math.max(1, Math.floor(Number(d.day) || fallbackContext.day))
  const ctxClock = cleanText(d.clock, 12) || fallbackContext.clock
  const createdAt = isoTimeFromEpoch(item?.createdAt)

  if (item?.kind === PHONE_MEDIA_WECHAT_KIND) {
    const text = cleanText(d.text, 800)
    const photo = cleanText(d.photo, 200)
    const emoji = cleanText(d.emoji, 16)
    if (!text && !photo) return
    const isPlayer = d.sender === "player" || d.sender === "chenyan"
    if (!isPlayer) {
      for (const msg of state.messages) {
        if (msg.sender === "chenyan" && msg.status === "unread") {
          msg.status = "read"
          msg.heldReason = ""
        }
      }
      state.unreadFromLinwei = Math.min(99, (state.unreadFromLinwei || 0) + 1)
      if (!isPhoneTurn && !hadUnreadBeforeTurn) {
        state.lastProactiveTurn = turn
      }
    } else {
      state.unreadFromLinwei = 0
    }
    const id = cleanText(d.id, 64) || cleanText(item.id, 64) || deterministicProjectedId("msg", turn, `${text}|${photo}`)
    if (!state.messages.some(m => m.id === id)) {
      state.messages.push({
        id,
        sender: isPlayer ? "chenyan" : "linwei",
        text,
        photo,
        emoji,
        gameTime: ctxTime,
        day: ctxDay,
        clock: ctxClock,
        status: isPlayer ? "unread" : "read",
        heldReason: isPlayer ? (fallbackContext.unavailableReason || "") : "",
        createdAt,
        _turn: turn,
      })
      if (state.messages.length > PHONE_MAX_MESSAGES) {
        state.messages = state.messages.slice(-PHONE_MAX_MESSAGES)
      }
    }
    if (photo) {
      appendAlbumPhoto(state, {
        caption: photo,
        time: ctxTime,
        location: isPlayer ? fallbackContext.heroLocation : fallbackContext.linweiLocation,
        source: isPlayer ? "player" : "linwei",
      })
    }
    return
  }

  if (item?.kind === PHONE_MEDIA_MOMENT_KIND) {
    const action = cleanText(d.action, 16) || "post"
    const isPlayer = d.sender === "player" || d.actor === "player" || d.sender === "chenyan"
    const actorAuthor = isPlayer ? "chenyan" : "linwei"
    const actorName = isPlayer ? "陈言" : "林微"

    if (action === "post") {
      const text = cleanText(d.text || d.momentText, 600)
      const photo = cleanText(d.photo, 200)
      if (!text && !photo) return
      const location = cleanText(d.location, 40)
      const id = cleanText(d.momentId, 64) || cleanText(item.id, 64) || deterministicProjectedId("mom", turn, `${text}|${photo}`)
      if (!state.moments.some(m => m.id === id)) {
        state.moments = [
          {
            id,
            author: actorAuthor,
            authorName: actorName,
            text,
            photo,
            location,
            gameTime: ctxTime,
            day: ctxDay,
            clock: ctxClock,
            likes: [],
            comments: [],
            seenByLinwei: !isPlayer,
            createdAt,
          },
          ...state.moments,
        ].slice(0, PHONE_MAX_MOMENTS)
      }
      if (photo) {
        appendAlbumPhoto(state, {
          caption: photo,
          time: ctxTime,
          location: location || (isPlayer ? fallbackContext.heroLocation : fallbackContext.linweiLocation),
          source: isPlayer ? "player" : "linwei",
        })
      }
      if (!isPlayer) {
        state.lastProactiveTurn = turn
        state.unreadFromLinwei = Math.min(99, (state.unreadFromLinwei || 0) + 1)
      }
      return
    }

    const target = findTargetMomentInState(state, {
      momentId: cleanText(d.momentId, 64),
      momentText: cleanText(d.momentText, 160),
      momentAuthorName: cleanText(d.momentAuthorName, 24),
    })
    if (!target) return

    if (action === "like") {
      if (!target.likes.includes(actorName)) target.likes = [...target.likes, actorName]
      if (!isPlayer) {
        target.seenByLinwei = true
        state.lastProactiveTurn = turn
        state.unreadFromLinwei = Math.min(99, (state.unreadFromLinwei || 0) + 1)
      }
      return
    }

    if (action === "comment") {
      const text = cleanText(d.text, 300)
      if (!text) return
      const cmtId = deterministicProjectedId("cmt", turn, `${target.id}|${actorAuthor}|${text}`)
      if (!target.comments.some(c => c.id === cmtId)) {
        target.comments = [
          ...target.comments,
          { id: cmtId, author: actorAuthor, authorName: actorName, text, gameTime: ctxTime },
        ].slice(-PHONE_MAX_COMMENTS_PER_MOMENT)
      }
      target.seenByLinwei = !isPlayer
      if (!isPlayer) {
        state.lastProactiveTurn = turn
        state.unreadFromLinwei = Math.min(99, (state.unreadFromLinwei || 0) + 1)
      }
    }
  }
}

function applyPendingQueueEntryToState(state, entry) {
  if (!entry || typeof entry !== "object") return
  if (entry.kind === "wechat" && entry.message) {
    const msg = entry.message
    const id = cleanText(msg.id, 64)
    if (id && state.messages.some(m => m.id === id)) return
    state.messages.push({
      ...msg,
      sender: "chenyan",
      status: "unread",
      heldReason: UNAVAILABLE_PRESENCES.has(entry.heldReason) ? entry.heldReason : msg.heldReason || "",
    })
    if (state.messages.length > PHONE_MAX_MESSAGES) {
      state.messages = state.messages.slice(-PHONE_MAX_MESSAGES)
    }
    if (msg.photo) {
      appendAlbumPhoto(state, {
        caption: msg.photo,
        time: msg.gameTime,
        location: entry.location || "",
        source: "player",
      })
    }
    state.unreadFromLinwei = 0
    return
  }
  if (entry.kind === "moment-post" && entry.moment) {
    const mom = entry.moment
    if (mom.id && state.moments.some(m => m.id === mom.id)) return
    state.moments = [{ ...mom, author: "chenyan", authorName: "陈言", seenByLinwei: false }, ...state.moments].slice(
      0,
      PHONE_MAX_MOMENTS,
    )
    if (mom.photo) {
      appendAlbumPhoto(state, {
        caption: mom.photo,
        time: mom.gameTime,
        location: mom.location || "",
        source: "player",
      })
    }
    return
  }
  if (entry.kind === "moment-comment" && entry.comment) {
    const target = findTargetMomentInState(state, {
      momentId: entry.momentId,
      momentAuthorName: entry.authorName,
    })
    if (!target) return
    if (entry.comment.id && target.comments.some(c => c.id === entry.comment.id)) return
    target.comments = [...target.comments, { ...entry.comment, author: "chenyan", authorName: "陈言" }].slice(
      -PHONE_MAX_COMMENTS_PER_MOMENT,
    )
    target.seenByLinwei = false
  }
}

/**
 * [纯正文投影引擎 · Single Source of Truth]
 * 严格按当前对话分支的 transcriptRows（用户 [手机微信]/[手机朋友圈] 消息）+ mediaItems（各楼层内嵌手机卡片）
 * 实时聚合出完整的微信记录、朋友圈动态、相册与已读/未读状态；绝不依赖任何平行快照树或前缀哈希镜像。
 */
export function projectPhoneStateFromBranch({
  openingPreset = OPENING_PRESET_DEFAULT,
  transcriptRows = [],
  mediaItems = [],
  maxTurn = 0,
  activeTurnBuffer = null,
  pendingQueue = [],
  uiState = null,
} = {}) {
  const rows = Array.isArray(transcriptRows) ? transcriptRows : []
  const turnMap = new Map()
  let highestTurn = Math.max(0, Math.floor(Number(maxTurn) || 0))
  let lastAssignedTurn = 0

  for (const row of rows) {
    if (!row || typeof row !== "object") continue
    let t = Math.floor(Number(row.turn) || 0)
    if (t < 1 && row.role === "user") {
      t = lastAssignedTurn + 1
    }
    if (t < 1) continue
    if (maxTurn > 0 && t > maxTurn) continue
    lastAssignedTurn = Math.max(lastAssignedTurn, t)
    highestTurn = Math.max(highestTurn, t)
    let bucket = turnMap.get(t)
    if (!bucket) {
      bucket = { userRow: null, assistantRow: null }
      turnMap.set(t, bucket)
    }
    if (row.role === "user") bucket.userRow = row
    else if (row.role === "assistant") bucket.assistantRow = row
  }

  let effectivePreset = openingPreset
  const firstAssistant = turnMap.get(1)?.assistantRow
  if (firstAssistant && effectivePreset === OPENING_PRESET_DEFAULT) {
    effectivePreset = detectLinweiOpeningPreset({
      text: firstAssistant.text,
      rawText: firstAssistant.sourceText || firstAssistant.text,
      statData: firstAssistant.variables?.stat_data || null,
    })
  }

  const state = createInitialPhoneState(effectivePreset)
  const fallbackOpeningStat =
    effectivePreset === OPENING_PRESET_AFTERNOON_PHONE
      ? AFTERNOON_PHONE_FALLBACK_STAT_DATA
      : effectivePreset === OPENING_PRESET_FRIDAY_SCHEDULE
        ? FRIDAY_SCHEDULE_FALLBACK_STAT_DATA
        : null

  let prevVars = firstAssistant?.variables || fallbackOpeningStat
  const activeTargetTurn = activeTurnBuffer?.targetTurn ? Math.floor(Number(activeTurnBuffer.targetTurn)) : 0

  for (let t = 1; t <= highestTurn; t += 1) {
    // 若当前正在生成或重生成 activeTargetTurn，该轮以 activeTurnBuffer 为准，绝不混入旧版 mediaItems
    if (activeTargetTurn > 0 && t === activeTargetTurn) {
      continue
    }
    const bucket = turnMap.get(t) || { userRow: null, assistantRow: null }
    const userCtx = extractLinweiPhoneContext(prevVars || bucket.assistantRow?.variables || fallbackOpeningStat)
    const assistantCtx = extractLinweiPhoneContext(bucket.assistantRow?.variables || prevVars || fallbackOpeningStat)
    if (bucket.assistantRow?.variables) {
      prevVars = bucket.assistantRow.variables
    }

    const userRawText = bucket.userRow ? String(bucket.userRow.sourceText || bucket.userRow.text || "").trim() : ""
    const parsedAction = userRawText ? parsePlayerPhoneInput(userRawText) : null
    const isPhoneTurn =
      Boolean(parsedAction) || userRawText.startsWith("[手机微信]") || userRawText.startsWith("[手机朋友圈]")

    if (parsedAction) {
      const actionWithId = { ...parsedAction }
      if (parsedAction.type === "wechat") {
        actionWithId.message = {
          id: deterministicProjectedId("u_msg", t, `${parsedAction.text}|${parsedAction.photo}`),
          sender: "chenyan",
          text: parsedAction.text,
          photo: parsedAction.photo,
          emoji: "",
          gameTime: userCtx.gameTime,
          day: userCtx.day,
          clock: userCtx.clock,
          status: "unread",
          heldReason: "",
          createdAt: isoTimeFromEpoch(bucket.userRow?.createdAt),
        }
      } else if (parsedAction.type === "moment-post") {
        actionWithId.moment = {
          id: deterministicProjectedId("u_mom", t, `${parsedAction.text}|${parsedAction.photo}`),
          author: "chenyan",
          authorName: "陈言",
          text: parsedAction.text,
          photo: parsedAction.photo,
          location: parsedAction.location || "",
          gameTime: userCtx.gameTime,
          day: userCtx.day,
          clock: userCtx.clock,
          likes: [],
          comments: [],
          seenByLinwei: false,
          createdAt: isoTimeFromEpoch(bucket.userRow?.createdAt),
        }
      } else if (parsedAction.type === "moment-comment") {
        actionWithId.comment = {
          id: deterministicProjectedId("u_cmt", t, `${parsedAction.authorName}|${parsedAction.text}`),
          author: "chenyan",
          authorName: "陈言",
          text: parsedAction.text,
          gameTime: userCtx.gameTime,
        }
      }
      const nextAfterUser = applyTurnUserAction(state, actionWithId, userCtx)
      state.messages = nextAfterUser.messages
      state.moments = nextAfterUser.moments
      state.album = nextAfterUser.album
      state.unreadFromLinwei = nextAfterUser.unreadFromLinwei
      if (parsedAction.type === "wechat" && state.messages.length > 0) {
        state.messages[state.messages.length - 1]._turn = t
      }
    }

    const hadUnreadBeforeTurn = state.messages.some(m => m.sender === "chenyan" && m.status === "unread")
    const matchedMedia = selectTurnMediaItems(mediaItems, t, bucket.assistantRow)
    for (const item of matchedMedia) {
      applyMediaItemToProjectedState(state, item, {
        turn: t,
        isPhoneTurn,
        hadUnreadBeforeTurn,
        fallbackContext: assistantCtx,
      })
    }

    // 后续对话推进自动投影为已读：当本轮林微清醒且已完成回复，此前更早楼层发出的非扣押未读消息自动标为已读
    if (bucket.assistantRow && !assistantCtx.unavailableReason) {
      for (const msg of state.messages) {
        if (msg.sender === "chenyan" && msg.status === "unread" && !msg.heldReason && Number(msg._turn) > 0 && Number(msg._turn) < t) {
          msg.status = "read"
        }
      }
    }
  }

  // 叠加轻量离线滞留队列（洗浴/入睡等尚未进入正文的草稿，按 baseTurn 随回退自动过滤）
  const effectiveMaxTurn = activeTargetTurn > 0 ? Math.max(highestTurn, activeTargetTurn) : highestTurn
  if (Array.isArray(pendingQueue)) {
    for (const entry of pendingQueue) {
      if (!entry || typeof entry !== "object") continue
      const entryTurn = Math.max(0, Math.floor(Number(entry.baseTurn) || 0))
      if (effectiveMaxTurn > 0 && entryTurn > effectiveMaxTurn) continue
      applyPendingQueueEntryToState(state, entry)
    }
  }

  // 叠加当前正在生成轮次的内存临时缓冲（turnSection / 玩家点击发送 / 工具流式调用，结算落盘 attach 后立即清空）
  if (activeTurnBuffer && activeTargetTurn > 0) {
    const activeCtx = extractLinweiPhoneContext(prevVars || fallbackOpeningStat)
    if (activeTurnBuffer.userAction) {
      const nextAfterActiveUser = applyTurnUserAction(state, activeTurnBuffer.userAction, activeCtx)
      state.messages = nextAfterActiveUser.messages
      state.moments = nextAfterActiveUser.moments
      state.album = nextAfterActiveUser.album
      state.unreadFromLinwei = nextAfterActiveUser.unreadFromLinwei
    }
    const hadUnreadBeforeActive = state.messages.some(m => m.sender === "chenyan" && m.status === "unread")
    const toolMedia = Array.isArray(activeTurnBuffer.toolMedia) ? activeTurnBuffer.toolMedia : []
    for (const item of toolMedia) {
      applyMediaItemToProjectedState(state, item, {
        turn: activeTargetTurn,
        isPhoneTurn: Boolean(activeTurnBuffer.userAction),
        hadUnreadBeforeTurn: hadUnreadBeforeActive,
        fallbackContext: activeCtx,
      })
    }
  }

  // 叠加极简 UI 偏好（0 Token 点赞、已读红点消除、随手拍相册）
  if (uiState && typeof uiState === "object") {
    if (Array.isArray(uiState.albumSnaps)) {
      for (const snap of uiState.albumSnaps) {
        if (!snap?.photo?.caption) continue
        const snapTurn = Math.max(0, Math.floor(Number(snap.baseTurn) || 0))
        if (effectiveMaxTurn > 0 && snapTurn > effectiveMaxTurn) continue
        appendAlbumPhoto(state, snap.photo)
      }
    }
    if (uiState.momentLikes && typeof uiState.momentLikes === "object") {
      for (const mom of state.moments) {
        if (!Object.prototype.hasOwnProperty.call(uiState.momentLikes, mom.id)) continue
        const desired = Boolean(uiState.momentLikes[mom.id])
        const hasLike = mom.likes.includes("陈言")
        if (desired && !hasLike) mom.likes = [...mom.likes, "陈言"]
        else if (!desired && hasLike) mom.likes = mom.likes.filter(n => n !== "陈言")
      }
    }
    if (typeof uiState.readUpToMessageId === "string" && uiState.readUpToMessageId && state.unreadFromLinwei > 0) {
      const lastLinweiMsg = [...state.messages].reverse().find(m => m.sender === "linwei")
      if (lastLinweiMsg && lastLinweiMsg.id === uiState.readUpToMessageId) {
        state.unreadFromLinwei = 0
      }
    }
  }

  return sanitizePhoneState(state)
}

export function registerLinweiPhoneModule(ctx) {
  const tavern = ctx?.tavern
  if (!tavern) return

  // 仅保存当前正在生成轮次的轻量内存缓冲（结算 attach 落盘后立即销毁）；
  // 历史所有楼层的微信与朋友圈 100% 从当前对话分支正文（readTranscript + tavern.list）实时投影。
  const activeTurns = new Map() // gameId -> { baseTurn, targetTurn, stagedAtTurn, stagedAtKey, fromTurnSection, userAction, toolMedia }
  const turnInputMeta = new Map() // gameId -> { turn, isPhoneTurn, input }
  const timeline = createTimelineStore(tavern)
  const {
    withGameLock,
    readGameData,
    flushGameData,
    evictGameData,
    readTurnHead,
    readTurnStatData,
    resolveOpeningPreset,
    readTurnSourceDigest,
  } = timeline

  async function readCurrentContext(gameId, turnHint = 0) {
    const statData = await readTurnStatData(gameId, turnHint)
    if (statData) return extractLinweiPhoneContext(statData)
    const preset = await resolveOpeningPreset(gameId)
    return extractLinweiPhoneContext(
      preset === OPENING_PRESET_AFTERNOON_PHONE
        ? AFTERNOON_PHONE_FALLBACK_STAT_DATA
        : preset === OPENING_PRESET_FRIDAY_SCHEDULE
          ? FRIDAY_SCHEDULE_FALLBACK_STAT_DATA
          : null,
    )
  }

  async function readAllTranscriptRows(gameId, maxTurn) {
    const limit = Math.max(1, Math.floor(Number(maxTurn) || 0))
    if (typeof tavern.readTranscript === "function") {
      const allRows = []
      for (let from = 1; from <= limit; from += 100) {
        const to = Math.min(limit, from + 99)
        try {
          const page = await tavern.readTranscript({ gameId, from, to })
          if (Array.isArray(page?.rows) && page.rows.length) {
            allRows.push(...page.rows)
          }
        } catch {
          break
        }
      }
      return allRows
    }
    // 兼容未提供 readTranscript 的最小宿主测试桩：逐轮调用 getTurn 还原正文
    if (typeof tavern.getTurn === "function") {
      const rows = []
      for (let t = 1; t <= limit; t += 1) {
        try {
          const snap = await tavern.getTurn({ gameId, turn: t })
          if (snap && typeof snap === "object") {
            rows.push({
              index: t - 1,
              turn: t,
              role: "assistant",
              greeting: snap.greeting === true || t === 1,
              text: String(snap.text ?? ""),
              sourceText: String(snap.rawText ?? snap.text ?? ""),
              variables: snap.variables || null,
            })
          }
        } catch {}
      }
      return rows
    }
    return []
  }

  async function readAllMediaItems(gameId) {
    if (typeof tavern.list !== "function") return []
    try {
      const items = await tavern.list({ gameId })
      return Array.isArray(items) ? items : []
    } catch {
      return []
    }
  }

  async function readPhoneLightweightStore(gameId) {
    const gameData = await readGameData(gameId)
    const pendingQueue = Array.isArray(gameData?.phonePendingQueue) ? gameData.phonePendingQueue : []
    const uiState = gameData?.phoneUi && typeof gameData.phoneUi === "object" ? gameData.phoneUi : {}
    return { gameData, pendingQueue, uiState }
  }

  function resolveActiveTurnBuffer(gameId, head, targetTurn, isReadingHead) {
    if (!isReadingHead) return null
    const active = activeTurns.get(gameId)
    if (!active) return null
    // 若当前轮已彻底结算且 textVersion 推进而缓冲未及时清理，忽略过期缓冲
    const isStale =
      !active.fromTurnSection &&
      !head.generating &&
      !head.settling &&
      head.settled &&
      head.turn >= active.targetTurn &&
      Boolean(head.textVersion) &&
      head.textVersion !== active.stagedAtKey
    if (isStale) {
      activeTurns.delete(gameId)
      return null
    }
    if (targetTurn > 0 && active.targetTurn > targetTurn + 1) return null
    return active
  }

  async function projectPhoneState(gameId, { turnOverride = null, excludeActiveBuffer = false, explicitActiveBuffer = null } = {}) {
    const head = await readTurnHead(gameId)
    const targetTurn = turnOverride !== null ? Math.max(0, Math.floor(Number(turnOverride) || 0)) : head.turn
    const isReadingHead = turnOverride === null || targetTurn >= head.turn
    const activeTurnBuffer = excludeActiveBuffer
      ? null
      : explicitActiveBuffer || resolveActiveTurnBuffer(gameId, head, targetTurn, isReadingHead)

    const transcriptMax = Math.max(targetTurn, activeTurnBuffer ? Math.max(0, activeTurnBuffer.targetTurn - 1) : 0)
    const [openingPreset, transcriptRows, mediaItems, { pendingQueue, uiState }] = await Promise.all([
      resolveOpeningPreset(gameId),
      transcriptMax >= 1 ? readAllTranscriptRows(gameId, transcriptMax) : Promise.resolve([]),
      transcriptMax >= 1 ? readAllMediaItems(gameId) : Promise.resolve([]),
      readPhoneLightweightStore(gameId),
    ])

    const state = projectPhoneStateFromBranch({
      openingPreset,
      transcriptRows,
      mediaItems,
      maxTurn: targetTurn,
      activeTurnBuffer,
      pendingQueue,
      uiState,
    })

    return { state, turn: targetTurn, head }
  }

  async function publishPhone(gameId, state, context, reason = "update", turn = null) {
    await timeline.publishState({
      gameId,
      channel: PHONE_STATE_CHANNEL,
      reason,
      turn,
      data: {
        unreadFromLinwei: state.unreadFromLinwei || 0,
        messageCount: state.messages.length,
        momentCount: state.moments.length,
        gameTime: context.gameTime,
        presence: context.presence,
      },
    })
  }

  async function readReplyPrefixSafe(gameId) {
    if (typeof tavern.getReplyPrefix !== "function") return ""
    try {
      const value = await tavern.getReplyPrefix({ gameId })
      return String(value ?? "")
    } catch {
      return ""
    }
  }

  async function clearStreamingMediaSafe(gameId, turn = undefined) {
    if (typeof tavern.clearStreamingMedia !== "function") return
    try {
      await tavern.clearStreamingMedia({
        gameId,
        ...(Number.isSafeInteger(turn) && turn >= 1 ? { turn } : {}),
      })
    } catch {}
  }

  async function publishStreamingMediaSafe(gameId, turn, item) {
    if (typeof tavern.publishStreamingMedia !== "function" || !item) return
    try {
      await tavern.publishStreamingMedia({
        gameId,
        ...(Number.isSafeInteger(turn) && turn >= 1 ? { turn } : {}),
        item,
      })
    } catch {}
  }

  async function finalizeInlineMedia(gameId, turn, textVersion, items = [], turnSourceDigest = null) {
    const list = Array.isArray(items) ? items.filter(Boolean) : []
    if (!list.length || !Number.isSafeInteger(turn) || turn < 1 || typeof textVersion !== "string" || !textVersion || typeof tavern.attach !== "function") {
      await clearStreamingMediaSafe(gameId, Number.isSafeInteger(turn) && turn >= 1 ? turn : undefined)
      return
    }
    let attachedAny = false
    try {
      for (const item of list) {
        const enriched =
          turnSourceDigest && item?.data && typeof item.data === "object"
            ? { ...item, data: { ...item.data, turnSourceDigest } }
            : item
        await tavern.attach({ gameId, turn, textVersion, item: enriched })
        attachedAny = true
      }
    } catch {
      if (!attachedAny) {
        await clearStreamingMediaSafe(gameId, turn)
      }
    }
  }

  const resolveToolGameId = (args, execCtx) =>
    String(
      execCtx?.agent?.session?.id ||
        execCtx?.session?.id ||
        execCtx?.gameId ||
        args?.gameId ||
        "",
    ).trim()

  function resolveActiveTurnForTool(gameId, head) {
    const meta = turnInputMeta.get(gameId)
    if (meta?.turn && meta.turn >= head.turn) return meta.turn
    const existing = activeTurns.get(gameId)
    if (existing?.targetTurn && existing.targetTurn >= head.turn) return existing.targetTurn
    return head.settled && head.generating ? head.turn + 1 : Math.max(1, head.turn)
  }

  function ensureActiveTurnBuffer(gameId, head, activeTurn) {
    let entry = activeTurns.get(gameId)
    if (!entry || entry.targetTurn !== activeTurn) {
      entry = {
        baseTurn: Math.max(0, activeTurn - 1),
        targetTurn: activeTurn,
        stagedAtTurn: head.turn,
        stagedAtKey: head.textVersion || null,
        fromTurnSection: false,
        userAction: null,
        toolMedia: [],
      }
      activeTurns.set(gameId, entry)
    }
    return entry
  }

  // 1. 注册前台结构化工具：phone_wechat & phone_moment
  if (typeof tavern.registerTool === "function") {
    tavern.registerTool({
      name: "phone_wechat",
      description:
        "通过手机微信发送或回复一条消息（默认以林微身份发给陈言；当玩家用自然语言描述陈言发微信/照片，或剧情自然需要同步陈言微信发言时，可传 sender: \"player\" 写入手机；支持单轮连发、纯文字模拟发照片，林微回复时自动把陈言此前未读微信标为已读）。",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          sender: {
            type: "string",
            enum: ["linwei", "player"],
            description:
              "发送方身份，默认 \"linwei\"（林微）。当玩家用自然语言描述陈言发微信/照片或剧情自然需要同步陈言发言时，可传 \"player\"（陈言）同步到手机；若本轮输入已带 [手机微信] 前缀则严禁再传 \"player\" 重复发送。",
          },
          text: {
            type: "string",
            description: "微信消息正文（贴合发送方日常口吻，可短可长，最多 800 字；若已填 photo 可留空）",
          },
          photo: {
            type: "string",
            description:
              "可选：纯文字模拟发照片的画面描述（≤200 字，如「客厅落地窗边刚勾完线的插画稿，旁边放着半杯红糖姜茶」；允许只发照片不配文字，或与 text 一起发送）",
          },
          emoji: { type: "string", description: "可选表情符号（如 😊、🐱、☕ 等）" },
        },
      },
      output: {
        schema: { type: "string" },
        render: (_args, text) => [{ type: "text", text: String(text || "") }],
      },
      modes: ["play", "story"],
      instruction: [
        "【随身手机工具 · phone_wechat】",
        "- 凡林微通过手机微信给陈言发消息或回复微信，必须实际调用 phone_wechat 工具（默认 sender=\"linwei\"，可单轮连发多条；适合分享画面时可附带可选 photo 参数模拟发照片）。",
        "- 当玩家在主输入框用自然语言描述陈言发微信/照片（例如「我给林微发微信问她晚上吃什么」），或剧情自然需要替陈言补全微信发言时，可传 `sender: \"player\"` 同步写入手机并在正文就地渲染内嵌卡片。",
        "- 防重复发送：若玩家本轮已经通过右侧手机 UI 直接发送（输入带有 `[手机微信]` / `[手机朋友圈]` 前缀），该消息已写入手机，**严禁**再传 `sender: \"player\"` 重复发送。",
        "- 工具发出的微信消息与拍立得照片会自动就地内嵌渲染在正文对应位置并同步到玩家手机；严禁在正文里手写复述微信原文，正文只写简短神态、动作或场景衔接。",
        "- 若林微此刻正在洗浴中或已入睡，切勿以 `sender: \"linwei\"` 调用手机工具；若玩家在主输入框描述陈言给林微发微信，仍可传 `sender: \"player\"` 写入未读消息，等林微忙完/醒后再回。",
      ].join("\n"),
      async execute(args = {}, execCtx = {}) {
        const gameId = resolveToolGameId(args, execCtx)
        if (!gameId) return JSON.stringify({ ok: false, error: "无法定位当前对局会话" })
        return withGameLock(gameId, async () => {
          const head = await readTurnHead(gameId)
          const activeTurn = resolveActiveTurnForTool(gameId, head)
          const context = await readCurrentContext(gameId, activeTurn)
          const buffer = ensureActiveTurnBuffer(gameId, head, activeTurn)
          const { state } = await projectPhoneState(gameId, {
            turnOverride: Math.max(0, activeTurn - 1),
            explicitActiveBuffer: buffer,
          })
          const meta = turnInputMeta.get(gameId)
          const isPlayerSender = normalizeToolSender(args?.sender) === "player"
          const hasUnread = state.messages.some(m => m.sender === "chenyan" && m.status === "unread")
          const markProactive = !isPlayerSender && !meta?.isPhoneTurn && !hasUnread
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
          const replyPrefix = await readReplyPrefixSafe(gameId)
          const anchorInfo = buildInlineAnchorFromPrefix(replyPrefix)
          const mediaItem = buildWechatMediaItem(res.message, anchorInfo)
          buffer.toolMedia.push({ ...mediaItem, turn: activeTurn, createdAt: Date.now() })
          await publishStreamingMediaSafe(gameId, activeTurn, mediaItem)
          await publishPhone(gameId, res.state, context, "phone_wechat", activeTurn)
          return JSON.stringify({
            ok: true,
            sender: res.sender || "linwei",
            gameTime: context.gameTime,
            messageId: res.message.id,
            markedReadCount: res.markedReadCount,
            ...(res.held ? { held: true, heldReason: res.heldReason } : {}),
          })
        })
      },
    })

    tavern.registerTool({
      name: "phone_moment",
      description:
        "操作手机朋友圈的统一工具：支持发朋友圈（post，可附带纯文字照片描述 photo）、给指定朋友圈点赞（like）、或评论指定朋友圈（comment）；默认以林微身份操作，当玩家用自然语言描述陈言发朋友圈/点赞/评论或剧情自然需要同步陈言互动时，可传 sender: \"player\" 同步。",
      parameters: {
        type: "object",
        additionalProperties: false,
        required: ["action"],
        properties: {
          sender: {
            type: "string",
            enum: ["linwei", "player"],
            description:
              "操作方身份，默认 \"linwei\"（林微）。当玩家用自然语言描述陈言发朋友圈/点赞/评论或剧情自然需要同步陈言互动时，可传 \"player\"（陈言）同步到手机；若本轮输入已带 [手机朋友圈] 前缀则严禁再传 \"player\" 重复发送。",
          },
          action: {
            type: "string",
            enum: ["post", "like", "comment"],
            description: "朋友圈操作类型：post（发动态）/ like（点赞）/ comment（评论）",
          },
          text: { type: "string", description: "post 或 comment 时的文案内容（post 若已填 photo 可留空）" },
          photo: {
            type: "string",
            description: "post 时的可选配图画面描述（≤200 字纯文字模拟照片，可与 text 同发或单独发图）",
          },
          location: { type: "string", description: "post 时的可选定位（如 街角咖啡馆、客厅画架）" },
          momentId: { type: "string", description: "like 或 comment 时的目标朋友圈 ID" },
        },
      },
      output: {
        schema: { type: "string" },
        render: (_args, text) => [{ type: "text", text: String(text || "") }],
      },
      modes: ["play", "story"],
      instruction: [
        "【随身手机工具 · phone_moment】",
        "- 当林微在剧情中发朋友圈、点赞或评论陈言的朋友圈时，必须实际调用 phone_moment（默认 sender=\"linwei\"，发动态时可按需附带 photo 模拟配图）；工具结果会自动内嵌渲染在正文对应位置，严禁在正文里手写复述朋友圈内容；无相关剧情时无需主动调用。",
        "- 当玩家在主输入框用自然语言描述陈言发朋友圈、点赞或评论，或剧情自然需要替陈言补全朋友圈互动时，可传 `sender: \"player\"` 同步到手机并渲染内嵌卡片。",
        "- 防重复发送：若玩家本轮输入带有 `[手机朋友圈]` / `[手机微信]` 前缀（已通过右侧手机 UI 直接发送），**严禁**再传 `sender: \"player\"` 重复发送。",
      ].join("\n"),
      async execute(args = {}, execCtx = {}) {
        const gameId = resolveToolGameId(args, execCtx)
        if (!gameId) return JSON.stringify({ ok: false, error: "无法定位当前对局会话" })
        return withGameLock(gameId, async () => {
          const head = await readTurnHead(gameId)
          const activeTurn = resolveActiveTurnForTool(gameId, head)
          const context = await readCurrentContext(gameId, activeTurn)
          const buffer = ensureActiveTurnBuffer(gameId, head, activeTurn)
          const { state } = await projectPhoneState(gameId, {
            turnOverride: Math.max(0, activeTurn - 1),
            explicitActiveBuffer: buffer,
          })
          const meta = turnInputMeta.get(gameId)
          const isPlayerSender = normalizeToolSender(args?.sender) === "player"
          const markProactive = !isPlayerSender && !meta?.isPhoneTurn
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
          const replyPrefix = await readReplyPrefixSafe(gameId)
          const anchorInfo = buildInlineAnchorFromPrefix(replyPrefix)
          const mediaItem = buildMomentMediaItem(res, context, anchorInfo)
          buffer.toolMedia.push({ ...mediaItem, turn: activeTurn, createdAt: Date.now() })
          await publishStreamingMediaSafe(gameId, activeTurn, mediaItem)
          await publishPhone(gameId, res.state, context, "phone_moment", activeTurn)
          return JSON.stringify({
            ok: true,
            sender: res.sender || "linwei",
            action: res.action,
            momentId: res.moment?.id || "",
            gameTime: context.gameTime,
          })
        })
      },
    })
  }

  // 2. 动态上下文提醒（手机互动模式二选一 + 未读提醒 + 3 轮冷却主动互动提示；其余 0 Token 静默）
  if (typeof tavern.turnSection === "function") {
    tavern.turnSection({
      name: "linwei-phone-inbox",
      position: "after",
      async text({ gameId, turn, storyTurn, input }) {
        if (!gameId) return ""
        return withGameLock(gameId, async () => {
          const head = await readTurnHead(gameId)
          const activeTurn = resolveActiveTurn({ storyTurn, turn, headTurn: head.turn })
          const trimmed = String(input || "").trim()
          const parsedAction = parsePlayerPhoneInput(trimmed)
          const isPhoneTurn =
            Boolean(parsedAction) || trimmed.startsWith("[手机微信]") || trimmed.startsWith("[手机朋友圈]")
          const context = await readCurrentContext(gameId, activeTurn)

          // 为本轮（新生成或重生成）重置干净的内存临时缓冲，严格从 1..activeTurn-1 正文投影起步
          await clearStreamingMediaSafe(gameId, activeTurn)
          const buffer = {
            baseTurn: Math.max(0, activeTurn - 1),
            targetTurn: activeTurn,
            stagedAtTurn: head.turn,
            stagedAtKey: head.textVersion || null,
            fromTurnSection: true,
            userAction: parsedAction || null,
            toolMedia: [],
          }
          activeTurns.set(gameId, buffer)

          const { state: turnStartState } = await projectPhoneState(gameId, {
            turnOverride: Math.max(0, activeTurn - 1),
            explicitActiveBuffer: buffer,
          })

          turnInputMeta.set(gameId, { turn: activeTurn, isPhoneTurn, input: trimmed })
          await publishPhone(gameId, turnStartState, context, "turn-start", activeTurn)
          return buildPhoneTurnReminder(turnStartState, context, input, activeTurn)
        })
      },
    })
  }

  // 2.5 主对话原生候选项的极简微信参考（无微信时 0 Token 返回空字符串）
  if (typeof tavern.candidateSection === "function") {
    try {
      tavern.candidateSection({
        name: "linwei-phone-recent",
        async text({ gameId, turn } = {}) {
          if (!gameId) return ""
          return withGameLock(gameId, async () => {
            const requestedTurn = Number(turn) > 0 ? Math.floor(Number(turn)) : null
            const { state, head } = await projectPhoneState(gameId, { turnOverride: requestedTurn })
            if (!state?.messages?.length) return ""
            const context = await readCurrentContext(gameId, requestedTurn || head.turn)
            return buildPhoneCandidateSection(state, context)
          })
        },
      })
    } catch {}
  }

  // 3. 时间线回退 / 重生成 / 切版本 / 结算同步
  const invalidateGame = async (gameId, payload = {}) => {
    if (!gameId) return
    return withGameLock(gameId, async () => {
      const head = await readTurnHead(gameId)
      if (payload?.kind === "regenerate") {
        const active = activeTurns.get(gameId)
        if (isPendingMatchingRegenerate(payload, head, active)) {
          // 宿主在重生成正文落盘后、onTurnSettled 之前触发 onTimelineChanged({ kind: "regenerate" })；
          // 此时本轮工具调用的流式卡片仍待 onTurnSettled 附着落盘，保留 activeTurns 缓冲。
          const { state } = await projectPhoneState(gameId, {
            turnOverride: Math.max(0, active.targetTurn - 1),
            explicitActiveBuffer: active,
          })
          const context = await readCurrentContext(gameId, active.targetTurn).catch(() =>
            extractLinweiPhoneContext(null),
          )
          await publishPhone(gameId, state, context, "timeline-changed", active.targetTurn)
          return
        }
      }

      activeTurns.delete(gameId)
      turnInputMeta.delete(gameId)
      await clearStreamingMediaSafe(gameId)

      // 清理超出当前楼层的离线滞留草稿与随手拍
      const gameData = await readGameData(gameId).catch(() => null)
      if (gameData) {
        let changed = false
        if (Array.isArray(gameData.phonePendingQueue)) {
          const kept = gameData.phonePendingQueue.filter(item => Number(item?.baseTurn || 0) <= head.turn)
          if (kept.length !== gameData.phonePendingQueue.length) {
            if (kept.length) gameData.phonePendingQueue = kept
            else delete gameData.phonePendingQueue
            changed = true
          }
        }
        if (Array.isArray(gameData.phoneUi?.albumSnaps)) {
          const kept = gameData.phoneUi.albumSnaps.filter(item => Number(item?.baseTurn || 0) <= head.turn)
          if (kept.length !== gameData.phoneUi.albumSnaps.length) {
            gameData.phoneUi = { ...gameData.phoneUi, albumSnaps: kept }
            changed = true
          }
        }
        if (changed) await flushGameData(gameId)
      }
      evictGameData(gameId)

      const { state } = await projectPhoneState(gameId, { excludeActiveBuffer: true }).catch(async () => ({
        state: createInitialPhoneState(await resolveOpeningPreset(gameId).catch(() => OPENING_PRESET_DEFAULT)),
      }))
      const context = await readCurrentContext(gameId, head.turn).catch(() => extractLinweiPhoneContext(null))
      await publishPhone(gameId, state, context, "timeline-changed", head.turn)
    })
  }

  const settleGameTurn = async ({ gameId, turn, textVersion, variables } = {}) => {
    if (!gameId) return
    return withGameLock(gameId, async () => {
      const head = await readTurnHead(gameId)
      const settledTurn = Number(turn) > 0 ? Math.floor(Number(turn)) : head.turn
      const resolvedTextVersion =
        normalizeTextVersion(textVersion) || (head.turn === settledTurn ? head.textVersion : null)
      const context = variables
        ? extractLinweiPhoneContext(variables)
        : await readCurrentContext(gameId, settledTurn)

      const active = activeTurns.get(gameId)
      let stagedMedia = []
      if (active && (!settledTurn || settledTurn >= active.targetTurn)) {
        const commitTurn = settledTurn > 0 ? settledTurn : active.targetTurn
        stagedMedia = Array.isArray(active.toolMedia) ? active.toolMedia : []
        const turnSourceDigest = commitTurn >= 1 ? await readTurnSourceDigest(gameId, commitTurn) : null
        await finalizeInlineMedia(gameId, commitTurn, resolvedTextVersion, stagedMedia, turnSourceDigest)
        activeTurns.delete(gameId)
      } else {
        await clearStreamingMediaSafe(gameId, settledTurn)
      }

      // 林微清醒且新一轮已落盘：清空已被正文消化的离线滞留 pendingQueue
      if (!context.unavailableReason && settledTurn >= 1) {
        const gameData = await readGameData(gameId).catch(() => null)
        if (Array.isArray(gameData?.phonePendingQueue) && gameData.phonePendingQueue.length) {
          const hadLinweiReply = stagedMedia.some(
            m => m?.data?.sender !== "player" && m?.data?.actor !== "player",
          )
          const kept = gameData.phonePendingQueue.filter(entry => {
            const baseTurn = Math.max(0, Math.floor(Number(entry?.baseTurn) || 0))
            if (entry?.heldReason && (settledTurn > baseTurn || hadLinweiReply)) return false
            return true
          })
          if (kept.length !== gameData.phonePendingQueue.length) {
            if (kept.length) gameData.phonePendingQueue = kept
            else delete gameData.phonePendingQueue
            await flushGameData(gameId)
          }
        }
      }

      const { state } = await projectPhoneState(gameId, {
        turnOverride: settledTurn > 0 ? settledTurn : null,
        excludeActiveBuffer: true,
      })
      await publishPhone(gameId, state, context, "turn-settled", settledTurn || null)
    })
  }

  if (typeof tavern.on === "function") {
    try {
      tavern.on("story-rewound", ({ gameId }) => {
        void invalidateGame(gameId)
      })
    } catch {}
    try {
      tavern.on("turn-discarded", ({ gameId }) => {
        void invalidateGame(gameId)
      })
    } catch {}
    try {
      tavern.on("turn-settled", payload => {
        void settleGameTurn(payload)
      })
    } catch {}
  }
  if (typeof tavern.onTimelineChanged === "function") {
    try {
      tavern.onTimelineChanged(payload => {
        void invalidateGame(payload?.gameId, payload)
      })
    } catch {}
  }
  if (typeof tavern.onGameRemoved === "function") {
    try {
      tavern.onGameRemoved(({ gameId }) => {
        activeTurns.delete(gameId)
        turnInputMeta.delete(gameId)
        evictGameData(gameId)
      })
    } catch {}
  }
  if (typeof tavern.onTurnSettled === "function") {
    try {
      tavern.onTurnSettled(payload => settleGameTurn(payload))
    } catch {}
  }

  // 4. 注册面板 RPC 处理函数（callHost）
  if (typeof tavern.handle === "function") {
    const reg = (sub, fn) => {
      try {
        tavern.handle(`${PHONE_PLUGIN_NAME}/${sub}`, fn)
      } catch {}
    }

    reg("phone:state", async ({ gameId, turn } = {}) => {
      if (!gameId) throw new Error("缺少 gameId")
      return withGameLock(gameId, async () => {
        const requestedTurn = Number(turn) > 0 ? Math.floor(Number(turn)) : null
        const { state, head, turn: resolvedTurn } = await projectPhoneState(gameId, {
          turnOverride: requestedTurn,
        })
        const statData = await readTurnStatData(gameId, resolvedTurn || head.turn)
        const context = statData
          ? extractLinweiPhoneContext(statData)
          : await readCurrentContext(gameId, resolvedTurn || head.turn)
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

    reg("phone:album-snap", async ({ gameId, caption, location } = {}) => {
      if (!gameId) throw new Error("缺少 gameId")
      return withGameLock(gameId, async () => {
        const { state, head } = await projectPhoneState(gameId)
        const context = await readCurrentContext(gameId, head.turn)
        const res = applyPlayerAlbumSnap(state, { caption, location }, context)
        if (!res.ok) throw new Error(res.error || "拍摄保存失败")
        if (!res.duplicated && res.photo) {
          const gameData = await readGameData(gameId)
          const prevSnaps = Array.isArray(gameData.phoneUi?.albumSnaps) ? gameData.phoneUi.albumSnaps : []
          gameData.phoneUi = {
            ...(gameData.phoneUi || {}),
            albumSnaps: [...prevSnaps, { baseTurn: head.turn, photo: res.photo }].slice(-PHONE_ALBUM_SNAPS_MAX),
          }
          await flushGameData(gameId)
        }
        await publishPhone(gameId, res.state, context, "album-snap", head.turn)
        return {
          ok: true,
          phone: res.state,
          context,
          photo: res.photo,
          duplicated: res.duplicated,
        }
      })
    })

    reg("phone:wechat-read", async ({ gameId } = {}) => {
      if (!gameId) throw new Error("缺少 gameId")
      return withGameLock(gameId, async () => {
        const { state, head } = await projectPhoneState(gameId)
        const context = await readCurrentContext(gameId, head.turn)
        if (!state.unreadFromLinwei) return { ok: true, phone: state, context }
        const lastLinweiMsg = [...state.messages].reverse().find(m => m.sender === "linwei")
        if (lastLinweiMsg?.id) {
          const gameData = await readGameData(gameId)
          gameData.phoneUi = {
            ...(gameData.phoneUi || {}),
            readUpToMessageId: lastLinweiMsg.id,
          }
          await flushGameData(gameId)
        }
        const next = { ...state, unreadFromLinwei: 0 }
        await publishPhone(gameId, next, context, "wechat-read", head.turn)
        return { ok: true, phone: next, context }
      })
    })

    reg("phone:candidates", async ({ gameId, count = 3 } = {}) => {
      if (!gameId) return { ok: false, error: "缺少 gameId" }
      if (typeof tavern.generateCandidates !== "function") {
        return { ok: false, error: "当前宿主版本暂不支持原生候选项生成接口" }
      }
      const targetCount = Math.min(6, Math.max(1, Math.floor(Number(count) || 3)))
      try {
        const { state, context } = await withGameLock(gameId, async () => {
          const loaded = await projectPhoneState(gameId)
          const ctxInfo = await readCurrentContext(gameId, loaded.head.turn)
          return { state: loaded.state, context: ctxInfo }
        })
        const guidance = buildWechatCandidateGuidance(state, context, targetCount)
        const raw = await tavern.generateCandidates({
          gameId,
          guidance,
          count: targetCount,
          transient: true,
        })
        const candidates = sanitizeWechatCandidates(raw?.candidates || raw?.choices, targetCount)
        if (!candidates.length) {
          return { ok: false, error: "未能生成有效的微信候选项，请稍后重试" }
        }
        return { ok: true, candidates }
      } catch (err) {
        return {
          ok: false,
          error: String(err?.message || err || "生成微信候选项失败"),
        }
      }
    })

    reg("phone:wechat-send", async ({ gameId, text, photo } = {}) => {
      if (!gameId) throw new Error("缺少 gameId")
      return withGameLock(gameId, async () => {
        const { state, head } = await projectPhoneState(gameId)
        const context = await readCurrentContext(gameId, head.turn)
        const res = applyPlayerWechatMessage(state, { text, photo }, context)
        if (!res.ok) throw new Error(res.error || "发送失败")
        if (res.triggerMainChat === true) {
          const targetTurn = Math.max(1, head.turn + 1)
          activeTurns.set(gameId, {
            baseTurn: head.turn,
            targetTurn,
            stagedAtTurn: head.turn,
            stagedAtKey: head.textVersion || null,
            fromTurnSection: false,
            userAction: {
              type: "wechat",
              text: res.message.text,
              photo: res.message.photo,
              mainChatText: res.mainChatText,
              message: res.message,
            },
            toolMedia: [],
          })
        } else {
          // 离线/洗浴/入睡滞留草稿：暂存到轻量 pendingQueue，待林微醒来进正文后自动消化清空
          const gameData = await readGameData(gameId)
          const queue = Array.isArray(gameData.phonePendingQueue) ? gameData.phonePendingQueue : []
          gameData.phonePendingQueue = [
            ...queue,
            {
              id: res.message.id,
              kind: "wechat",
              baseTurn: head.turn,
              heldReason: res.heldReason || "",
              location: context.heroLocation,
              message: res.message,
              createdAt: res.message.createdAt,
            },
          ].slice(-PHONE_PENDING_QUEUE_MAX)
          await flushGameData(gameId)
        }
        await publishPhone(gameId, res.state, context, "player-wechat", head.turn)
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

    reg("phone:moment-like", async ({ gameId, momentId } = {}) => {
      if (!gameId) throw new Error("缺少 gameId")
      return withGameLock(gameId, async () => {
        const { state, head } = await projectPhoneState(gameId)
        const context = await readCurrentContext(gameId, head.turn)
        const res = applyPlayerMomentAction(state, { action: "toggle_like", momentId }, context)
        if (!res.ok) throw new Error(res.error || "点赞失败")
        const gameData = await readGameData(gameId)
        gameData.phoneUi = {
          ...(gameData.phoneUi || {}),
          momentLikes: { ...(gameData.phoneUi?.momentLikes || {}), [res.moment.id]: res.liked },
        }
        await flushGameData(gameId)
        await publishPhone(gameId, res.state, context, "moment-like", head.turn)
        return { ok: true, liked: res.liked, phone: res.state, context }
      })
    })

    reg("phone:moment-post", async ({ gameId, text, photo, location, syncToChat = true } = {}) => {
      if (!gameId) throw new Error("缺少 gameId")
      return withGameLock(gameId, async () => {
        const { state, head } = await projectPhoneState(gameId)
        const context = await readCurrentContext(gameId, head.turn)
        const res = applyPlayerMomentAction(state, { action: "post", text, photo, location, syncToChat }, context)
        if (!res.ok) throw new Error(res.error || "发布失败")
        if (res.triggerMainChat === true) {
          const targetTurn = Math.max(1, head.turn + 1)
          activeTurns.set(gameId, {
            baseTurn: head.turn,
            targetTurn,
            stagedAtTurn: head.turn,
            stagedAtKey: head.textVersion || null,
            fromTurnSection: false,
            userAction: {
              type: "moment-post",
              text: res.moment.text,
              photo: res.moment.photo,
              location: res.moment.location,
              mainChatText: res.mainChatText,
              moment: res.moment,
            },
            toolMedia: [],
          })
        } else {
          const gameData = await readGameData(gameId)
          const queue = Array.isArray(gameData.phonePendingQueue) ? gameData.phonePendingQueue : []
          gameData.phonePendingQueue = [
            ...queue,
            {
              id: res.moment.id,
              kind: "moment-post",
              baseTurn: head.turn,
              heldReason: res.held ? context.unavailableReason || "" : "",
              moment: res.moment,
              createdAt: res.moment.createdAt,
            },
          ].slice(-PHONE_PENDING_QUEUE_MAX)
          await flushGameData(gameId)
        }
        await publishPhone(gameId, res.state, context, "moment-post", head.turn)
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

    reg("phone:moment-comment", async ({ gameId, momentId, text, syncToChat = true } = {}) => {
      if (!gameId) throw new Error("缺少 gameId")
      return withGameLock(gameId, async () => {
        const { state, head } = await projectPhoneState(gameId)
        const context = await readCurrentContext(gameId, head.turn)
        const res = applyPlayerMomentAction(
          state,
          { action: "comment", momentId, text, syncToChat },
          context,
        )
        if (!res.ok) throw new Error(res.error || "评论失败")
        if (res.triggerMainChat === true) {
          const targetTurn = Math.max(1, head.turn + 1)
          activeTurns.set(gameId, {
            baseTurn: head.turn,
            targetTurn,
            stagedAtTurn: head.turn,
            stagedAtKey: head.textVersion || null,
            fromTurnSection: false,
            userAction: {
              type: "moment-comment",
              momentId: res.moment.id,
              authorName: res.moment.authorName,
              text: res.comment.text,
              mainChatText: res.mainChatText,
              comment: res.comment,
            },
            toolMedia: [],
          })
        } else {
          const gameData = await readGameData(gameId)
          const queue = Array.isArray(gameData.phonePendingQueue) ? gameData.phonePendingQueue : []
          gameData.phonePendingQueue = [
            ...queue,
            {
              id: res.comment.id,
              kind: "moment-comment",
              baseTurn: head.turn,
              heldReason: res.held ? context.unavailableReason || "" : "",
              momentId: res.moment.id,
              authorName: res.moment.authorName,
              comment: res.comment,
              createdAt: new Date().toISOString(),
            },
          ].slice(-PHONE_PENDING_QUEUE_MAX)
          await flushGameData(gameId)
        }
        await publishPhone(gameId, res.state, context, "moment-comment", head.turn)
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
