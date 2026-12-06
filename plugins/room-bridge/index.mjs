import { AsyncLocalStorage } from 'node:async_hooks'

export const name = 'room-bridge'
export const inject = ['tavern']

// ============================================================================
// 1. 静态目录（全部留在程序侧，不塞满 Agent 系统提示词）
// ============================================================================

const ZONES = {
  // 🏠 家里（6 个房间）
  living_room: { id: 'living_room', area: 'home', label: '客厅', icon: '🛋️', desc: '阳光穿过落地窗洒在浅灰布艺沙发和毛绒地毯上', defaultPose: 'sitting' },
  studio: { id: 'studio', area: 'home', label: '画室', icon: '🎨', desc: '原木画桌、数位屏与满墙水彩草稿的创作空间', defaultPose: 'desk_work' },
  bedroom: { id: 'bedroom', area: 'home', label: '卧室', icon: '🛏️', desc: '暖白棉被的单人床、衣柜与角落里的木框全身镜', defaultPose: 'bed_sit' },
  kitchen: { id: 'kitchen', area: 'home', label: '厨房', icon: '🍳', desc: '飘着淡淡奶香的小厨房，台面上摆着咖啡机和热水壶', defaultPose: 'standing' },
  bathroom: { id: 'bathroom', area: 'home', label: '厕所', icon: '🚿', desc: '整洁明亮的独立卫浴与洗漱台（私密空间）', defaultPose: 'standing', minAffection: 55 },
  entryway: { id: 'entryway', area: 'home', label: '门口', icon: '🚪', desc: '摆着鞋柜与换鞋凳的玄关，推开门就能走向城市街头', defaultPose: 'standing' },
  // 🌆 屋外（4 个城市地点）
  cafe: { id: 'cafe', area: 'outside', label: '咖啡馆', icon: '☕', desc: '街角暖黄灯光的独立咖啡馆，放着轻柔爵士乐', defaultPose: 'sitting' },
  shop: { id: 'shop', area: 'outside', label: '商店', icon: '🛍️', desc: '琳琅满目的商业街精品服饰与甜品礼盒店', defaultPose: 'standing' },
  school: { id: 'school', area: 'outside', label: '学校', icon: '🏫', desc: '林微毕业的美术学院，林荫道与安静的展厅长廊', defaultPose: 'window_lean' },
  amusement_park: { id: 'amusement_park', area: 'outside', label: '游乐场', icon: '🎡', desc: '摩天轮缓缓转动、飘着棉花糖甜香的热闹游乐场', defaultPose: 'standing' },
}

const AREAS = {
  home: { id: 'home', label: '家里', icon: '🏠' },
  outside: { id: 'outside', label: '屋外', icon: '🌆' },
}

const POSES = {
  standing: { id: 'standing', label: '自然站立', minAffection: 0, minObedience: 0 },
  window_lean: { id: 'window_lean', label: '靠窗远眺', minAffection: 0, minObedience: 0 },
  sitting: { id: 'sitting', label: '沙发抱膝', minAffection: 0, minObedience: 0 },
  desk_work: { id: 'desk_work', label: '伏案画稿', minAffection: 0, minObedience: 0 },
  bed_sit: { id: 'bed_sit', label: '坐在床沿', minAffection: 35, minObedience: 25 },
  lean_close: { id: 'lean_close', label: '靠近撒娇', minAffection: 55, minObedience: 35 },
  spin_show: { id: 'spin_show', label: '转圈展示', minAffection: 45, minObedience: 40, active: true },
  kneel: { id: 'kneel', label: '跪坐听候', minAffection: 65, minObedience: 60, active: true },
}

const CLOTHING_CATALOG = {
  cardigan_cream: { id: 'cardigan_cream', slot: 'outer', name: '奶白针织开衫', price: 0, removable: true, tag: '默认外套' },
  white_tee: { id: 'white_tee', slot: 'top', name: '纯白修身短袖 T 恤', price: 0, removable: false, tag: '默认上装' },
  light_jeans: { id: 'light_jeans', slot: 'bottom', name: '浅色直筒牛仔裤', price: 0, removable: false, tag: '默认下装' },
  white_socks: { id: 'white_socks', slot: 'accessory', name: '白色中筒棉袜', price: 0, removable: true, tag: '默认鞋袜' },
  denim_jacket: { id: 'denim_jacket', slot: 'outer', name: '做旧浅蓝牛仔外套', price: 110, removable: true, tag: '新外套', affection: 6, obedience: 2 },
  oversized_shirt: { id: 'oversized_shirt', slot: 'outer', name: '宽松男友风白衬衫', price: 140, removable: true, tag: '新外套', affection: 10, obedience: 6 },
  plaid_skirt: { id: 'plaid_skirt', slot: 'bottom', name: '焦糖格纹百褶短裙', price: 130, removable: false, tag: '新下装', affection: 8, obedience: 5 },
  silk_ribbon: { id: 'silk_ribbon', slot: 'accessory', name: '酒红丝绒发带', price: 75, removable: true, tag: '新配饰', affection: 7, obedience: 4 },
  black_stockings: { id: 'black_stockings', slot: 'accessory', name: '微透黑丝过膝袜', price: 150, removable: true, tag: '新配饰', affection: 9, obedience: 10 },
}

const GIFT_CATALOG = {
  strawberry_cake: { id: 'strawberry_cake', name: '草莓奶油小蛋糕', price: 65, affection: 8, obedience: 4, mood: 'happy', cold: true, desc: '她最爱的甜点，瞬间心情变好' },
  warm_latte: { id: 'warm_latte', name: '热焦糖拿铁', price: 45, affection: 5, obedience: 3, mood: 'relaxed', warm: true, desc: '暖手暖胃的热饮（生理期双倍好感）' },
  art_markers: { id: 'art_markers', name: '限量水彩颜料套装', price: 160, affection: 14, obedience: 8, mood: 'excited', desc: '画师毫无抵抗力的梦幻礼物' },
  plush_cat: { id: 'plush_cat', name: '软绵绵三花猫抱枕', price: 115, affection: 10, obedience: 6, mood: 'shy', warm: true, desc: '抱在怀里就不肯松手' },
}

const MOODS = {
  relaxed: '放松惬意',
  happy: '开心雀跃',
  shy: '害羞脸红',
  excited: '眼睛发亮',
  tsundere: '嘴硬傲娇',
  obedient: '乖巧顺从',
}

const IMPACTS = {
  touched: { label: '心动/感动', baseDelta: 3, moodHint: 'shy' },
  warm: { label: '开心/暖心', baseDelta: 2, moodHint: 'happy' },
  neutral: { label: '平淡日常', baseDelta: 0 },
  awkward: { label: '轻微尴尬', baseDelta: -1, moodHint: 'tsundere' },
  offended: { label: '冒犯/反感', baseDelta: -4, moodHint: 'tsundere' },
}

// 真实 28 天生理周期：1-5 经期、6-12 卵泡期(平时)、13-16 排卵期、17-24 黄体期(平时)、25-28 经前敏感期
function getCyclePhase(day) {
  const cycleDay = ((Math.max(1, day) - 1) % 28) + 1
  const daysToPeriod = cycleDay <= 5 ? 0 : 29 - cycleDay
  if (cycleDay <= 5) {
    return {
      id: 'period',
      cycleDay,
      cycleLen: 28,
      daysToPeriod,
      label: `经期 ${cycleDay}/28`,
      shortLabel: '生理期',
      icon: '🩸',
      effects: ['脱外套/无外套出门被怕冷拦截', '冰咖啡被拦截，热饮（拿铁/姜茶/热牛奶）双倍好感', '拥抱好感门槛降低 10', '拒绝剧烈累人姿势'],
      perception: `你今天在生理期第 ${cycleDay} 天，小腹有点隐隐发凉发坠，比平时更怕冷、不太想折腾，更偏爱热饮和暖和的陪伴。`,
    }
  }
  if (cycleDay <= 12) {
    return {
      id: 'follicular',
      cycleDay,
      cycleLen: 28,
      daysToPeriod,
      label: `卵泡期 ${cycleDay}/28`,
      shortLabel: '平时',
      icon: '☀️',
      effects: ['状态轻快平稳，所有规则正常', '对 Agent 0 字隔离（不占上下文）'],
      perception: '',
    }
  }
  if (cycleDay <= 16) {
    return {
      id: 'ovulation',
      cycleDay,
      cycleLen: 28,
      daysToPeriod,
      label: `排卵期 ${cycleDay}/28`,
      shortLabel: '排卵期',
      icon: '🌸',
      effects: ['心情明朗容易亲近', '牵手/拥抱/安慰等互动好感额外 +1'],
      perception: '你这几天处于排卵期，整个人元气明朗、格外容易被温柔细节打动，潜意识里很想靠近对方。',
    }
  }
  if (cycleDay <= 24) {
    return {
      id: 'luteal',
      cycleDay,
      cycleLen: 28,
      daysToPeriod,
      label: `黄体期 ${cycleDay}/28`,
      shortLabel: '平时',
      icon: '🌿',
      effects: ['情绪平稳专注画稿，所有规则正常', '对 Agent 0 字隔离（不占上下文）'],
      perception: '',
    }
  }
  return {
    id: 'pms',
    cycleDay,
    cycleLen: 28,
    daysToPeriod,
    label: `经前期 ${cycleDay}/28`,
    shortLabel: '经前敏感',
    icon: '🌙',
    effects: ['距离经期仅剩 ' + daysToPeriod + ' 天', '情绪细腻容易嘴硬，特别吃温柔哄'],
    perception: '你这两天处于经前敏感期，情绪起伏比平时大一点，容易嘴硬，但也特别吃温柔哄。',
  }
}

