// 《同居女友（林微）》随身手机模块（不单开手机 Agent，直接复用主前台对话）
// 提供 2 个结构化前台工具（phone_wechat / phone_moment）、时间线安全快照（saveTurnData + saveGameData 镜像）、
// 洗浴/入睡 0 Token 状态感知扣押、以及醒来后按需唤醒的轻量 turnSection 提醒。

import {
  resolvePresenceStatus,
  OPENING_PRESET_DEFAULT,
  OPENING_PRESET_AFTERNOON_PHONE,
  detectLinweiOpeningPreset,
} from './controller.mjs'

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
const WALK_JUMPS = 8
const WALK_STEP = 16

export const UNAVAILABLE_PRESENCES = Object.freeze(new Set(['洗浴中', '已入睡']))

const AFTERNOON_PHONE_FALLBACK_STAT_DATA = Object.freeze({
  时空: {
    累计天数: 4,
    星期: '周四',
    当前时间: '14:30',
    主角位置: '公司',
    林微位置: '街角咖啡馆',
    是否同处一室: false,
  },
  日程: {
    林微在场状态: '各自独处',
  },
  系统门控: {
    应当注入时空: true,
    应当注入日程: true,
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
  '- 防重复与防抢控制权：玩家本轮已通过右侧手机 UI 直接发送（输入带 `[手机微信]` 前缀），该消息已写入手机，**严禁**再传 `sender: "player"` 重复发送，也严禁擅自替陈言编造玩家未表达过的微信内容。',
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
  '- 防重复与防抢控制权：玩家本轮已通过右侧手机 UI 直接发送（输入带 `[手机朋友圈]` 前缀），该动态/评论已写入手机，**严禁**再传 `sender: "player"` 重复发送，也严禁擅自替陈言编造玩家未表达过的朋友圈互动。',
].join('\n')

const PHONE_NATURAL_PLAYER_REGEX =
  /(?:(?:发|回|给林微发|给她发).{0,8}(?:微信|消息|照片)|(?:微信|手机).{0,6}(?:问|说|发|回)|发.{0,6}朋友圈|朋友圈.{0,6}(?:点赞|评论|发))/i

function buildNaturalPlayerSyncGuide(ctxInfo) {
  const unavailableTip = ctxInfo.unavailableReason
    ? `林微此刻${ctxInfo.unavailableReason}不便看手机，陈言发出的消息会保持未读，切勿以 \`sender: "linwei"\` 回复。`
    : '若林微随后要通过手机回复或互动，可再以默认 `sender: "linwei"` 调用 `phone_wechat` / `phone_moment`（会自动将陈言刚才的未读消息标为已读）。'
  return [
    '【随身手机 · 玩家自然语言同步指引】',
    '- 玩家本轮在主输入框用自然语言描述了陈言发微信/照片或发朋友圈/点赞/评论：请先调用 `phone_wechat` 或 `phone_moment` 并传 `sender: "player"`，忠实按玩家表达的内容帮陈言同步写入手机并就地渲染内嵌卡片（严禁擅自替陈言编造玩家从未表达过的内容，不抢玩家控制权）。',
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
          '[随身手机 · 自主互动] 此刻林微清醒且适合随手用手机（当前为各自独处或新时段节点）。若符合她此刻的心情、作息与关系阶段，可以顺手主动以林微身份（默认 `sender: "linwei"`）调用 phone_wechat 给陈言发条微信，或调用 phone_moment 发条日常朋友圈（适合分享画面时可附带可选 photo 参数模拟发照片；工具发出的内容会自动内嵌渲染在正文对应位置，无需在正文手写复述；严禁擅自传 `sender: "player"` 替陈言编造玩家未表达的消息或动态）；若当下没什么想发，完全不必勉强，照常写正文即可。',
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

export function registerLinweiPhoneModule(ctx) {
  const tavern = ctx?.tavern
  if (!tavern) return

  // 每局内存缓存与待落盘缓冲（以宿主 (turn, textVersion) 为唯一时间线真相）：
  // - cache: 严格绑定 (turn, textVersion)，版本切换或重生成时自动失效；
  // - pendingByGame: 独立于 cache，记录当前正在生成轮次的未锚定状态；
  // - saveGameData: 记录 mirror(含 turn+textVersion)、pending 与 turnUserActions(按 turn 记录玩家手机输入以便重生成还原)。
  const cache = new Map() // gameId -> { turn, textVersion, state }
  const pendingByGame = new Map() // gameId -> { baseTurn, targetTurn, stagedAtTurn, stagedAtKey, fromTurnSection, state, at }
  const gauges = new Map() // gameId -> { phoneTurn, mirror, pending, turnUserActions }
  const turnInputMeta = new Map() // gameId -> { turn, isPhoneTurn, input }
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
    const head = turnHint > 0 ? null : await readTurnHead(gameId)
    const turn = turnHint > 0 ? turnHint : head.turn
    if (turn > 0 && typeof tavern.getTurn === 'function') {
      const candidates = [turn]
      if (turn > 1) candidates.push(turn - 1)
      if (turn > 2) candidates.push(turn - 2)
      for (const t of candidates) {
        try {
          const snap = await tavern.getTurn({ gameId, turn: t })
          if (snap?.variables?.stat_data && typeof snap.variables.stat_data === 'object') {
            return snap.variables.stat_data
          }
        } catch {}
      }
    }
    return null
  }

  async function readOpeningTurnSafe(gameId) {
    if (!gameId || typeof tavern.getTurn !== 'function') return null
    try {
      const first = await tavern.getTurn({ gameId, turn: 1 })
      if (first && typeof first === 'object') return first
    } catch {}
    return null
  }

  async function resolveOpeningPreset(gameId) {
    const openingTurn = await readOpeningTurnSafe(gameId)
    if (!openingTurn) return OPENING_PRESET_DEFAULT
    return detectLinweiOpeningPreset({
      openingId: openingTurn.openingId,
      greetingIndex: openingTurn.greetingIndex,
      swipeId: openingTurn.swipeId,
      text: openingTurn.text,
      rawText: openingTurn.rawText,
      statData: openingTurn.variables?.stat_data || null,
    })
  }

  async function readCurrentContext(gameId, turnHint = 0) {
    const statData = await readTurnStatData(gameId, turnHint)
    if (statData) return extractLinweiPhoneContext(statData)
    const preset = await resolveOpeningPreset(gameId)
    return extractLinweiPhoneContext(
      preset === OPENING_PRESET_AFTERNOON_PHONE ? AFTERNOON_PHONE_FALLBACK_STAT_DATA : null,
    )
  }

  async function commitTurnSnapshot(gameId, clean, { turn, textVersion } = {}) {
    const at = new Date().toISOString()
    let savedTurn = false
    let anchoredTextVersion = typeof textVersion === 'string' && textVersion ? textVersion : null
    const hasSaveTurnData = typeof tavern.saveTurnData === 'function'
    if (turn >= 1 && hasSaveTurnData) {
      try {
        const saved = await tavern.saveTurnData({
          gameId,
          turn,
          ...(anchoredTextVersion ? { textVersion: anchoredTextVersion } : {}),
          data: { phone: clean, at },
        })
        savedTurn = true
        if (typeof saved?.textVersion === 'string' && saved.textVersion) {
          anchoredTextVersion = saved.textVersion
        }
      } catch (err) {
        if (err?.code === 'TAVERN_PLUGIN_STALE_VERSION') {
          try {
            const saved = await tavern.saveTurnData({
              gameId,
              turn,
              data: { phone: clean, at },
            })
            savedTurn = true
            if (typeof saved?.textVersion === 'string' && saved.textVersion) {
              anchoredTextVersion = saved.textVersion
            }
          } catch {}
        }
      }
    }
    const gauge = await readGauge(gameId)
    const anchoredTurn = Math.max(0, Math.floor(Number(turn) || 0))
    if (anchoredTurn >= 1) gauge.phoneTurn = anchoredTurn
    gauge.mirror = { turn: anchoredTurn, textVersion: anchoredTextVersion, phone: clean, at }
    if (savedTurn || !hasSaveTurnData || turn < 1) {
      delete gauge.pending
      pendingByGame.delete(gameId)
    }
    await flushGauge(gameId)
    cache.set(gameId, { turn: anchoredTurn, textVersion: anchoredTextVersion, state: clean })
    return { savedTurn, turn: anchoredTurn, textVersion: anchoredTextVersion }
  }

  async function resolvePendingFor(gameId) {
    const mem = pendingByGame.get(gameId)
    if (mem) return mem
    const gauge = await readGauge(gameId)
    if (gauge?.pending?.phone) {
      const restored = {
        baseTurn: Math.max(0, Math.floor(Number(gauge.pending.baseTurn) || 0)),
        targetTurn: Math.max(1, Math.floor(Number(gauge.pending.targetTurn) || 1)),
        stagedAtTurn: Math.max(0, Math.floor(Number(gauge.pending.stagedAtTurn) || 0)),
        stagedAtKey: typeof gauge.pending.stagedAtKey === 'string' ? gauge.pending.stagedAtKey : null,
        fromTurnSection: gauge.pending.fromTurnSection === true,
        inlineMedia: Array.isArray(gauge.pending.inlineMedia) ? gauge.pending.inlineMedia : [],
        state: sanitizePhoneState(gauge.pending.phone),
        at: String(gauge.pending.at || new Date().toISOString()),
      }
      pendingByGame.set(gameId, restored)
      return restored
    }
    return null
  }

  async function readTurnRecordAtMost(gameId, maxTurn, gaugeHint = null) {
    if (maxTurn < 1 || typeof tavern.readTurnData !== 'function') return null
    try {
      const direct = await tavern.readTurnData({ gameId, turn: maxTurn })
      if (direct?.data?.phone) return direct
    } catch {}
    const gauge = gaugeHint || (await readGauge(gameId))
    const start = Math.min(maxTurn, gauge.phoneTurn ?? maxTurn)
    for (let jump = 0, at = start; jump < WALK_JUMPS && at >= 1; jump += 1, at -= WALK_STEP) {
      let record = null
      try {
        record = await tavern.readTurnData({ gameId, turn: at })
      } catch {
        break
      }
      if (record?.data?.phone) return record
      if (at === 1) break
    }
    return null
  }

  async function readExactTurnRecord(gameId, turn, textVersion = null) {
    if (turn < 1 || typeof tavern.readTurnData !== 'function') return null
    try {
      const direct = await tavern.readTurnData({ gameId, turn })
      if (
        direct?.data?.phone &&
        direct.turn === turn &&
        (!textVersion || direct.textVersion === textVersion)
      ) {
        return direct
      }
    } catch {}
    return null
  }

  async function loadSettledSnapshotAtMost(gameId, maxTurn, headHint = null) {
    if (maxTurn < 1) return createInitialPhoneState(await resolveOpeningPreset(gameId))
    const gauge = await readGauge(gameId)
    const turnRecord = await readTurnRecordAtMost(gameId, maxTurn, gauge)
    if (turnRecord?.data?.phone) {
      return sanitizePhoneState(turnRecord.data.phone)
    }
    const head = headHint || (await readTurnHead(gameId))
    const mirrorTurn = Number(gauge.mirror?.turn) || 0
    const mirrorVersion =
      typeof gauge.mirror?.textVersion === 'string' && gauge.mirror.textVersion
        ? gauge.mirror.textVersion
        : null
    if (
      gauge.mirror?.phone &&
      mirrorTurn === maxTurn &&
      mirrorTurn === head.turn &&
      Boolean(head.textVersion) &&
      mirrorVersion === head.textVersion
    ) {
      return sanitizePhoneState(gauge.mirror.phone)
    }
    return createInitialPhoneState(await resolveOpeningPreset(gameId))
  }

  async function loadActiveTurnWorkingState(gameId, head, activeTurn, context) {
    const existing = await resolvePendingFor(gameId)
    const isStaleSameTurnPending =
      existing &&
      existing.targetTurn === activeTurn &&
      existing.stagedAtTurn === activeTurn &&
      head.turn === activeTurn &&
      Boolean(head.textVersion) &&
      Boolean(existing.stagedAtKey) &&
      existing.stagedAtKey !== head.textVersion &&
      existing.fromTurnSection !== true
    if (existing && existing.targetTurn === activeTurn && !isStaleSameTurnPending) {
      return existing.state
    }
    // 【生成 Turn T 时的唯一基线铁律】：
    // 严格从 Turn <= activeTurn - 1 的已落盘快照起步，再加上为 activeTurn 记录的玩家手机输入，
    // 绝对禁止读取 activeTurn 旧版本的 TurnData 或 mirror。
    const baseState = await loadSettledSnapshotAtMost(gameId, activeTurn - 1, head)
    const gauge = await readGauge(gameId)
    const userAction = gauge.turnUserActions?.[String(activeTurn)] || null
    if (userAction) {
      return applyTurnUserAction(baseState, userAction, context)
    }
    return baseState
  }

  async function loadPhoneState(gameId, turnOverride = null, { allowAutoCommit = true } = {}) {
    const head = await readTurnHead(gameId)
    const targetTurn = turnOverride !== null ? Math.max(0, Math.floor(Number(turnOverride) || 0)) : head.turn
    const isReadingHead = turnOverride === null || targetTurn === head.turn

    // 优先检查是否有未锚定到 saveTurnData 的前台写入（内存或 saveGameData.pending）：
    // 绝不让生成中占位消息或结算窗口期读回旧轮快照把工具写入覆盖掉。
    const pending = await resolvePendingFor(gameId)
    if (pending && (turnOverride === null || targetTurn >= pending.targetTurn)) {
      const canSelfHeal =
        allowAutoCommit &&
        !pending.fromTurnSection &&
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
        const stagedMedia = Array.isArray(pending.inlineMedia) ? pending.inlineMedia : []
        await commitTurnSnapshot(gameId, pending.state, { turn: commitTurn, textVersion: commitTextVersion })
        await finalizeInlineMedia(gameId, commitTurn, commitTextVersion, stagedMedia)
        return { state: pending.state, turn: commitTurn, head }
      }
      return { state: pending.state, turn: Math.max(targetTurn, pending.baseTurn), head }
    }

    if (isReadingHead) {
      const cached = cache.get(gameId)
      if (cached && cached.turn === targetTurn && cached.textVersion === head.textVersion) {
        return { state: cached.state, turn: targetTurn, head }
      }
    }

    const gauge = await readGauge(gameId)
    const turnRecord = await readTurnRecordAtMost(gameId, targetTurn, gauge)

    // 【mirror 严格绑定 (turn, textVersion)】：
    // 仅当 mirror.turn === head.turn && mirror.textVersion === head.textVersion 时才可信任 mirror；
    // 若版本不匹配或轮次超前，立即丢弃旧版本 mirror，严格按 readTurnData 回溯读取当前版本。
    const mirrorTurn = Number(gauge.mirror?.turn) || 0
    const mirrorVersion =
      typeof gauge.mirror?.textVersion === 'string' && gauge.mirror.textVersion
        ? gauge.mirror.textVersion
        : null
    const mirrorStale =
      Boolean(gauge.mirror) &&
      (mirrorTurn > head.turn ||
        (mirrorTurn === head.turn && Boolean(head.textVersion) && mirrorVersion !== head.textVersion))
    if (mirrorStale) {
      delete gauge.mirror
      await flushGauge(gameId)
    }

    const mirrorMatchesHead =
      !mirrorStale &&
      Boolean(gauge.mirror?.phone) &&
      isReadingHead &&
      mirrorTurn === head.turn &&
      (head.turn === 0 || (Boolean(head.textVersion) && mirrorVersion === head.textVersion))

    let state
    if (turnRecord?.data?.phone) {
      if (mirrorMatchesHead && turnRecord.turn < head.turn) {
        state = sanitizePhoneState(gauge.mirror.phone)
      } else {
        state = sanitizePhoneState(turnRecord.data.phone)
      }
    } else if (mirrorMatchesHead) {
      state = sanitizePhoneState(gauge.mirror.phone)
    } else {
      state = createInitialPhoneState(await resolveOpeningPreset(gameId))
    }

    if (isReadingHead) {
      cache.set(gameId, { turn: targetTurn, textVersion: head.textVersion, state })
    }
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

  async function readReplyPrefixSafe(gameId, activeTurn) {
    if (typeof tavern.getReplyPrefix !== 'function') return ''
    try {
      const value = await tavern.getReplyPrefix({ gameId, turn: activeTurn })
      return String(value ?? '')
    } catch {
      try {
        const value = await tavern.getReplyPrefix({ gameId })
        return String(value ?? '')
      } catch {
        return ''
      }
    }
  }

  async function clearStreamingMediaSafe(gameId, turn = undefined) {
    if (typeof tavern.clearStreamingMedia !== 'function') return
    try {
      await tavern.clearStreamingMedia({
        gameId,
        ...(Number.isSafeInteger(turn) && turn >= 1 ? { turn } : {}),
      })
    } catch {}
  }

  async function publishStreamingMediaSafe(gameId, turn, item) {
    if (typeof tavern.publishStreamingMedia !== 'function' || !item) return
    try {
      await tavern.publishStreamingMedia({
        gameId,
        ...(Number.isSafeInteger(turn) && turn >= 1 ? { turn } : {}),
        item,
      })
    } catch {}
  }

  async function finalizeInlineMedia(gameId, turn, textVersion, items = []) {
    const list = Array.isArray(items) ? items.filter(Boolean) : []
    if (!list.length || !Number.isSafeInteger(turn) || turn < 1 || typeof textVersion !== 'string' || !textVersion || typeof tavern.attach !== 'function') {
      await clearStreamingMediaSafe(gameId, Number.isSafeInteger(turn) && turn >= 1 ? turn : undefined)
      return
    }
    let attachedAny = false
    try {
      for (const item of list) {
        await tavern.attach({ gameId, turn, textVersion, item })
        attachedAny = true
      }
    } catch {
      if (!attachedAny) {
        await clearStreamingMediaSafe(gameId, turn)
      }
    }
  }

  async function persistPhoneState(
    gameId,
    nextState,
    context,
    {
      head,
      fromTool = false,
      stageForNextTurn = false,
      targetTurn: explicitTargetTurn = null,
      userAction = null,
      inlineMediaItem = null,
      reason = 'update',
    } = {},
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
      if (Number.isSafeInteger(explicitTargetTurn) && explicitTargetTurn >= 1) {
        targetTurn = explicitTargetTurn
      } else if (stageForNextTurn) {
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
      const baseTurn = Math.max(0, targetTurn - 1)
      const stagedAtTurn = liveHead.turn
      const stagedAtKey = liveHead.textVersion || existing?.stagedAtKey || null
      const prevInlineMedia =
        existing && existing.targetTurn === targetTurn && !stageForNextTurn && Array.isArray(existing.inlineMedia)
          ? existing.inlineMedia
          : []
      const inlineMedia = inlineMediaItem ? [...prevInlineMedia, inlineMediaItem] : prevInlineMedia
      const pendingEntry = {
        baseTurn,
        targetTurn,
        stagedAtTurn,
        stagedAtKey,
        fromTurnSection: false,
        inlineMedia,
        state: clean,
        at: now,
      }
      pendingByGame.set(gameId, pendingEntry)
      const gauge = await readGauge(gameId)
      gauge.pending = {
        baseTurn,
        targetTurn,
        stagedAtTurn,
        stagedAtKey,
        fromTurnSection: false,
        inlineMedia,
        phone: clean,
        at: now,
      }
      if (stageForNextTurn && userAction) {
        gauge.turnUserActions = { ...(gauge.turnUserActions || {}), [String(targetTurn)]: userAction }
      }
      await flushGauge(gameId)
      cache.delete(gameId)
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

  async function resolveActiveTurnForTool(gameId, head) {
    const meta = turnInputMeta.get(gameId)
    if (meta?.turn && meta.turn >= head.turn) return meta.turn
    const existing = await resolvePendingFor(gameId)
    if (existing?.targetTurn && existing.targetTurn >= head.turn) return existing.targetTurn
    return head.settled && head.generating ? head.turn + 1 : Math.max(1, head.turn)
  }

  // 1. 注册前台结构化工具：phone_wechat & phone_moment
  if (typeof tavern.registerTool === 'function') {
    tavern.registerTool({
      name: 'phone_wechat',
      description:
        '通过手机微信发送或回复一条消息（默认以林微身份发给陈言；仅当玩家在主输入框用自然语言描述陈言发微信/照片时，可传 sender: "player" 帮陈言同步到手机；支持单轮连发、纯文字模拟发照片，林微回复时自动把陈言此前未读微信标为已读）。',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          sender: {
            type: 'string',
            enum: ['linwei', 'player'],
            description:
              '发送方身份，默认 "linwei"（林微）。仅当玩家在主输入框用自然语言描述了陈言发微信/照片时，才可传 "player"（陈言）同步到手机；若本轮输入已带 [手机微信] 前缀则严禁再传 "player"。',
          },
          text: {
            type: 'string',
            description: '微信消息正文（贴合发送方日常口吻，可短可长，最多 800 字；若已填 photo 可留空）',
          },
          photo: {
            type: 'string',
            description:
              '可选：纯文字模拟发照片的画面描述（≤200 字，如「客厅落地窗边刚勾完线的插画稿，旁边放着半杯红糖姜茶」；允许只发照片不配文字，或与 text 一起发送）',
          },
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
        '- 凡林微通过手机微信给陈言发消息或回复微信，必须实际调用 phone_wechat 工具（默认 sender="linwei"，可单轮连发多条；适合分享画面时可附带可选 photo 参数模拟发照片）。',
        '- 仅当玩家在主输入框用自然语言描述了陈言发微信/照片（例如「我给林微发微信问她晚上吃什么」）时，才可传 `sender: "player"` 帮陈言同步写入手机并在正文就地渲染内嵌卡片。',
        '- 防重复与防抢控制权：若玩家本轮已经通过右侧手机 UI 直接发送（输入带有 `[手机微信]` / `[手机朋友圈]` 前缀），该消息已写入手机，**严禁**再传 `sender: "player"` 重复发送；严禁擅自替陈言编造玩家从未表达过的微信内容（不抢玩家控制权）。',
        '- 工具发出的微信消息与拍立得照片会自动就地内嵌渲染在正文对应位置并同步到玩家手机；严禁在正文里手写复述微信原文，正文只写简短神态、动作或场景衔接。',
        '- 若林微此刻正在洗浴中或已入睡，切勿以 `sender: "linwei"` 调用手机工具；若玩家在主输入框描述陈言给林微发微信，仍可传 `sender: "player"` 写入未读消息，等林微忙完/醒后再回。',
      ].join('\n'),
      async execute(args = {}, execCtx = {}) {
        const gameId = resolveToolGameId(args, execCtx)
        if (!gameId) return JSON.stringify({ ok: false, error: '无法定位当前对局会话' })
        return withGameLock(gameId, async () => {
          const head = await readTurnHead(gameId)
          const activeTurn = await resolveActiveTurnForTool(gameId, head)
          const context = await readCurrentContext(gameId, activeTurn)
          const state = await loadActiveTurnWorkingState(gameId, head, activeTurn, context)
          const meta = turnInputMeta.get(gameId)
          const isPlayerSender = normalizeToolSender(args?.sender) === 'player'
          const hasUnread = state.messages.some(m => m.sender === 'chenyan' && m.status === 'unread')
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
          const replyPrefix = await readReplyPrefixSafe(gameId, activeTurn)
          const anchorInfo = buildInlineAnchorFromPrefix(replyPrefix)
          const mediaItem = buildWechatMediaItem(res.message, anchorInfo)
          await persistPhoneState(gameId, res.state, context, {
            head,
            fromTool: true,
            targetTurn: activeTurn,
            inlineMediaItem: mediaItem,
            reason: 'phone_wechat',
          })
          await publishStreamingMediaSafe(gameId, activeTurn, mediaItem)
          return JSON.stringify({
            ok: true,
            sender: res.sender || 'linwei',
            gameTime: context.gameTime,
            messageId: res.message.id,
            markedReadCount: res.markedReadCount,
            ...(res.held ? { held: true, heldReason: res.heldReason } : {}),
          })
        })
      },
    })

    tavern.registerTool({
      name: 'phone_moment',
      description:
        '操作手机朋友圈的统一工具：支持发朋友圈（post，可附带纯文字照片描述 photo）、给指定朋友圈点赞（like）、或评论指定朋友圈（comment）；默认以林微身份操作，仅当玩家在主输入框用自然语言描述陈言发朋友圈/点赞/评论时可传 sender: "player" 同步。',
      parameters: {
        type: 'object',
        additionalProperties: false,
        required: ['action'],
        properties: {
          sender: {
            type: 'string',
            enum: ['linwei', 'player'],
            description:
              '操作方身份，默认 "linwei"（林微）。仅当玩家在主输入框用自然语言描述了陈言发朋友圈/点赞/评论时，才可传 "player"（陈言）同步到手机；若本轮输入已带 [手机朋友圈] 前缀则严禁再传 "player"。',
          },
          action: {
            type: 'string',
            enum: ['post', 'like', 'comment'],
            description: '朋友圈操作类型：post（发动态）/ like（点赞）/ comment（评论）',
          },
          text: { type: 'string', description: 'post 或 comment 时的文案内容（post 若已填 photo 可留空）' },
          photo: {
            type: 'string',
            description: 'post 时的可选配图画面描述（≤200 字纯文字模拟照片，可与 text 同发或单独发图）',
          },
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
        '- 当林微在剧情中发朋友圈、点赞或评论陈言的朋友圈时，必须实际调用 phone_moment（默认 sender="linwei"，发动态时可按需附带 photo 模拟配图）；工具结果会自动内嵌渲染在正文对应位置，严禁在正文里手写复述朋友圈内容；无相关剧情时无需主动调用。',
        '- 仅当玩家在主输入框用自然语言描述了陈言发朋友圈、点赞或评论时，才可传 `sender: "player"` 帮陈言同步到手机并渲染内嵌卡片。',
        '- 防重复与防抢控制权：若玩家本轮输入带有 `[手机朋友圈]` / `[手机微信]` 前缀（已通过右侧手机 UI 直接发送），**严禁**再传 `sender: "player"` 重复发送；严禁擅自替陈言编造玩家从未表达过的朋友圈动态、点赞或评论（不抢玩家控制权）。',
      ].join('\n'),
      async execute(args = {}, execCtx = {}) {
        const gameId = resolveToolGameId(args, execCtx)
        if (!gameId) return JSON.stringify({ ok: false, error: '无法定位当前对局会话' })
        return withGameLock(gameId, async () => {
          const head = await readTurnHead(gameId)
          const activeTurn = await resolveActiveTurnForTool(gameId, head)
          const context = await readCurrentContext(gameId, activeTurn)
          const state = await loadActiveTurnWorkingState(gameId, head, activeTurn, context)
          const meta = turnInputMeta.get(gameId)
          const isPlayerSender = normalizeToolSender(args?.sender) === 'player'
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
          const replyPrefix = await readReplyPrefixSafe(gameId, activeTurn)
          const anchorInfo = buildInlineAnchorFromPrefix(replyPrefix)
          const mediaItem = buildMomentMediaItem(res, context, anchorInfo)
          await persistPhoneState(gameId, res.state, context, {
            head,
            fromTool: true,
            targetTurn: activeTurn,
            inlineMediaItem: mediaItem,
            reason: 'phone_moment',
          })
          await publishStreamingMediaSafe(gameId, activeTurn, mediaItem)
          return JSON.stringify({
            ok: true,
            sender: res.sender || 'linwei',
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
      async text({ gameId, turn, storyTurn, input }) {
        if (!gameId) return ''
        return withGameLock(gameId, async () => {
          const head = await readTurnHead(gameId)
          const logicalTurn =
            Number(storyTurn) > 0
              ? Math.floor(Number(storyTurn))
              : Number(turn) > 0
                ? Math.floor(Number(turn))
                : 0
          const activeTurn = logicalTurn > 0 ? logicalTurn : Math.max(1, head.turn)
          const trimmed = String(input || '').trim()
          const parsedAction = parsePlayerPhoneInput(trimmed)
          const isPhoneTurn =
            Boolean(parsedAction) || trimmed.startsWith('[手机微信]') || trimmed.startsWith('[手机朋友圈]')
          const context = await readCurrentContext(gameId, activeTurn)

          // 【生成 Turn T 时的唯一基线铁律】：
          // 无论新发一轮还是对 Turn T 点重新生成，基线必须严格取自 Turn <= T - 1 的已落盘快照，
          // 绝对禁止读取 Turn T 旧版本的 TurnData 或 mirror！
          const baseState = await loadSettledSnapshotAtMost(gameId, activeTurn - 1, head)
          const gauge = await readGauge(gameId)
          let turnStartState = baseState

          if (parsedAction) {
            const savedAction = gauge.turnUserActions?.[String(activeTurn)]
            const useSaved =
              savedAction &&
              savedAction.type === parsedAction.type &&
              cleanText(savedAction.text, 800) === cleanText(parsedAction.text, 800) &&
              cleanText(savedAction.photo, 200) === cleanText(parsedAction.photo, 200)
            const effectiveAction = useSaved ? savedAction : parsedAction
            turnStartState = applyTurnUserAction(baseState, effectiveAction, context)
            if (!useSaved) {
              const recorded = { ...parsedAction }
              if (parsedAction.type === 'wechat') {
                const lastMsg = turnStartState.messages.at(-1)
                if (
                  lastMsg?.sender === 'chenyan' &&
                  lastMsg.text === parsedAction.text &&
                  (lastMsg.photo || '') === (parsedAction.photo || '')
                ) {
                  recorded.message = lastMsg
                }
              } else if (parsedAction.type === 'moment-post') {
                const firstMom = turnStartState.moments[0]
                if (
                  firstMom?.author === 'chenyan' &&
                  firstMom.text === parsedAction.text &&
                  (firstMom.photo || '') === (parsedAction.photo || '')
                ) {
                  recorded.moment = firstMom
                }
              } else if (parsedAction.type === 'moment-comment') {
                const targetMom = turnStartState.moments.find(m => m.authorName === parsedAction.authorName)
                const lastCmt = targetMom?.comments?.at(-1)
                if (targetMom && lastCmt?.author === 'chenyan' && lastCmt.text === parsedAction.text) {
                  recorded.momentId = targetMom.id
                  recorded.comment = lastCmt
                }
              }
              gauge.turnUserActions = { ...(gauge.turnUserActions || {}), [String(activeTurn)]: recorded }
            }
          } else if (!isPhoneTurn && gauge.turnUserActions?.[String(activeTurn)]) {
            delete gauge.turnUserActions[String(activeTurn)]
            if (Object.keys(gauge.turnUserActions).length === 0) delete gauge.turnUserActions
          }

          // 为本轮（新生成或重生成）重置全新未锚定 pending 草稿，彻底隔离旧版本残留
          await clearStreamingMediaSafe(gameId, activeTurn)
          const now = new Date().toISOString()
          const pendingEntry = {
            baseTurn: Math.max(0, activeTurn - 1),
            targetTurn: activeTurn,
            stagedAtTurn: head.turn,
            stagedAtKey: head.textVersion || null,
            fromTurnSection: true,
            inlineMedia: [],
            state: turnStartState,
            at: now,
          }
          pendingByGame.set(gameId, pendingEntry)
          gauge.pending = {
            baseTurn: pendingEntry.baseTurn,
            targetTurn: pendingEntry.targetTurn,
            stagedAtTurn: pendingEntry.stagedAtTurn,
            stagedAtKey: pendingEntry.stagedAtKey,
            fromTurnSection: true,
            inlineMedia: [],
            phone: turnStartState,
            at: now,
          }
          await flushGauge(gameId)
          cache.delete(gameId)

          turnInputMeta.set(gameId, { turn: activeTurn, isPhoneTurn, input: trimmed })
          await publishPhone(gameId, turnStartState, context, 'turn-start', activeTurn)
          return buildPhoneTurnReminder(turnStartState, context, input, activeTurn)
        })
      },
    })
  }

  // 2.5 主对话原生候选项的极简微信参考（无微信时 0 Token 返回空字符串）
  if (typeof tavern.candidateSection === 'function') {
    try {
      tavern.candidateSection({
        name: 'linwei-phone-recent',
        async text({ gameId, turn } = {}) {
          if (!gameId) return ''
          return withGameLock(gameId, async () => {
            const requestedTurn = Number(turn) > 0 ? Math.floor(Number(turn)) : null
            const { state, head } = await loadPhoneState(gameId, requestedTurn, { allowAutoCommit: false })
            if (!state?.messages?.length) return ''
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
      if (payload?.kind === 'regenerate') {
        const head = await readTurnHead(gameId)
        const pending = await resolvePendingFor(gameId)
        const eventTurn = Number(payload?.turn) > 0 ? Math.floor(Number(payload.turn)) : 0
        const pendingMatchesRegen =
          Boolean(pending) &&
          (!eventTurn || pending.targetTurn === eventTurn) &&
          (!head.turn || pending.targetTurn === head.turn || head.generating || head.settling || !head.settled)
        if (pendingMatchesRegen) {
          // 宿主在重生成正文落盘后、后台 onTurnSettled 之前会触发 onTimelineChanged({ kind: 'regenerate' })；
          // 此时本轮工具写入与流式内嵌卡片仍待 onTurnSettled 锚定落盘，严禁提前清空 pending 或 streamingMedia。
          cache.delete(gameId)
          const context = await readCurrentContext(gameId, pending.targetTurn).catch(() =>
            extractLinweiPhoneContext(null),
          )
          await publishPhone(gameId, pending.state, context, 'timeline-changed', pending.targetTurn)
          return
        }
      }

      pendingByGame.delete(gameId)
      cache.delete(gameId)
      turnInputMeta.delete(gameId)
      await clearStreamingMediaSafe(gameId)

      const head = await readTurnHead(gameId)
      const gauge = await readGauge(gameId).catch(() => null)
      if (gauge) {
        let changed = false
        if (gauge.pending) {
          delete gauge.pending
          changed = true
        }
        if (gauge.mirror) {
          const mirrorTurn = Number(gauge.mirror.turn) || 0
          const mirrorVer =
            typeof gauge.mirror.textVersion === 'string' && gauge.mirror.textVersion
              ? gauge.mirror.textVersion
              : null
          if (mirrorTurn !== head.turn || mirrorVer !== head.textVersion) {
            delete gauge.mirror
            changed = true
          }
        }
        if (Number(gauge.phoneTurn) > head.turn) {
          gauge.phoneTurn = head.turn
          changed = true
        }
        if (gauge.turnUserActions && typeof gauge.turnUserActions === 'object') {
          for (const key of Object.keys(gauge.turnUserActions)) {
            if (Number(key) > head.turn) {
              delete gauge.turnUserActions[key]
              changed = true
            }
          }
          if (Object.keys(gauge.turnUserActions).length === 0) {
            delete gauge.turnUserActions
            changed = true
          }
        }
        if (changed) await flushGauge(gameId)
      }
      gauges.delete(gameId)

      const { state } = await loadPhoneState(gameId).catch(async () => ({
        state: createInitialPhoneState(await resolveOpeningPreset(gameId).catch(() => OPENING_PRESET_DEFAULT)),
      }))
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
        const stagedMedia = Array.isArray(pending.inlineMedia) ? pending.inlineMedia : []
        await commitTurnSnapshot(gameId, pending.state, {
          turn: commitTurn,
          textVersion: resolvedTextVersion,
        })
        await finalizeInlineMedia(gameId, commitTurn, resolvedTextVersion, stagedMedia)
        await publishPhone(gameId, pending.state, context, 'turn-settled', commitTurn)
        return
      }
      if (settledTurn >= 1) {
        // 若本轮 (settledTurn, resolvedTextVersion) 已落盘（例如 turn-settled 与 onTurnSettled 并发触发），直接同步镜像与推送
        const exact = await readExactTurnRecord(gameId, settledTurn, resolvedTextVersion)
        if (exact?.data?.phone) {
          const existingState = sanitizePhoneState(exact.data.phone)
          const anchoredVer = exact.textVersion || resolvedTextVersion
          const gauge = await readGauge(gameId)
          gauge.phoneTurn = settledTurn
          gauge.mirror = {
            turn: settledTurn,
            textVersion: anchoredVer,
            phone: existingState,
            at: new Date().toISOString(),
          }
          await flushGauge(gameId)
          cache.set(gameId, { turn: settledTurn, textVersion: anchoredVer, state: existingState })
          await publishPhone(gameId, existingState, context, 'turn-settled', settledTurn)
          return
        }
        // 不论本轮是否调用了手机工具（哪怕分支 B 未调 phone_wechat），都强制锚定落盘到 (settledTurn, resolvedTextVersion)
        const baseState = await loadSettledSnapshotAtMost(gameId, settledTurn - 1, head)
        const gauge = await readGauge(gameId)
        const userAction = gauge.turnUserActions?.[String(settledTurn)] || null
        const finalState = userAction ? applyTurnUserAction(baseState, userAction, context) : baseState
        await commitTurnSnapshot(gameId, finalState, {
          turn: settledTurn,
          textVersion: resolvedTextVersion,
        })
        await clearStreamingMediaSafe(gameId, settledTurn)
        await publishPhone(gameId, finalState, context, 'turn-settled', settledTurn)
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
      tavern.onTimelineChanged(payload => {
        void invalidateGame(payload?.gameId, payload)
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

    reg('phone:album-snap', async ({ gameId, caption, location } = {}) => {
      if (!gameId) throw new Error('缺少 gameId')
      return withGameLock(gameId, async () => {
        const { state, head } = await loadPhoneState(gameId)
        const context = await readCurrentContext(gameId, head.turn)
        const res = applyPlayerAlbumSnap(state, { caption, location }, context)
        if (!res.ok) throw new Error(res.error || '拍摄保存失败')
        await persistPhoneState(gameId, res.state, context, { head, reason: 'album-snap' })
        return {
          ok: true,
          phone: res.state,
          context,
          photo: res.photo,
          duplicated: res.duplicated,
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

    reg('phone:candidates', async ({ gameId, count = 3 } = {}) => {
      if (!gameId) return { ok: false, error: '缺少 gameId' }
      if (typeof tavern.generateCandidates !== 'function') {
        return { ok: false, error: '当前宿主版本暂不支持原生候选项生成接口' }
      }
      const targetCount = Math.min(6, Math.max(1, Math.floor(Number(count) || 3)))
      try {
        // 先持锁读取最新手机状态与上下文，随后立即释放锁再发起耗时的候选项生成（避免与 candidateSection 重入死锁）
        const { state, context } = await withGameLock(gameId, async () => {
          const loaded = await loadPhoneState(gameId, null, { allowAutoCommit: false })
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
          return { ok: false, error: '未能生成有效的微信候选项，请稍后重试' }
        }
        return { ok: true, candidates }
      } catch (err) {
        return {
          ok: false,
          error: String(err?.message || err || '生成微信候选项失败'),
        }
      }
    })

    reg('phone:wechat-send', async ({ gameId, text, photo } = {}) => {
      if (!gameId) throw new Error('缺少 gameId')
      return withGameLock(gameId, async () => {
        const { state, head } = await loadPhoneState(gameId)
        const context = await readCurrentContext(gameId, head.turn)
        const res = applyPlayerWechatMessage(state, { text, photo }, context)
        if (!res.ok) throw new Error(res.error || '发送失败')
        await persistPhoneState(gameId, res.state, context, {
          head,
          stageForNextTurn: res.triggerMainChat === true,
          userAction:
            res.triggerMainChat === true
              ? {
                  type: 'wechat',
                  text: res.message.text,
                  photo: res.message.photo,
                  mainChatText: res.mainChatText,
                  message: res.message,
                }
              : null,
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

    reg('phone:moment-post', async ({ gameId, text, photo, location, syncToChat = true } = {}) => {
      if (!gameId) throw new Error('缺少 gameId')
      return withGameLock(gameId, async () => {
        const { state, head } = await loadPhoneState(gameId)
        const context = await readCurrentContext(gameId, head.turn)
        const res = applyPlayerMomentAction(state, { action: 'post', text, photo, location, syncToChat }, context)
        if (!res.ok) throw new Error(res.error || '发布失败')
        await persistPhoneState(gameId, res.state, context, {
          head,
          stageForNextTurn: res.triggerMainChat === true,
          userAction:
            res.triggerMainChat === true
              ? {
                  type: 'moment-post',
                  text: res.moment.text,
                  photo: res.moment.photo,
                  location: res.moment.location,
                  mainChatText: res.mainChatText,
                  moment: res.moment,
                }
              : null,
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
          userAction:
            res.triggerMainChat === true
              ? {
                  type: 'moment-comment',
                  momentId: res.moment.id,
                  authorName: res.moment.authorName,
                  text: res.comment.text,
                  mainChatText: res.mainChatText,
                  comment: res.comment,
                }
              : null,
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