function formatClock(minutes) {
  const m = ((Math.round(Number(minutes) || 0) % 1440) + 1440) % 1440
  const hh = String(Math.floor(m / 60)).padStart(2, '0')
  const mm = String(m % 60).padStart(2, '0')
  let slot = { id: 'afternoon', label: '午后', icon: '🌤️' }
  if (m < 360) slot = { id: 'late_night', label: '深夜', icon: '🌌' }
  else if (m < 540) slot = { id: 'morning', label: '清晨', icon: '🌅' }
  else if (m < 720) slot = { id: 'forenoon', label: '上午', icon: '☀️' }
  else if (m < 1020) slot = { id: 'afternoon', label: '午后', icon: '🌤️' }
  else if (m < 1200) slot = { id: 'evening', label: '傍晚', icon: '🌇' }
  else slot = { id: 'night', label: '夜晚', icon: '🌙' }
  return { text: `${hh}:${mm}`, minutes: m, ...slot }
}

function advanceTime(next, deltaMinutes, executed, floats) {
  const mins = Math.max(0, Math.round(Number(deltaMinutes) || 0))
  if (!mins) return
  const before = typeof next.timeMinutes === 'number' ? next.timeMinutes : 870
  const total = before + mins
  if (total >= 1440) {
    // 跨过午夜自动进入次日清晨 08:30 并推进生理周期
    next.day = (next.day || 1) + 1
    next.timeMinutes = 510 // 08:30
    next.positiveStreak = 0
    const phase = getCyclePhase(next.day)
    executed.push(`夜深休息，时间进入第 ${next.day} 天 08:30（周期：${phase.label}）`)
    floats.push({ text: `🌅 第 ${next.day} 天 08:30`, tone: 'blue' })
    if (phase.id === 'period') {
      floats.push({ text: '🩸 进入生理期', tone: 'pink' })
      addMemory(next, `第 ${next.day} 天进入生理期，小腹微凉偏爱热饮。`, ['生理期', '怕冷', '热饮'])
    }
  } else {
    next.timeMinutes = total
    floats.push({ text: `⏱️ +${mins}分 (${formatClock(total).text})`, tone: 'blue' })
  }
}

const CATALOG = {
  areas: AREAS,
  zones: ZONES,
  poses: POSES,
  clothing: CLOTHING_CATALOG,
  gifts: GIFT_CATALOG,
  moods: MOODS,
  impacts: IMPACTS,
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, Math.round(Number(v) || 0)))
}

function toCleanJson(value) {
  return JSON.parse(JSON.stringify(value))
}

function addMemory(state, text, tags = []) {
  const list = Array.isArray(state.memories) ? state.memories : []
  const entry = {
    id: `mem-${state.step}-${list.length + 1}`,
    day: state.day,
    step: state.step,
    text,
    tags,
  }
  state.memories = [...list, entry].slice(-30)
}

function createInitialState() {
  return {
    step: 0,
    day: 8, // 开局第 8 天（卵泡期平时，0 字隔离；也可一键跳到经期/排卵期/经前期）
    timeMinutes: 870, // 14:30
    location: 'living_room',
    pose: 'sitting',
    mood: 'relaxed',
    affection: 35,
    obedience: 30,
    coins: 500,
    positiveStreak: 0, // 防刷好感计数器（纯程序内部，Agent 不可见）
    outfit: {
      outer: 'cardigan_cream',
      top: 'white_tee',
      bottom: 'light_jeans',
      accessory: 'white_socks',
    },
    ownedClothes: ['cardigan_cream', 'white_tee', 'light_jeans', 'white_socks'],
    speech: '刚在画室画完一张草稿，出来客厅歇会儿。今天想待在家里，还是出门去咖啡馆、商店或者游乐场逛逛？',
    currentAction: '',
    phoneOpen: false,
    phone: {
      messages: [
        { id: 'msg-1', day: 1, from: '林微', to: '玩家', text: '我刚把新草稿传云盘了，下午一起喝点什么呀？' },
      ],
      moments: [
        {
          id: 'mom-1',
          day: 1,
          author: '林微',
          text: '午后三点的阳光斜斜打在画板上，今天的水彩叠色意外很顺手🎨',
          photo: '窗边水彩草稿与半杯温水',
          likes: ['苏晴'],
          comments: [{ author: '苏晴', text: '微微这配色好温柔，周末来我店里喝手冲呀！' }],
        },
        {
          id: 'mom-2',
          day: 1,
          author: '苏晴',
          text: '街角咖啡馆今天新到了埃塞俄比亚耶加雪菲，草莓奶油小蛋糕也刚出炉☕🍓',
          photo: '手冲咖啡与草莓蛋糕',
          likes: ['林微'],
          comments: [],
        },
      ],
    },
    lastFloats: [],
    pendingForLinwei: [],
    memories: [
      { id: 'mem-0', day: 1, step: 0, text: '你们合租在这间阳光公寓，林微是自由插画师，最爱草莓奶油小蛋糕和热焦糖拿铁。', tags: ['背景', '喜好', '草莓', '拿铁'] },
    ],
    agentStats: {
      linweiCalls: 0,
      selfActCalls: 0,
      itemActCalls: 0,
      socialActCalls: 0,
      sceneToolCalls: 0,
      feelCalls: 0,
      recallCalls: 0,
    },
    lastTrace: null,
    history: [
      {
        id: 'init',
        step: 0,
        kind: 'system',
        playerText: '进入客厅（第 1 天）',
        speech: '刚在画室画完一张草稿，出来客厅歇会儿。今天想待在家里，还是出门去咖啡馆、商店或者游乐场逛逛？',
        executed: ['初始场景：🏠 家里 · 客厅'],
        rejected: [],
        usedAi: false,
      },
    ],
  }
}

// ============================================================================
// 2. 子系统插件注册表（职责隔离 + 场景隔离 + 表达隔离）
// ============================================================================

const SUBSYSTEMS = {
  // ① 生理周期与时间模块（0 工具给 Agent；平时 0 字注入；跨模块修正规则）
  cycle: {
    id: 'cycle',
    title: '时间与生理周期',
    toPerception(state) {
      const phase = getCyclePhase(state.day)
      const clock = formatClock(state.timeMinutes ?? 870)
      const timeHint = clock.id === 'evening' || clock.id === 'night' || clock.id === 'late_night'
        ? `现在是第 ${state.day} 天${clock.label}（${clock.text}），天色已暗。`
        : ''
      return [timeHint, phase.perception].filter(Boolean).join(' ')
    },
    getAffordances() {
      return [] // 0 工具权限
    },
    beforeAction(action, target, state) {
      const phase = getCyclePhase(state.day)
      if (phase.id !== 'period') return null
      if (action === 'remove' && target === 'outer' && state.affection < 65) {
        return {
          reject: '生理期怕冷，脱外套被生理周期模块拦截（需好感 ≥ 65 才肯忍冷脱下）',
          float: { text: '🩸 生理期怕冷 · 拒绝脱外套', tone: 'warn' },
        }
      }
      if (action === 'move' && ZONES[target]?.area === 'outside' && !state.outfit?.outer) {
        return {
          reject: '生理期出门风大怕冷，必须先穿回外套再出门',
          float: { text: '🩸 生理期出门需先穿外套', tone: 'warn' },
        }
      }
      if (action === 'pose' && POSES[target]?.active) {
        return {
          reject: `生理期不太想折腾，「${POSES[target].label}」被生理周期模块拦截`,
          float: { text: '🩸 生理期 · 不想做累人姿势', tone: 'warn' },
        }
      }
      return null
    },
    onNextDay(state) {
      const next = structuredClone(state)
      next.day = (next.day || 1) + 1
      next.timeMinutes = 510 // 次日清晨 08:30
      next.positiveStreak = 0
      const phase = getCyclePhase(next.day)
      const floats = [{ text: `🌅 第 ${next.day} 天 08:30 · ${phase.icon} ${phase.label}`, tone: 'blue' }]
      const executed = [`睡到次日清晨：第 ${next.day} 天 08:30（当前周期：${phase.label}）`]
      if (phase.id === 'period') {
        next.mood = 'shy'
        floats.push({ text: '🩸 生理期体感生效', tone: 'pink' })
        addMemory(next, `第 ${next.day} 天进入生理期，小腹微凉偏爱热饮。`, ['生理期', '怕冷', '热饮'])
      }
      next.lastFloats = floats
      return { state: next, executed, rejected: [], floats }
    },
    jumpToPhase(state, phaseKey) {
      const targetCycleDay = phaseKey === 'period' ? 1 : phaseKey === 'ovulation' ? 14 : phaseKey === 'pms' ? 26 : 8
      const next = structuredClone(state)
      const curCycleDay = ((Math.max(1, next.day || 1) - 1) % 28) + 1
      const delta = targetCycleDay >= curCycleDay ? (targetCycleDay - curCycleDay) : (28 - curCycleDay + targetCycleDay)
      next.day = (next.day || 1) + (delta || 28)
      next.timeMinutes = 570 // 09:30
      next.positiveStreak = 0
      const phase = getCyclePhase(next.day)
      const floats = [{ text: `${phase.icon} 切换到 ${phase.label}`, tone: phase.id === 'period' ? 'pink' : 'blue' }]
      const executed = [`时间推进至第 ${next.day} 天 09:30（进入 ${phase.icon} ${phase.label}）`]
      if (phase.id === 'period') next.mood = 'shy'
      else if (phase.id === 'ovulation') next.mood = 'happy'
      else if (phase.id === 'pms') next.mood = 'tsundere'
      next.lastFloats = floats
      return { state: next, executed, rejected: [], floats }
    },
  },

  // ② 位置与两级地图模块（家里 6 处 + 屋外 4 处，按所处区域隔离菜单）
  location: {
    id: 'location',
    title: '世界地图与姿势',
    toPerception(state) {
      const z = ZONES[state.location] || ZONES.living_room
      const area = AREAS[z.area] || AREAS.home
      const p = POSES[state.pose] || POSES.standing
      const extra = z.id === 'amusement_park' && getCyclePhase(state.day).id === 'period'
        ? '（生理期在游乐场，不想玩太刺激的过山车，更想坐摩天轮慢慢逛）'
        : ''
      return `你此刻在【${area.label} · ${z.label}】（${z.desc}），姿势是「${p.label}」。${extra}`
    },
    getAffordances(state) {
      const cur = ZONES[state.location] || ZONES.living_room
      const sameArea = Object.values(ZONES)
        .filter((z) => z.area === cur.area && z.id !== cur.id)
        .map((z) => `${z.id}(${z.label})`)
      const otherArea = Object.values(ZONES)
        .filter((z) => z.area !== cur.area)
        .map((z) => `${z.id}(${z.label})`)
      const lines = [
        cur.area === 'home'
          ? `self_act.move（家里）: ${sameArea.join(' / ')}`
          : `self_act.move（屋外）: ${sameArea.join(' / ')}`,
        cur.area === 'home'
          ? `self_act.move（出门去屋外）: ${otherArea.join(' / ')}`
          : `self_act.move（回家）: living_room(客厅) / entryway(门口) / bedroom(卧室)`,
      ]
      // 仅在家中卧室/客厅时露出主要姿势，屋外精简姿势减少上下文噪声
      if (cur.area === 'home') {
        const availPoses = Object.values(POSES)
          .filter((p) => p.id !== state.pose)
          .slice(0, 5)
          .map((p) => `${p.id}(${p.label})`)
        lines.push(`self_act.pose: ${availPoses.join(' / ')}`)
      }
      return lines
    },
    execute(action, target, next, executed, rejected, floats) {
      if (action === 'move') {
        const z = ZONES[target]
        if (!z) return false
        const cur = ZONES[next.location] || ZONES.living_room
        // 私密房间（厕所/卧室）门槛校验
        if (z.minAffection && next.affection < z.minAffection) {
          rejected.push(`一起进「${z.label}」被隐私门槛拒绝（需好感 ≥ ${z.minAffection}，当前 ${next.affection}）`)
          floats.push({ text: `🔒 ${z.label}需好感 ${z.minAffection}`, tone: 'warn' })
          return true
        }
        if (target === 'bedroom' && next.affection < 35 && next.obedience < 25) {
          rejected.push(`去「${z.label}」被关系门槛拒绝（需好感 ≥ 35 或服从 ≥ 25）`)
          floats.push({ text: '🔒 关系还不够亲密', tone: 'warn' })
          return true
        }
        // 出门去屋外时，没穿袜子/鞋子自动提醒穿好
        if (z.area === 'outside' && !next.outfit?.accessory) {
          next.outfit.accessory = 'white_socks'
          executed.push('出门前顺手穿好了鞋袜')
        }
        next.location = z.id
        if (z.defaultPose && POSES[z.defaultPose]) {
          const dp = POSES[z.defaultPose]
          if (next.affection >= dp.minAffection && next.obedience >= dp.minObedience) next.pose = dp.id
        }
        const area = AREAS[z.area] || AREAS.home
        const crossed = cur.area !== z.area
        const moveText = crossed
          ? (z.area === 'outside' ? `离开家门，来到屋外「${z.label}」` : `从屋外回到家里「${z.label}」`)
          : `移动到${area.label}「${z.label}」`
        executed.push(moveText)
        floats.push({ text: `${z.icon} ${area.label}·${z.label}`, tone: 'blue' })
        // 消耗时间：家里走动 +5 分，出门/回家 +30 分（游乐场 +45 分）
        const costMin = z.id === 'amusement_park' ? 45 : (crossed || z.area === 'outside' ? 30 : 5)
        advanceTime(next, costMin, executed, floats)
        if (z.area === 'outside') {
          addMemory(next, `和玩家一起出门去了「${z.label}」。`, ['出门', z.label])
        }
        return true
      }
      if (action === 'pose') {
        const p = POSES[target]
        if (!p) return false
        if (next.affection < p.minAffection || next.obedience < p.minObedience) {
          rejected.push(`姿势「${p.label}」未解锁（需好感 ≥ ${p.minAffection} 且服从 ≥ ${p.minObedience}）`)
          floats.push({ text: `🔒 需好感${p.minAffection}/服从${p.minObedience}`, tone: 'warn' })
          return true
        }
        next.pose = p.id
        executed.push(`切换姿势为「${p.label}」`)
        floats.push({ text: `✨ ${p.label}`, tone: 'blue' })
        return true
      }
      return false
    },
  },

  // ③ 衣柜与立绘模块（按场景裁剪：只有在镜前或身上有可脱衣物时才注入菜单）
  wardrobe: {
    id: 'wardrobe',
    title: '衣柜与着装',
    toPerception(state) {
      const outer = state.outfit.outer ? CLOTHING_CATALOG[state.outfit.outer]?.name : null
      if (!outer) return '你此刻脱掉了外套，只穿着贴身的纯白短袖 T 恤和牛仔裤。'
      return `你正穿着「${outer}」配浅色牛仔裤。`
    },
    getAffordances(state) {
      const lines = []
      const removables = []
      if (state.outfit.outer) removables.push(`outer(${CLOTHING_CATALOG[state.outfit.outer]?.name || '外套'})`)
      if (state.outfit.accessory) removables.push(`accessory(${CLOTHING_CATALOG[state.outfit.accessory]?.name || '鞋袜'})`)
      if (removables.length) lines.push(`self_act.remove: ${removables.join(' / ')}`)
      // 场景隔离：只有在卧室（有衣柜与全身镜），或外套已脱下时，才把换装菜单塞进上下文
      if (state.location === 'bedroom' || !state.outfit.outer) {
        const canWear = (state.ownedClothes || [])
          .filter((id) => state.outfit[CLOTHING_CATALOG[id]?.slot] !== id)
          .map((id) => `${id}(${CLOTHING_CATALOG[id]?.name})`)
        if (canWear.length) lines.push(`self_act.wear: ${canWear.join(' / ')}`)
      }
      return lines
    },
    execute(action, target, next, executed, rejected, floats) {
      if (action === 'remove') {
        if (target !== 'outer' && target !== 'accessory') { rejected.push('只能脱下 outer(外套) 或 accessory(鞋袜/配饰)'); return true }
        const curId = next.outfit[target]
        if (!curId) { rejected.push(target === 'outer' ? '外套已经脱下了' : '配饰已经脱下了'); return true }
        const item = CLOTHING_CATALOG[curId]
        next.outfit[target] = null
        next.mood = 'shy'
        next.obedience = clamp(next.obedience + 2, 0, 100)
        executed.push(`脱下了「${item?.name || curId}」`)
        floats.push({ text: `👕 脱下 ${item?.name || curId}`, tone: 'pink' })
        floats.push({ text: '✨ 服从 +2', tone: 'blue' })
        addMemory(next, `在屋里应玩家请求脱下了「${item?.name || curId}」。`, ['衣服', '外套', '脱下'])
        return true
      }
      if (action === 'wear') {
        const item = CLOTHING_CATALOG[target]
        if (!item) { rejected.push(`未知衣物：${target}`); return true }
        if (!next.ownedClothes.includes(item.id)) {
          rejected.push(`衣柜里还没有「${item.name}」，需要先购买`)
          floats.push({ text: `🔒 未拥有 ${item.name}`, tone: 'warn' })
          return true
        }
        next.outfit[item.slot] = item.id
        executed.push(`换上了「${item.name}」`)
        floats.push({ text: `👗 换装 ${item.name}`, tone: 'blue' })
        advanceTime(next, 5, executed, floats)
        return true
      }
      return false
    },
  },

  // ④ 经济与礼物模块（金钱完全隐藏为副作用，0 扣钱工具）
  economy: {
    id: 'economy',
    title: '礼物与经济',
    toPerception() {
      return '' // 金币数字不需要林微操心，0 字注入！
    },
    getAffordances(state) {
      const lines = []
      // 场景隔离：在咖啡馆/商店/客厅才提示购买，在画室才提示整理画稿
      if (state.location === 'cafe') {
        lines.push('item_act.buy（咖啡馆点单）: warm_latte(热焦糖拿铁) / strawberry_cake(草莓奶油小蛋糕)')
      } else if (state.location === 'shop') {
        const shopClothes = Object.values(CLOTHING_CATALOG).filter((c) => c.price > 0).map((c) => `${c.id}(${c.name})`)
        const gifts = Object.values(GIFT_CATALOG).map((g) => `${g.id}(${g.name})`)
        lines.push(`item_act.buy（商店）: ${[...gifts, ...shopClothes].join(' / ')}`)
      } else if (state.location === 'living_room') {
        const gifts = Object.values(GIFT_CATALOG).map((g) => `${g.id}(${g.name})`)
        lines.push(`item_act.buy（外卖/送礼）: ${gifts.join(' / ')}`)
      }
      if (state.location === 'studio') lines.push('self_act.work: organize_drafts(在画室整理画稿)')
      return lines
    },
    execute(action, target, next, executed, rejected, floats) {
      if (action === 'work') {
        next.coins += 80
        next.affection = clamp(next.affection + 2, 0, 100)
        next.mood = 'happy'
        executed.push('帮林微整理画稿，获得 80 金币（好感 +2）')
        floats.push({ text: '💰 +80 金币', tone: 'gold' })
        floats.push({ text: '💕 好感 +2', tone: 'pink' })
        advanceTime(next, 60, executed, floats)
        return true
      }
      if (action === 'buy') {
        const gift = GIFT_CATALOG[target]
        const cloth = CLOTHING_CATALOG[target]
        const phase = getCyclePhase(next.day)
        if (gift) {
          if (next.coins < gift.price) {
            rejected.push(`金币不足（买「${gift.name}」需要 ${gift.price}，当前 ${next.coins}）`)
            floats.push({ text: '💸 金币不足', tone: 'warn' })
            return true
          }
          next.coins -= gift.price
          let da = gift.affection
          let bonusNote = ''
          if (phase.id === 'period' && gift.warm) {
            da = Math.round(da * 2)
            bonusNote = '（生理期暖心双倍！）'
          } else if (phase.id === 'period' && gift.cold) {
            da = Math.max(2, Math.round(da * 0.5))
            bonusNote = '（生理期吃冰凉甜点略克制）'
          }
          next.affection = clamp(next.affection + da, 0, 100)
          next.obedience = clamp(next.obedience + gift.obedience, 0, 100)
          next.mood = gift.mood || 'happy'
          executed.push(`花 ${gift.price} 金币送出「${gift.name}」（好感 +${da}，服从 +${gift.obedience}）${bonusNote}`)
          floats.push({ text: `🎁 送出 ${gift.name}`, tone: 'gold' })
          floats.push({ text: `💕 好感 +${da}${bonusNote ? ' 🔥' : ''}`, tone: 'pink' })
          advanceTime(next, 15, executed, floats)
          addMemory(next, `玩家送了「${gift.name}」${bonusNote}`, ['礼物', gift.name])
          return true
        }
        if (cloth && cloth.price > 0) {
          if (next.ownedClothes.includes(cloth.id)) {
            next.outfit[cloth.slot] = cloth.id
            executed.push(`已拥有「${cloth.name}」，直接换上`)
            floats.push({ text: `👗 换装 ${cloth.name}`, tone: 'blue' })
            return true
          }
          if (next.coins < cloth.price) {
            rejected.push(`金币不足（买「${cloth.name}」需要 ${cloth.price}，当前 ${next.coins}）`)
            floats.push({ text: '💸 金币不足', tone: 'warn' })
            return true
          }
          next.coins -= cloth.price
          next.ownedClothes = [...next.ownedClothes, cloth.id]
          next.outfit[cloth.slot] = cloth.id
          const da = cloth.affection || 5
          const dobd = cloth.obedience || 3
          next.affection = clamp(next.affection + da, 0, 100)
          next.obedience = clamp(next.obedience + dobd, 0, 100)
          next.mood = 'happy'
          executed.push(`花 ${cloth.price} 金币购买并换上「${cloth.name}」（好感 +${da}）`)
          floats.push({ text: `🛍️ 购入 ${cloth.name}`, tone: 'gold' })
          floats.push({ text: `💕 好感 +${da}`, tone: 'pink' })
          addMemory(next, `玩家买了新衣服「${cloth.name}」送给林微。`, ['衣服', cloth.name])
          return true
        }
        rejected.push(`商店里没有：${target}`)
        return true
      }
      return false
    },
  },

  // ⑤ 关系与防刷模块（把 Agent 的主观感受 impact 折算为真实好感，不让 Agent 碰数字）
  relation: {
    id: 'relation',
    title: '关系与防刷',
    toPerception(state) {
      if (state.affection >= 65) return '你现在非常信任且依恋对方，亲近的请求大多会脸红配合。'
      if (state.affection >= 45) return '你对对方很有好感，愿意聊私密话题、偶尔撒娇，过于出格仍会矜持。'
      return '你目前保持着友好的室友分寸，过于亲密或命令式的要求会委婉拒绝或傲娇打岔。'
    },
    getAffordances() {
      return ['social_act: pat(轻拍/安慰) / hold_hand(牵手) / hug(拥抱)']
    },
    executeSocial(action, target, next, executed, rejected, floats) {
      const SOCIAL_ACTIONS = {
        pat: { label: '轻拍安慰', minAffection: 0, da: 2, dobd: 1, mood: 'happy' },
        hold_hand: { label: '牵手', minAffection: 45, da: 3, dobd: 2, mood: 'shy' },
        hug: { label: '拥抱', minAffection: 55, da: 5, dobd: 3, mood: 'shy' },
      }
      const def = SOCIAL_ACTIONS[action]
      if (!def) return false
      const phase = getCyclePhase(next.day)
      // 生理期拥抱/安慰更容易接受，门槛降低 10
      const needAff = phase.id === 'period' && action === 'hug' ? Math.max(35, def.minAffection - 10) : def.minAffection
      if (next.affection < needAff) {
        rejected.push(`对「${target || '玩家'}」执行「${def.label}」被关系门槛挡回（需好感 ≥ ${needAff}，当前 ${next.affection}）`)
        floats.push({ text: `🔒 ${def.label}需好感 ${needAff}`, tone: 'warn' })
        return true
      }
      const da = phase.id === 'period' || phase.id === 'ovulation' ? def.da + 1 : def.da
      next.affection = clamp(next.affection + da, 0, 100)
      next.obedience = clamp(next.obedience + def.dobd, 0, 100)
      next.mood = def.mood
      executed.push(`与「${target || '玩家'}」互动：${def.label}（好感 +${da}，服从 +${def.dobd}）`)
      floats.push({ text: `💞 ${def.label}`, tone: 'pink' })
      floats.push({ text: `💕 好感 +${da}`, tone: 'pink' })
      addMemory(next, `和玩家进行了「${def.label}」互动。`, ['互动', def.label])
      return true
    },
    applyImpact(state, impactKey) {
      const def = IMPACTS[impactKey]
      if (!def || def.baseDelta === 0) return { delta: 0, note: '' }
      const phase = getCyclePhase(state.day)
      let delta = def.baseDelta
      let note = ''
      if (delta > 0) {
        // 生理期 / 经前敏感对温柔安慰更吃这一套
        if (phase.id === 'period' || phase.id === 'pms') {
          delta += 1
          note = '（特殊期加成）'
        }
        // 防刷边际递减：连续 3 轮以上纯聊刷好感时减半
        state.positiveStreak = (state.positiveStreak || 0) + 1
        if (state.positiveStreak >= 4) {
          delta = Math.max(1, Math.floor(delta / 2))
          note += '（防刷递减）'
        }
      } else {
        state.positiveStreak = 0
        if (phase.id === 'pms') {
          delta -= 1
          note = '（经前敏感加倍介意）'
        }
      }
      state.affection = clamp(state.affection + delta, 0, 100)
      return { delta, note }
    },
  },

  // ⑥ 手机虚拟场景模块（关手机时 0 字隔离；开手机时注入最近消息与朋友圈并挂载 3 个手机工具）
  phone: {
    id: 'phone',
    title: '手机（微信与朋友圈）',
    toPerception(state) {
      if (!state.phoneOpen) return '' // 关手机时 0 字隔离！
      const msgs = (state.phone?.messages || []).slice(-3)
      const moms = (state.phone?.moments || []).slice(-3)
      const msgText = msgs.map((m) => `${m.from}→${m.to}：「${m.text}」`).join('；') || '暂无新消息'
      const momText = moms.map((m) => `[${m.id}] ${m.author}：${m.text}（赞:${m.likes.length}，评:${m.comments.length}）`).join('；') || '暂无动态'
      return `你正低头看着手机屏幕（已进入手机虚拟场景）。最近微信：${msgText}。最近朋友圈：${momText}`
    },
    getAffordances() {
      return []
    },
    toggle(state, open) {
      const next = structuredClone(state)
      const targetOpen = typeof open === 'boolean' ? open : !next.phoneOpen
      next.phoneOpen = targetOpen
      const text = targetOpen ? '打开手机（进入手机虚拟场景，挂载微信/朋友圈工具）' : '收起手机（退出手机场景，销毁手机工具）'
      const floats = [{ text: targetOpen ? '📱 打开手机' : '📱 收起手机', tone: 'blue' }]
      next.currentAction = targetOpen ? '正低头刷着手机看微信和朋友圈' : '把手机收进口袋，抬头看向你'
      next.lastFloats = floats
      return { state: next, executed: [text], rejected: [], floats }
    },
    likeMoment(state, momentId) {
      const next = structuredClone(state)
      const list = next.phone?.moments || []
      const m = list.find((item) => item.id === momentId)
      if (!m) return { state: next, executed: [], rejected: [`找不到朋友圈：${momentId}`], floats: [] }
      if (!m.likes.includes('你')) {
        m.likes.push('你')
        if (m.author === '林微') next.affection = clamp(next.affection + 1, 0, 100)
      }
      const floats = [{ text: `👍 点赞了 ${m.author} 的朋友圈`, tone: 'pink' }]
      next.lastFloats = floats
      return { state: next, executed: [`点赞了「${m.author}」的朋友圈（${momentId}）`], rejected: [], floats }
    },
  },
}

// 统一执行单条物理行动：特定动作走子系统强运算，非特定动作走自由演出兜底
function dispatchAction(prevState, action, target, detail = '', category = 'self') {
  const next = structuredClone(prevState)
  const executed = []
  const rejected = []
  const floats = []
  const actKey = String(action || '').trim()
  const tgt = String(target || '').trim()
  const desc = String(detail || '').trim()

  // 1) 先走跨模块前置拦截（例如生理期拦截脱外套/剧烈姿势）
  const blocked = SUBSYSTEMS.cycle.beforeAction(actKey, tgt, next)
  if (blocked) {
    rejected.push(blocked.reject)
    if (blocked.float) floats.push(blocked.float)
    next.lastFloats = floats
    return { state: next, executed, rejected, floats, mode: 'rule-blocked' }
  }

  // 2) 特定参数：命中已注册程序子系统 → 确定性规则强运算
  const handled =
    SUBSYSTEMS.location.execute(actKey, tgt, next, executed, rejected, floats) ||
    SUBSYSTEMS.wardrobe.execute(actKey, tgt, next, executed, rejected, floats) ||
    SUBSYSTEMS.economy.execute(actKey, tgt, next, executed, rejected, floats) ||
    SUBSYSTEMS.relation.executeSocial(actKey, tgt, next, executed, rejected, floats)

  if (handled) {
    next.currentAction = desc || executed[0] || ''
    next.lastFloats = floats
    return { state: next, executed, rejected, floats, mode: 'rule' }
  }

  // 3) 非特定参数：自由动作兜底（不拦截、不报错，实时呈现在文字立绘卡上）
  const catLabel = category === 'item' ? '物品互动' : category === 'social' ? '亲密/社交动作' : '自由动作'
  const summary = desc || (tgt ? `${actKey}（${tgt}）` : actKey || '自然互动')
  next.currentAction = summary
  executed.push(`${catLabel}：${summary}`)
  floats.push({ text: `🎬 ${summary.slice(0, 18)}`, tone: 'blue' })
  if (summary.length >= 4) {
    addMemory(next, `林微执行了${catLabel}：${summary}`, [catLabel, actKey, tgt].filter(Boolean))
  }
  next.lastFloats = floats
  return { state: next, executed, rejected, floats, mode: 'freeform' }
}

// ============================================================================
// 2.5 场景专属工具表（仅在处于该场景时挂在最末尾的临时提醒里，离开即销毁，0 破缓存）
// ============================================================================

const SCENE_TOOLS = {
  kitchen: [
    {
      name: 'brew_drink',
      signature: 'brew_drink({ drink: "热牛奶"|"红茶"|"姜茶", sugar: 0~3 })',
      desc: '在厨房亲手冲泡一杯热饮（免费；生理期喝姜茶/热牛奶双倍暖心好感）',
      execute(params, next, executed, rejected, floats) {
        const drink = ['热牛奶', '红茶', '姜茶'].includes(params?.drink) ? params.drink : '热牛奶'
        const sugar = clamp(params?.sugar ?? 1, 0, 3)
        const phase = getCyclePhase(next.day)
        const warmBonus = phase.id === 'period' && (drink === '姜茶' || drink === '热牛奶')
        const da = warmBonus ? 8 : 4
        next.affection = clamp(next.affection + da, 0, 100)
        next.mood = 'happy'
        const note = warmBonus ? '（生理期暖身双倍！）' : ''
        next.currentAction = `在厨房冲好了一杯 ${sugar} 分糖的「${drink}」`
        executed.push(`场景工具 brew_drink：冲泡「${drink}」（${sugar}分糖，好感 +${da}）${note}`)
        floats.push({ text: `🍵 ${drink}`, tone: 'gold' })
        floats.push({ text: `💕 好感 +${da}${warmBonus ? ' 🔥' : ''}`, tone: 'pink' })
        addMemory(next, `在厨房一起冲泡了${drink}${note}`, ['厨房', drink])
      },
    },
  ],
  studio: [
    {
      name: 'sketch_portrait',
      signature: 'sketch_portrait({ style: "水彩"|"铅笔速写"|"Q版", subject: string })',
      desc: '在画室提笔画一幅画（可画玩家或屋里的风景，记入记忆并涨好感）',
      execute(params, next, executed, rejected, floats) {
        const style = ['水彩', '铅笔速写', 'Q版'].includes(params?.style) ? params.style : '铅笔速写'
        const subject = String(params?.subject || '你的侧脸').slice(0, 20)
        next.affection = clamp(next.affection + 5, 0, 100)
        next.mood = 'excited'
        next.currentAction = `在画室用${style}认真画「${subject}」`
        executed.push(`场景工具 sketch_portrait：创作了${style}画作《${subject}》（好感 +5）`)
        floats.push({ text: `🎨 《${subject}》`, tone: 'blue' })
        floats.push({ text: '💕 好感 +5', tone: 'pink' })
        addMemory(next, `在画室画了一张${style}风格的《${subject}》。`, ['画室', '画画', subject])
      },
    },
  ],
  cafe: [
    {
      name: 'order_pour_over',
      signature: 'order_pour_over({ bean: "耶加雪菲"|"曼特宁", ice: boolean })',
      desc: '在街角咖啡馆点手冲咖啡（40 金币；生理期点冰饮会被拦截）',
      execute(params, next, executed, rejected, floats) {
        const bean = params?.bean === '曼特宁' ? '曼特宁' : '耶加雪菲'
        const ice = Boolean(params?.ice)
        const phase = getCyclePhase(next.day)
        if (phase.id === 'period' && ice) {
          rejected.push('生理期喝冰手冲会肚子痛，被生理周期规则拦下（请改成热饮 ice:false）')
          floats.push({ text: '🩸 生理期不喝冰咖啡', tone: 'warn' })
          return
        }
        if (next.coins < 40) {
          rejected.push(`金币不足（手冲咖啡 40 金币，当前 ${next.coins}）`)
          floats.push({ text: '💸 金币不足', tone: 'warn' })
          return
        }
        next.coins -= 40
        const da = phase.id === 'period' ? 8 : 5
        next.affection = clamp(next.affection + da, 0, 100)
        next.mood = 'relaxed'
        next.currentAction = `在咖啡馆品尝${ice ? '冰' : '热'}手冲「${bean}」`
        executed.push(`场景工具 order_pour_over：花了 40 金币点${ice ? '冰' : '热'}手冲「${bean}」（好感 +${da}）`)
        floats.push({ text: `☕ ${ice ? '冰' : '热'}${bean}`, tone: 'gold' })
        floats.push({ text: `💕 好感 +${da}`, tone: 'pink' })
        addMemory(next, `在街角咖啡馆喝了${ice ? '冰' : '热'}手冲${bean}。`, ['咖啡馆', bean])
      },
    },
  ],
  school: [
    {
      name: 'visit_gallery',
      signature: 'visit_gallery({ wing: "油画展厅"|"毕业设计馆" })',
      desc: '一起参观美院展厅，聊艺术与过去的学生时光',
      execute(params, next, executed, rejected, floats) {
        const wing = params?.wing === '毕业设计馆' ? '毕业设计馆' : '油画展厅'
        next.affection = clamp(next.affection + 5, 0, 100)
        next.mood = 'happy'
        next.currentAction = `在美院「${wing}」里并肩看画`
        executed.push(`场景工具 visit_gallery：参观了「${wing}」（好感 +5）`)
        floats.push({ text: `🖼️ ${wing}`, tone: 'blue' })
        floats.push({ text: '💕 好感 +5', tone: 'pink' })
        addMemory(next, `一起逛了美术学院的${wing}。`, ['学校', wing])
      },
    },
  ],
  amusement_park: [
    {
      name: 'ride_ferris_wheel',
      signature: 'ride_ferris_wheel({ seat: "并排"|"对面" })',
      desc: '坐摩天轮看城市全景（并排坐需好感 ≥ 45，高空氛围大幅涨好感）',
      execute(params, next, executed, rejected, floats) {
        const seat = params?.seat === '并排' ? '并排' : '对面'
        if (seat === '并排' && next.affection < 45) {
          rejected.push(`摩天轮「并排坐」需好感 ≥ 45（当前 ${next.affection}），可先选「对面」`)
          floats.push({ text: '🔒 并排需好感 45', tone: 'warn' })
          return
        }
        const da = seat === '并排' ? 8 : 5
        next.affection = clamp(next.affection + da, 0, 100)
        next.mood = seat === '并排' ? 'shy' : 'excited'
        next.currentAction = `在游乐场摩天轮轿厢里${seat}坐着俯瞰城市`
        executed.push(`场景工具 ride_ferris_wheel：${seat}坐摩天轮（好感 +${da}）`)
        floats.push({ text: `🎡 摩天轮·${seat}`, tone: 'pink' })
        floats.push({ text: `💕 好感 +${da}`, tone: 'pink' })
        addMemory(next, `在游乐场${seat}坐了摩天轮看风景。`, ['游乐场', '摩天轮'])
      },
    },
    {
      name: 'buy_cotton_candy',
      signature: 'buy_cotton_candy({ flavor: "草莓"|"原味"|"抹茶" })',
      desc: '在游乐场摊位买一支棉花糖（25 金币）',
      execute(params, next, executed, rejected, floats) {
        const flavor = ['草莓', '原味', '抹茶'].includes(params?.flavor) ? params.flavor : '草莓'
        if (next.coins < 25) {
          rejected.push(`金币不足（棉花糖 25 金币，当前 ${next.coins}）`)
          floats.push({ text: '💸 金币不足', tone: 'warn' })
          return
        }
        next.coins -= 25
        next.affection = clamp(next.affection + 5, 0, 100)
        next.mood = 'happy'
        next.currentAction = `在游乐场捧着一支${flavor}味棉花糖小口咬着`
        executed.push(`场景工具 buy_cotton_candy：花了 25 金币买「${flavor}棉花糖」（好感 +5）`)
        floats.push({ text: `🍭 ${flavor}棉花糖`, tone: 'gold' })
        floats.push({ text: '💕 好感 +5', tone: 'pink' })
        addMemory(next, `在游乐场吃了${flavor}味棉花糖。`, ['游乐场', '棉花糖'])
      },
    },
  ],
  phone: [
    {
      name: 'send_message',
      signature: 'send_message({ to: string, content: string })',
      desc: '在手机微信里给某人（如 玩家 / 苏晴）发一条消息',
      execute(params, next, executed, rejected, floats) {
        const to = String(params?.to || '玩家').slice(0, 16)
        const content = String(params?.content || '').trim().slice(0, 120)
        if (!content) {
          rejected.push('微信消息内容不能为空')
          return
        }
        const list = Array.isArray(next.phone?.messages) ? next.phone.messages : []
        next.phone = {
          ...(next.phone || { messages: [], moments: [] }),
          messages: [...list, { id: `msg-${next.step}-${list.length + 1}`, day: next.day || 1, from: '林微', to, text: content }].slice(-20),
        }
        next.mood = 'happy'
        next.currentAction = `在手机上给「${to}」发了条微信`
        executed.push(`手机工具 send_message：给「${to}」发微信「${content.slice(0, 20)}」`)
        floats.push({ text: `💬 发微信给 ${to}`, tone: 'blue' })
        addMemory(next, `在手机微信给${to}发消息：「${content}」`, ['手机', '微信', to])
      },
    },
    {
      name: 'post_moment',
      signature: 'post_moment({ text: string, photoDesc?: string })',
      desc: '以林微身份发一条新朋友圈动态（可配照片描述）',
      execute(params, next, executed, rejected, floats) {
        const text = String(params?.text || '').trim().slice(0, 140)
        if (!text) {
          rejected.push('朋友圈正文不能为空')
          return
        }
        const photo = String(params?.photoDesc || '随手拍的生活照').slice(0, 40)
        const list = Array.isArray(next.phone?.moments) ? next.phone.moments : []
        const newId = `mom-${list.length + 1}`
        next.phone = {
          ...(next.phone || { messages: [], moments: [] }),
          moments: [
            { id: newId, day: next.day || 1, author: '林微', text, photo, likes: [], comments: [] },
            ...list,
          ].slice(0, 15),
        }
        next.mood = 'excited'
        next.currentAction = '低头编辑并发送了一条新朋友圈'
        executed.push(`手机工具 post_moment：发布朋友圈 [${newId}]「${text.slice(0, 22)}」`)
        floats.push({ text: '📸 发布新朋友圈', tone: 'gold' })
        addMemory(next, `林微发了一条朋友圈：「${text}」`, ['手机', '朋友圈'])
      },
    },
    {
      name: 'comment_moment',
      signature: 'comment_moment({ momentId: string, reply: string, like?: boolean })',
      desc: '评论或点赞某条朋友圈（momentId 见本轮朋友圈列表，如 mom-1 / mom-2）',
      execute(params, next, executed, rejected, floats) {
        const momentId = String(params?.momentId || '').trim()
        const reply = String(params?.reply || '').trim().slice(0, 100)
        const like = params?.like !== false
        const list = next.phone?.moments || []
        const target = list.find((m) => m.id === momentId) || list[0]
        if (!target) {
          rejected.push(`找不到朋友圈：${momentId}`)
          return
        }
        if (like && !target.likes.includes('林微')) target.likes.push('林微')
        if (reply) target.comments.push({ author: '林微', text: reply })
        next.mood = 'happy'
        next.currentAction = `在手机上评论了「${target.author}」的朋友圈`
        executed.push(`手机工具 comment_moment：${like ? '点赞并' : ''}评论了 [${target.id}] ${target.author} 的朋友圈`)
        floats.push({ text: `💬 评论了 ${target.author} 动态`, tone: 'pink' })
        if (reply) addMemory(next, `评论了${target.author}的朋友圈：「${reply}」`, ['手机', '朋友圈', target.author])
      },
    },
  ],
}

function activeSceneId(state) {
  return state.phoneOpen ? 'phone' : state.location
}

function getSceneToolsFor(stateOrLoc) {
  const key = typeof stateOrLoc === 'string' ? stateOrLoc : activeSceneId(stateOrLoc)
  return SCENE_TOOLS[key] || []
}

function dispatchSceneTool(prevState, toolName, params = {}) {
  const next = structuredClone(prevState)
  const executed = []
  const rejected = []
  const floats = []
  const sceneKey = activeSceneId(next)
  const avail = getSceneToolsFor(sceneKey)
  const def = avail.find((t) => t.name === toolName)
  if (!def) {
    const label = sceneKey === 'phone' ? '手机场景' : (ZONES[sceneKey]?.label || sceneKey)
    rejected.push(`当前在「${label}」，没有名为「${toolName}」的场景工具`)
    floats.push({ text: '🔒 当前场景无此工具', tone: 'warn' })
    next.lastFloats = floats
    return { state: next, executed, rejected, floats }
  }
  def.execute(params || {}, next, executed, rejected, floats)
  next.lastFloats = floats
  return { state: next, executed, rejected, floats }
}

// 按四层隔离原则，为本轮拼装极简上下文，并产出「隔离透视报告」
function buildIsolatedContext(state) {
  const perceptions = []
  const isolatedModules = []
  const activeModules = []
  const affordances = []

  for (const mod of Object.values(SUBSYSTEMS)) {
    const p = mod.toPerception(state)
    if (p) {
      perceptions.push(`- ${p}`)
      activeModules.push({ id: mod.id, title: mod.title, text: p })
    } else {
      isolatedModules.push({ id: mod.id, title: mod.title })
    }
    const aff = mod.getAffordances(state)
    if (aff.length) affordances.push(...aff)
  }

  const sceneTools = getSceneToolsFor(state)
  const sceneToolsBlock = sceneTools.length
    ? sceneTools.map((t) => `- ${t.signature}：${t.desc}`).join('\n')
    : ''

  return {
    perceptionBlock: perceptions.join('\n'),
    affordanceBlock: state.phoneOpen ? '- 当前已打开手机，优先使用末尾「当前场景专属工具」（send_message / post_moment / comment_moment）' : affordances.map((a) => `- ${a}`).join('\n'),
    sceneToolsBlock,
    report: {
      activeScene: activeSceneId(state),
      activeModules,
      isolatedModules,
      affordanceCount: state.phoneOpen ? 0 : affordances.length,
      sceneTools: sceneTools.map((t) => ({ name: t.name, signature: t.signature, desc: t.desc })),
      memoryCountHidden: (state.memories || []).length,
    },
  }
}

function searchMemories(state, query) {
  const list = Array.isArray(state.memories) ? state.memories : []
  const q = String(query || '').trim().toLowerCase()
  if (!q) return list.slice(-5)
  const hits = list.filter(
    (m) => m.text.toLowerCase().includes(q) || (m.tags || []).some((t) => t.toLowerCase().includes(q)),
  )
  return (hits.length ? hits : list.slice(-3)).slice(-5)
}

function fallbackProgramSpeech(action, target, executed, rejected) {
  if (rejected.length && !executed.length) return `嗯……先别这样嘛，${rejected[0]}。`
  if (action === 'next_day') return executed[0] || '新的一天开始啦，早安！'
  if (action === 'work') return '谢谢你帮我理顺这堆草稿！这 80 金币分你当辛苦费啦。'
  if (action === 'remove' && target === 'outer') return '屋里确实有点暖……那我把针织开衫先脱下来搭椅背上哦。'
  if (action === 'remove' && target === 'accessory') return '好嘛，脱掉袜子踩在地毯上确实舒服多了。'
  if (action === 'wear') return `换好啦，这件「${CLOTHING_CATALOG[target]?.name || '衣服'}」怎么样？`
  if (action === 'buy' && GIFT_CATALOG[target]) return `哇，是「${GIFT_CATALOG[target].name}」！你怎么知道我正好想这个？`
  if (action === 'buy' && CLOTHING_CATALOG[target]) return `你居然给我买了「${CLOTHING_CATALOG[target].name}」……我现在就换给你看。`
  if (action === 'move' && ZONES[target]) return `好呀，那我过来「${ZONES[target].label}」这边待会儿。`
  if (action === 'pose' && POSES[target]) return `这样「${POSES[target].label}」可以吗？别一直盯着我看啦。`
  if (action === 'pat') return '嗯，谢谢你安慰我，感觉心里踏实多了。'
  if (action === 'hold_hand') return '手心好暖……别突然牵这么紧啦。'
  if (action === 'hug') return '唔……抱一下倒是可以，不许趁机占便宜哦。'
  return executed[0] || '我在听呢，接下来想做什么？'
}

function tryParseJson(text) {
  if (typeof text !== 'string' || !text.trim()) return null
  const trimmed = text.trim()
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = fence ? fence[1].trim() : trimmed
  const start = candidate.indexOf('{')
  const end = candidate.lastIndexOf('}')
  if (start === -1 || end === -1 || end <= start) return null
  try {
    return JSON.parse(candidate.slice(start, end + 1))
  } catch {
    return null
  }
}

// ============================================================================
// 3. 插件注册：唯一常驻林微 Agent + 恒定 6 基础工具（3 物理 + 3 心智）
// ============================================================================

const LINWEI_SYSTEM = [
  '你是自由插画师林微（22岁，温柔随和带点小傲娇，与玩家合住在阳光公寓里）。',
  '你像真人一样生活在这间屋子里，拥有 6 个恒定基础工具（3 物理 + 3 心智），其余生理周期、时间、金钱余额全部由程序自动管理：',
  '【物理 3 工具（支持特定规则动作，也完全支持任意自由动作！）】',
  '1. `self_act({ action, target?, detail? })`：对自己做动作。涉及位置/姿势/穿脱/画稿时优先使用眼前清单中的特定 ID（move/pose/remove/wear/work）；其他自由动作（如浇花、伸懒腰、泡茶、看书）直接用中文动词 + detail 描写即可。',
  '2. `item_act({ action, target?, detail? })`：对物品做动作。购买商品用特定 action="buy"；其他自由物品互动（如递水杯、翻画册、整理颜料）直接自由填写。',
  '3. `social_act({ action, target?, detail? })`：对他人做动作。轻拍/牵手/拥抱用特定 action（pat/hold_hand/hug）走关系校验；其他自由互动（如捏肩、靠在肩头、弹脑门）直接自由填写。',
  '【场景动态工具壳（零破缓存，按所处场景在末尾动态挂载）】',
  '4. `use_scene_tool({ tool, params })`：当本轮末尾提醒中列出了「当前场景专属工具」（如厨房 brew_drink、画室 sketch_portrait、咖啡馆 order_pour_over、游乐场 ride_ferris_wheel）时，用此壳调用它并按末尾给出的参数格式填 params。',
  '【心智 3 工具】',
  '5. `feel({ affectionDelta, obedienceDelta?, reason })`：由你自己决定好感（-10~+10）或服从（-5~+5）变化与原因；普通寒暄可不调用。',
  '6. `recall({ query })`：需要回忆过去经历时，按需检索被隔离的程序记忆库。',
  '7. `speak({ speech, mood })`：开口回应玩家（25~90字，口语自然，直接显示在气泡里）。',
  '原则：涉及动作时先调对应物理工具，严禁违背程序返回的执行或拒绝结果；最后必须调 `speak` 回复。',
].join('\n')

export function apply(ctx) {
  const tavern = ctx.tavern
  if (!tavern || !tavern.capabilities?.gameMode) return

  const turnStorage = new AsyncLocalStorage()
  let fallbackSlot = null
  const getSlot = () => turnStorage.getStore() || fallbackSlot

  const runPhysicalTool = (category, catKey, args) => {
    const slot = getSlot()
    if (!slot) return { ok: false, error: '当前没有活跃回合' }
    const res = dispatchAction(slot.state, args.action, args.target, args.detail, catKey)
    slot.state = res.state
    slot.executed.push(...res.executed)
    slot.rejected.push(...res.rejected)
    slot.floats.push(...res.floats)
    slot[category].push({ action: args.action, target: args.target || '', detail: args.detail || '', mode: res.mode, executed: res.executed, rejected: res.rejected })
    return {
      ok: true,
      mode: res.mode,
      executed: res.executed,
      rejected: res.rejected,
      now: buildIsolatedContext(slot.state).perceptionBlock,
    }
  }

  tavern.member({
    name: 'linwei',
    title: '林微（常驻）',
    system: LINWEI_SYSTEM,
    tools: [
      {
        name: 'self_act',
        description: '对自己做物理动作。特定动作（move/pose/remove/wear/work）走程序强校验；其他任意自由动作（如浇花、泡茶、伸懒腰）走自由演出承接。',
        parameters: {
          type: 'object',
          properties: {
            action: { type: 'string', description: '动作名：特定动作如 move/pose/remove/wear/work，或任意自由动词（如 浇花/看书/伸懒腰）' },
            target: { type: 'string', description: '目标 ID 或自由目标对象（可选）' },
            detail: { type: 'string', description: '简短动作画面描写（用于实时呈现在文字立绘卡上，可选）' },
          },
          required: ['action'],
        },
        execute: async (args) => runPhysicalTool('selfActCalls', 'self', args),
      },
      {
        name: 'item_act',
        description: '对物品做物理动作。特定动作 buy 走商店扣款与好感结算；其他任意物品互动（如 递水杯/翻画册/收拾画笔）走自由演出承接。',
        parameters: {
          type: 'object',
          properties: {
            action: { type: 'string', description: '动作名：特定动作如 buy，或任意自由物品动词（如 递给/打开/收拾）' },
            target: { type: 'string', description: '物品 ID 或自由物品名（可选）' },
            detail: { type: 'string', description: '简短动作画面描写（可选）' },
          },
          required: ['action'],
        },
        execute: async (args) => runPhysicalTool('itemActCalls', 'item', args),
      },
      {
        name: 'social_act',
        description: '对他人（玩家）做肢体或社交动作。特定动作 pat/hold_hand/hug 走好感与生理期校验；其他任意自由互动（如 捏肩/靠在肩头/弹脑门）走自由演出承接。',
        parameters: {
          type: 'object',
          properties: {
            action: { type: 'string', description: '动作名：特定动作 pat/hold_hand/hug，或任意自由互动动词（如 捏肩/拉袖子/眨眼）' },
            target: { type: 'string', description: '对象名称（默认 玩家）' },
            detail: { type: 'string', description: '简短互动画面描写（可选）' },
          },
          required: ['action'],
        },
        execute: async (args) => runPhysicalTool('socialActCalls', 'social', { ...args, target: args.target || '玩家' }),
      },
      {
        name: 'use_scene_tool',
        description: '调用本轮末尾临时提醒中挂载的当前场景专属工具（不同场景有不同专属工具与参数，离开场景自动失效）。',
        parameters: {
          type: 'object',
          properties: {
            tool: { type: 'string', description: '场景工具名（见本轮末尾「当前场景专属工具」列表）' },
            params: { type: 'object', description: '该场景工具所需的参数对象' },
          },
          required: ['tool'],
        },
        execute: async (args) => {
          const slot = getSlot()
          if (!slot) return { ok: false, error: '当前没有活跃回合' }
          const res = dispatchSceneTool(slot.state, args.tool, args.params || {})
          slot.state = res.state
          slot.executed.push(...res.executed)
          slot.rejected.push(...res.rejected)
          slot.floats.push(...res.floats)
          slot.sceneToolCalls.push({ tool: args.tool, params: args.params || {}, executed: res.executed, rejected: res.rejected })
          return {
            ok: res.rejected.length === 0,
            executed: res.executed,
            rejected: res.rejected,
            now: buildIsolatedContext(slot.state).perceptionBlock,
          }
        },
      },
      {
        name: 'recall',
        description: '按关键词检索程序记忆库，回忆过去发生过的经历（平时记忆已隔离在上下文外）。',
        parameters: {
          type: 'object',
          properties: {
            query: { type: 'string', description: '要回忆的关键词，如 蛋糕 / 外套 / 生理期' },
          },
          required: ['query'],
        },
        execute: async (args) => {
          const slot = getSlot()
          if (!slot) return { ok: false, memories: [] }
          const hits = searchMemories(slot.state, args.query)
          slot.recallCalls.push({ query: args.query, count: hits.length })
          return {
            ok: true,
            memories: hits.map((m) => `第${m.day}天：${m.text}`),
          }
        },
      },
      {
        name: 'feel',
        description: '由林微自己决定调整好感度或服从度（当玩家的言行让你心动、开心、害羞、尴尬或反感时调用）。',
        parameters: {
          type: 'object',
          properties: {
            affectionDelta: { type: 'integer', description: '好感度变化（-10 到 +10）' },
            obedienceDelta: { type: 'integer', description: '服从度变化（-5 到 +5，可选）' },
            reason: { type: 'string', description: '一句话说明内心变化原因' },
          },
          required: ['affectionDelta', 'reason'],
        },
        execute: async (args) => {
          const slot = getSlot()
          if (!slot) return { ok: false, error: '当前没有活跃回合' }
          const da = clamp(args.affectionDelta, -10, 10)
          const dobd = typeof args.obedienceDelta === 'number' ? clamp(args.obedienceDelta, -5, 5) : 0
          if (da !== 0) {
            slot.state.affection = clamp(slot.state.affection + da, 0, 100)
            slot.floats.push({ text: da > 0 ? `💕 好感 +${da}` : `💔 好感 ${da}`, tone: da > 0 ? 'pink' : 'warn' })
          }
          if (dobd !== 0) {
            slot.state.obedience = clamp(slot.state.obedience + dobd, 0, 100)
            slot.floats.push({ text: dobd > 0 ? `✨ 服从 +${dobd}` : `⚡ 服从 ${dobd}`, tone: dobd > 0 ? 'blue' : 'warn' })
          }
          const reason = String(args.reason || '情绪变化')
          slot.executed.push(`林微内心变化：好感 ${da >= 0 ? '+' : ''}${da}${dobd ? `，服从 ${dobd >= 0 ? '+' : ''}${dobd}` : ''}（${reason}）`)
          slot.feelCalls.push({ affectionDelta: da, obedienceDelta: dobd, reason })
          return { ok: true, affection: slot.state.affection, obedience: slot.state.obedience }
        },
      },
      {
        name: 'speak',
        description: '提交林微本轮显示在立绘气泡里的台词与心情。',
        parameters: {
          type: 'object',
          properties: {
            speech: { type: 'string', description: '林微的回应台词（25~90字）' },
            mood: { type: 'string', enum: Object.keys(MOODS), description: '当前心情' },
          },
          required: ['speech'],
        },
        execute: async (args) => {
          const slot = getSlot()
          if (slot) slot.reply = args
          return { ok: true, delivered: true }
        },
      },
    ],
  })

  async function invokeLinwei({ gameId, prompt, context, signal, fallbackAgent }) {
    const startMs = Date.now()
    if (typeof tavern.runTask === 'function') {
      try {
        const res = await tavern.runTask({
          gameId,
          member: 'linwei',
          history: 'conversation',
          fromUser: true,
          prompt,
          ...(context ? { context } : {}),
          signal,
          acceptWithoutText: true,
        })
        return { text: res?.text || '', mode: 'ephemeral-tail-context', ms: Date.now() - startMs }
      } catch (err) {
        if (typeof fallbackAgent === 'function') {
          const merged = [context, prompt].filter(Boolean).join('\n\n')
          const res = await fallbackAgent({ id: 'linwei', member: 'linwei', system: LINWEI_SYSTEM, prompt: merged })
          return { text: res?.text || '', mode: 'fallback-agent', ms: Date.now() - startMs }
        }
        throw err
      }
    }
    if (typeof fallbackAgent === 'function') {
      const merged = [context, prompt].filter(Boolean).join('\n\n')
      const res = await fallbackAgent({ id: 'linwei', member: 'linwei', system: LINWEI_SYSTEM, prompt: merged })
      return { text: res?.text || '', mode: 'gameMode-agent', ms: Date.now() - startMs }
    }
    return { text: '', mode: 'none', ms: 0 }
  }

  tavern.gameMode({
    name: 'room-sim',
    title: '一间屋子 · 林微（上下文隔离 v6）',
    version: 1,

    async create() {
      return toCleanJson({
        state: createInitialState(),
        events: [{ type: 'game-started', at: Date.now() }],
      })
    },

    async advance({ gameId, state, input, signal, agent }) {
      const payload = input && typeof input === 'object' ? input : {}
      const kind = payload.kind === 'chat' ? 'chat' : 'ui-action'
      const playerText = typeof payload.text === 'string' ? payload.text.trim() : ''
      const askLinwei = payload.askLinwei !== false
      const nextStep = (state.step || 0) + 1

      const nextStats = {
        linweiCalls: state.agentStats?.linweiCalls || 0,
        selfActCalls: state.agentStats?.selfActCalls || 0,
        itemActCalls: state.agentStats?.itemActCalls || 0,
        socialActCalls: state.agentStats?.socialActCalls || 0,
        sceneToolCalls: state.agentStats?.sceneToolCalls || 0,
        feelCalls: state.agentStats?.feelCalls || 0,
        recallCalls: state.agentStats?.recallCalls || 0,
      }

      // ------------------------------------------------------------------
      // 路径 A：按钮直连程序子系统（0 LLM，职责隔离）
      // ------------------------------------------------------------------
      if (kind === 'ui-action') {
        const action = payload.action || ''
        const target = payload.target || ''
        const res = action === 'next_day'
          ? SUBSYSTEMS.cycle.onNextDay(state)
          : action === 'jump_cycle'
            ? SUBSYSTEMS.cycle.jumpToPhase(state, target)
            : action === 'toggle_phone'
              ? SUBSYSTEMS.phone.toggle(state, payload.open)
              : action === 'like_moment'
                ? SUBSYSTEMS.phone.likeMoment(state, target)
                : dispatchAction(state, action, target)

        const afterEngine = res.state
        afterEngine.step = nextStep
        let finalSpeech = fallbackProgramSpeech(action, target, res.executed, res.rejected)
        const iso = buildIsolatedContext(afterEngine)
        let promptPreview = ''
        let linweiTrace = { skipped: true, reason: '按钮走确定性程序通道（0 LLM）' }

        if (askLinwei) {
          const slot = { state: afterEngine, executed: [...res.executed], rejected: [...res.rejected], floats: [...res.floats], selfActCalls: [], itemActCalls: [], socialActCalls: [], sceneToolCalls: [], feelCalls: [], recallCalls: [], reply: null }
          fallbackSlot = slot
          try {
            const pending = Array.isArray(state.pendingForLinwei) ? state.pendingForLinwei : []
            const ephemeralContext = [
              '【系统实时提醒（仅本轮有效，不会留存历史）】',
              ...(pending.length ? [`刚才发生的事：${pending.join('；')}`] : []),
              ...(res.rejected.length ? [`被规则挡回：${res.rejected.join('；')}`] : []),
              '你的当下体感：',
              iso.perceptionBlock,
              '请直接调 speak 给出林微的自然反应。',
            ].join('\n')
            const cleanUserPrompt = `（玩家在界面操作了：${payload.label || res.executed.join('；') || '互动'}）`
            promptPreview = `${cleanUserPrompt}\n\n---\n${ephemeralContext}`

            const lRes = await turnStorage.run(slot, () => invokeLinwei({ gameId, prompt: cleanUserPrompt, context: ephemeralContext, signal, fallbackAgent: agent }))
            nextStats.linweiCalls += 1
            const parsed = slot.reply || tryParseJson(lRes.text)
            if (parsed?.speech?.trim()) finalSpeech = parsed.speech.trim()
            else if (lRes.text?.trim()) finalSpeech = lRes.text.trim().slice(0, 160)
            if (parsed?.mood && MOODS[parsed.mood]) slot.state.mood = parsed.mood
            linweiTrace = { mode: lRes.mode, ms: lRes.ms, promptChars: promptPreview.length, promptPreview, actCalls: [], recallCalls: slot.recallCalls }
          } finally {
            if (fallbackSlot === slot) fallbackSlot = null
          }
          afterEngine.pendingForLinwei = []
        } else if (res.executed.length) {
          afterEngine.pendingForLinwei = [...(state.pendingForLinwei || []), ...res.executed].slice(-6)
        }

        afterEngine.speech = finalSpeech
        afterEngine.agentStats = nextStats
        afterEngine.lastTrace = {
          step: nextStep,
          kind,
          playerInput: payload.label || `${action}:${target}`,
          executed: res.executed,
          rejected: res.rejected,
          isolation: iso.report,
          linwei: linweiTrace,
        }
        afterEngine.history = [
          ...(state.history || []).slice(-59),
          { id: `step-${nextStep}`, step: nextStep, kind, playerText: payload.label || action, speech: finalSpeech, executed: res.executed, rejected: res.rejected, usedAi: askLinwei },
        ]
        return toCleanJson({ state: afterEngine, events: [{ type: 'step-completed', step: nextStep, usedAi: askLinwei }] })
      }

      // ------------------------------------------------------------------
      // 路径 B：语言输入 → 林微 Agent（仅看隔离后的极简体感 + 当前场景菜单）
      // ------------------------------------------------------------------
      const workingState = structuredClone(state)
      workingState.step = nextStep
      workingState.lastFloats = []

      const iso = buildIsolatedContext(workingState)
      const slot = { state: workingState, executed: [], rejected: [], floats: [], selfActCalls: [], itemActCalls: [], socialActCalls: [], sceneToolCalls: [], feelCalls: [], recallCalls: [], reply: null }
      fallbackSlot = slot

      const pending = Array.isArray(state.pendingForLinwei) ? state.pendingForLinwei : []
      const ephemeralContext = [
        '【系统实时提醒（仅本轮有效，不会留存历史）】',
        ...(pending.length ? [`刚才发生过的事：${pending.join('；')}`] : []),
        '你的当下体感：',
        iso.perceptionBlock,
        ...(iso.sceneToolsBlock ? ['当前场景专属工具（请用 use_scene_tool 调用）：', iso.sceneToolsBlock] : []),
        '此刻眼前可做（特定规则 ID，也支持任意自由动作）：',
        iso.affordanceBlock,
      ].join('\n')
      const promptPreview = `【持久化历史仅存】${playerText}\n\n【本轮末尾临时注入（阅后即焚）】\n${ephemeralContext}`

      let lRes = { text: '', mode: 'none', ms: 0 }
      try {
        lRes = await turnStorage.run(slot, () => invokeLinwei({ gameId, prompt: playerText, context: ephemeralContext, signal, fallbackAgent: agent }))
        nextStats.linweiCalls += 1
        nextStats.selfActCalls += slot.selfActCalls.length
        nextStats.itemActCalls += slot.itemActCalls.length
        nextStats.socialActCalls += slot.socialActCalls.length
        nextStats.sceneToolCalls += slot.sceneToolCalls.length
        nextStats.feelCalls += slot.feelCalls.length
        nextStats.recallCalls += slot.recallCalls.length
      } finally {
        if (fallbackSlot === slot) fallbackSlot = null
      }

      const finalState = slot.state
      const parsedReply = slot.reply || tryParseJson(lRes.text)
      let finalSpeech = fallbackProgramSpeech('', '', slot.executed, slot.rejected)
      if (parsedReply?.speech?.trim()) finalSpeech = parsedReply.speech.trim()
      else if (lRes.text?.trim()) finalSpeech = lRes.text.trim().slice(0, 180)
      if (parsedReply?.mood && MOODS[parsedReply.mood]) finalState.mood = parsedReply.mood

      finalState.speech = finalSpeech
      finalState.lastFloats = slot.floats
      finalState.pendingForLinwei = []
      finalState.agentStats = nextStats
      finalState.lastTrace = {
        step: nextStep,
        kind: 'chat',
        playerInput: playerText,
        executed: slot.executed,
        rejected: slot.rejected,
        isolation: iso.report,
        linwei: {
          mode: lRes.mode,
          ms: lRes.ms,
          promptChars: ephemeralContext.length + playerText.length,
          promptPreview,
          selfActCalls: slot.selfActCalls,
          itemActCalls: slot.itemActCalls,
          socialActCalls: slot.socialActCalls,
          sceneToolCalls: slot.sceneToolCalls,
          feelCalls: slot.feelCalls,
          recallCalls: slot.recallCalls,
        },
      }
      finalState.history = [
        ...(state.history || []).slice(-59),
        { id: `step-${nextStep}`, step: nextStep, kind: 'chat', playerText, speech: finalSpeech, executed: slot.executed, rejected: slot.rejected, usedAi: true },
      ]

      return toCleanJson({ state: finalState, events: [{ type: 'step-completed', step: nextStep, usedAi: true }] })
    },

    project({ state }) {
      const cyclePhase = getCyclePhase(state.day || 1)
      const clock = formatClock(state.timeMinutes ?? 870)
      return toCleanJson({
        state,
        cyclePhase,
        clock,
        catalog: CATALOG,
      })
    },
  })
}
