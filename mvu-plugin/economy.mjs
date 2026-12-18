// 纯函数。构建时同源嵌入右栏供预览，只有宿主 prepare 的结果能进入 tick。
export const economyAction = 'linwei-economy'
// 没有经济字段的旧档继续沿用原来的起始资金。
export const legacyWallet = { 余额分: 50000, 今日收入分: 0, 今日完成单数: 0, 累计收入分: 0 }
export const initialWallet = { ...legacyWallet, 余额分: 50_000_000 }
const tradeBalancePath = '/stat_data/经济/余额分'
const tradeBookPath = '/stat_data/经济/交易'
const latestTradePath = tradeBookPath + '/records/0'
const tradeFields = ['name', 'side', 'price', 'lots', 'delta', 'coin']

export function tradeReceiptPaths({ data }) {
  const receipt = data?.economy
  if (receipt?.kind !== 'trade' || !Number.isInteger(receipt.coin)) return []
  return [tradeBalancePath, ...tradeFields.map(field => latestTradePath + '/' + field),
    tradeBookPath + '/positions/' + receipt.coin + '/lots']
}

function parseTradeValue(value) {
  try { return JSON.parse(value) } catch { return null }
}

function realizedSaleProfit(delta, costBefore, costAfter) {
  if (![delta, costBefore, costAfter].every(Number.isSafeInteger) || costAfter < 0 || costBefore < costAfter) return null
  const profit = delta - (costBefore - costAfter)
  return Number.isSafeInteger(profit) ? profit : null
}

export function summarizeTradeReceipt({ changes, playerAction }) {
  const byPath = new Map(changes.filter(change => !change.hidden).map(change => [change.path, change]))
  const coveredPaths = [...byPath.keys()].filter(path => path === tradeBookPath || path.startsWith(tradeBookPath + '/'))
  if (!coveredPaths.some(path => path === tradeBookPath || path.startsWith(tradeBookPath + '/records'))) return null
  const values = playerAction?.name === economyAction ? playerAction.values : null
  const addedBook = parseTradeValue(byPath.get(tradeBookPath)?.after)
  const addedRecord = parseTradeValue(byPath.get(latestTradePath)?.after)
  const trade = values ? Object.fromEntries(tradeFields.map(field => [field, values[latestTradePath + '/' + field]]))
    : addedBook?.records?.[0] || addedRecord
  if (!trade || typeof trade.name !== 'string' || !trade.name || !['buy','sell'].includes(trade.side) ||
    ![trade.price, trade.lots, trade.delta].every(Number.isSafeInteger)) return null

  const selling = trade.side === 'sell'
  const money = cents => yuan(cents).replace('¥', '') + ' 元'
  const lines = [(selling ? '卖出' : '买入') + trade.name + ' ' + units(trade.lots) + ' 股',
    '每股 ' + money(trade.price), (selling ? '到账 ' : '实付 ') + money(Math.abs(trade.delta))]
  const balance = byPath.get(tradeBalancePath)
  const balanceAfter = values?.[tradeBalancePath] ?? parseTradeValue(balance?.after)
  if (Number.isSafeInteger(balanceAfter) && balance) {
    lines.push('余额 ' + money(balanceAfter))
    coveredPaths.push(tradeBalancePath)
  }

  const positionPath = Number.isInteger(trade.coin) ? tradeBookPath + '/positions/' + trade.coin
    : Object.keys(values || {}).find(path => path.startsWith(tradeBookPath + '/positions/') && path.endsWith('/lots'))?.slice(0, -5)
  const remaining = values?.[positionPath + '/lots'] ?? parseTradeValue(byPath.get(positionPath + '/lots')?.after)
    ?? addedBook?.positions?.[trade.coin]?.lots
  if (Number.isSafeInteger(remaining)) lines.push(remaining ? '持仓 ' + units(remaining) + ' 股' : '已清仓')
  const cost = byPath.get(positionPath + '/cost')
  const profit = selling ? realizedSaleProfit(trade.delta, parseTradeValue(cost?.before), parseTradeValue(cost?.after)) : null
  if (profit !== null) lines.push('本次盈亏 ' + money(profit))
  return { text: lines.join(' · '), coveredPaths }
}
export function summarizeInventoryReceipt({ changes }) {
  const path = '/stat_data/经济/物品'
  const feedbackPath = path + '/feedback'
  const entries = changes.filter(change => !change.hidden && change.after &&
    (change.path === feedbackPath || change.path.startsWith(feedbackPath + '/')))
  if (entries.length) {
    const lines = entries.flatMap(change => change.path === feedbackPath ? parseTradeValue(change.after) || [] : [change.after])
    return lines.length ? { text: lines.join(' · '), coveredPaths: entries.map(change => change.path) } : null
  }
  const root = changes.find(change => !change.hidden && (change.path === path || change.path === '/stat_data/经济'))
  if (!root) return null
  const value = parseTradeValue(root.after)
  const feedback = (root.path === path ? value : value?.物品)?.feedback
  return feedback?.length ? { text: feedback.join(' · '), coveredPaths: [root.path] } : null
}
export const products = [
  ['奶茶', 1800], ['草莓蛋糕', 6800], ['玫瑰花束', 9900], ['巧克力礼盒', 12800],
  ['专业画笔套装', 25800], ['香水', 39900], ['连衣裙', 59900], ['银质项链', 89900],
  ['数位板', 249900], ['新款手机', 599900],
]
export const yuan = cents => (cents < 0 ? '−¥' : '¥') + (Math.abs(cents) / 100).toFixed(2)
  .replace(/\B(?=(\d{3})+\.)/g, ',').replace(/\.00$/, '')
const merchants = ['阿福面馆', '茶里巷', '稻香便当', '街角咖啡馆', '禾木烧腊', '麦香烘焙', '青柚果坊']
const destinations = ['梧桐里北门', '云庭公寓', '市立美术馆', '创意园东门', '青禾大厦', '江畔花园', '滨河书店', '星光广场']
function startMinute(stat) {
  const [hour, minute] = stat.时空.当前时间.split(':').map(Number)
  return hour * 60 + minute
}
export function deliveryBatch(stat, hours = 0) {
  const start = startMinute(stat)
  const seed = stat.时空.累计天数 * 1440 + start
  let elapsed = 0
  return Array.from({ length: hours ? hours * 3 : 3 }, (_, id) => {
    const n = seed + id * 37
    const km10 = 8 + n * 17 % 39
    const minutes = hours ? 20 : 10 + Math.round(km10 / 3)
    const minute = (start + (hours ? elapsed : 0)) % 1440
    const peak = (minute >= 660 && minute < 840) || (minute >= 1020 && minute < 1200)
    elapsed += minutes
    return {
      id, merchant: merchants[n % merchants.length], destination: destinations[n % destinations.length],
      km10, minutes, peak, cents: 400 + km10 * 15 + (peak ? 300 : 0),
    }
  })
}

export function walletAfter(stat, receipt, nextDay) {
  const wallet = { ...(stat.经济 || legacyWallet) }
  if (nextDay !== stat.时空.累计天数) {
    wallet.今日收入分 = 0
    wallet.今日完成单数 = 0
  }
  if (receipt) {
    wallet.余额分 += receipt.delta
    if (receipt.trade) {
      const { trade, position, coin, start, delta } = receipt
      const book = wallet.交易 || {}
      wallet.交易 = {
        day: trade.day, start, flow: safe((book.flow || 0) + delta),
        positions: { ...book.positions, [coin]: position },
        records: [trade, ...(book.records || [])].slice(0, 50),
      }
    }
    let minute = startMinute(stat)
    for (const order of receipt.orders) {
      minute += order.minutes
      wallet.累计收入分 += order.cents
      if (stat.时空.累计天数 + Math.floor(minute / 1440) === nextDay) {
        wallet.今日收入分 += order.cents
        wallet.今日完成单数++
      }
    }
  }
  return wallet
}

export function quoteEconomy(stat, draft) {
  const { kind, hours, ids, quantities } = draft
  let orders = [], items = [], delta = 0
  if (kind === 'shop') {
    if (!Array.isArray(quantities) || quantities.length !== products.length ||
        !products.every((_, i) => Number.isInteger(quantities[i]) && quantities[i] >= 0 && quantities[i] <= 99))
      throw Error('商品数量无效')
    items = products.map(([name, cents], i) => ({ name, cents, count: quantities[i] })).filter(item => item.count)
    for (const item of items) delta -= item.cents * item.count
  } else if (kind === 'delivery') {
    if (![0, 1, 2, 4].includes(hours) || !Array.isArray(ids) || ids.length > 3 ||
        (hours && ids.length) || new Set(ids).size !== ids.length ||
        !ids.every(id => [0, 1, 2].includes(id))) throw Error('订单选择无效')
    orders = deliveryBatch(stat, hours).filter(order => hours || ids.includes(order.id))
    for (const order of orders) delta += order.cents
  } else throw Error('未知操作')
  const minutes = orders.reduce((sum, order) => sum + order.minutes, 0)
  const balance = (stat.经济 || legacyWallet).余额分 + delta
  const end = startMinute(stat) + minutes
  const endTime = [Math.floor(end / 60) % 24, end % 60].map(n => String(n).padStart(2, '0')).join(':')
  const endDay = stat.时空.累计天数 + Math.floor(end / 1440)
  const shipments = items.map(({ name, count }) => ({ name, count, dueDay: stat.时空.累计天数 + 1 }))
  return { kind, orders, items, minutes, delta, balance, endTime, endDay, ...(items.length ? {shipments} : {}), destination: orders.at(-1)?.destination || '' }
}

export function prepareEconomy({ payload, state, quotes }) {
  const stat = state.variables?.stat_data
  if (!stat?.时空 || payload.turn !== state.turn || (payload.textVersion || null) !== (state.textVersion || null)
      || payload.clock !== stat.时空.当前时间 || payload.day !== stat.时空.累计天数
      || payload.balance !== (stat.经济 || legacyWallet).余额分) throw Error('状态已变化，请刷新后重新选择')
  if (payload.kind === 'gift') {
    const receipt = giftQuote(stat, payload)
    const text = '我当面把' + receipt.gift.name + '×' + receipt.gift.count + '递给林微，想送给她。' +
      (payload.note.trim() ? '我说：' + JSON.stringify(payload.note.trim()) : '')
    return { text, data:{ economy:receipt }, prompt:'【当面赠送尝试】' + text +
      '该物品单价' + yuan(products[payload.product][1]) + '，林微不自动知道，不编价格。只写林微当场真实反应，她可以收下、拒绝或犹豫。写清物品、实际收下多少或未收，不代玩家决定。' }
  }
  if (payload.kind === 'trade') {
    const fields = ['kind', 'coin', 'side', 'lots', 'price', 'clearDust', 'turn', 'textVersion', 'day', 'clock', 'balance']
    if (Object.keys(payload).some(key => !fields.includes(key))) throw Error('交易参数无效')
    const receipt = quoteTrade(stat, payload, quotes)
    const { trade, delta, balance } = receipt
    const buy = trade.side === 'buy'
    const direction = buy ? '买入' : '卖出'
    const text = '我以每股' + yuan(trade.price) + direction + units(trade.lots) + '股' + trade.name + '。'
    const profile = quotes[receipt.coin].profile
    const remaining = units(receipt.position.lots)
    const profit = buy ? null : realizedSaleProfit(delta, stat.经济?.交易?.positions?.[trade.coin]?.cost, receipt.position.cost)
    const prompt = [
      '【股票已成交，只读】' + direction + ' ' + trade.name,
      '成交股数 ' + units(trade.lots) + ' 股，每股成交价 ' + yuan(trade.price) + '。',
      (buy ? '实付 ' : '到账 ') + yuan(Math.abs(delta)) + '，账户现金 ' + yuan(balance - delta) + ' → ' + yuan(balance) + '。',
      '成交后持有 ' + remaining + ' 股' + (receipt.position.lots ? '。' : '，已清仓。'),
      profit !== null && '本次卖出已实现' + (profit < 0 ? '亏损 ' : '收益 ') + yuan(Math.abs(profit)) + '。',
      '第' + trade.day + '天 ' + trade.clock + '即时成交，交易本身不耗时。持有时长未提供。',
      '市场全天交易，本单手续费为零。',
      profile && '公司业务 ' + profile.split(' · ')[0] + '。',
      '若玩家只提交交易单，在成交时刻简短写出结果即可收笔，勿补写等待、对话、额外行动或时间流逝。若玩家同时说话或行动，按眼前场景正常承接，经过的时间只来自这些内容。角色只回应自己看见或获知的事。需要写数字时沿用上面的股数、金额、盈亏和成交时刻，部分资金买入不要写成全仓。行情和账目由程序处理。',
    ].filter(Boolean).join('\n')
    return { text, data: { economy: receipt }, prompt }
  }
  const receipt = quoteEconomy(stat, payload)
  const { orders, items, minutes, delta, balance, endTime, endDay, destination } = receipt
  if (!delta || !Number.isSafeInteger(balance)) throw Error('请先选择订单或商品')
  if (balance < 0) throw Error('余额不足')
  const list = items.map(i => i.name + '×' + i.count).join('、')
  const routes = orders.map(i => i.merchant + '→' + i.destination + ' ' + yuan(i.cents)).join('、')
  const text = orders.length
    ? '我接了外卖单，骑车配送，' + (payload.hours ? '连续跑' + payload.hours + '小时' : '把接到的' + orders.length + '单送完') + '，最后一单送到' + destination + '。'
    : '我在网上下单买了' + list + '，确认付款。'
  const detail = orders.length
    ? routes + '。共完成' + orders.length + '单，收入' + yuan(delta) + '，耗时' + minutes + '分钟。写到第' + endDay + '天' + endTime + '在' + destination + '送完即止，不再推进时间。'
    : items.map(i => i.name + ' ' + yuan(i.cents) + '×' + i.count).join('、') + '。实付' + yuan(-delta) +
      '，订单待收货，' + arrivalLabel(receipt.shipments[0]) + '。只提交购物单时，简短写完下单即可。' +
      '同轮还有对白或动作时，照常承接当前场景。订单、商品、价格和余额都是陈言的私人信息，除非他主动告知或出示，林微不知情。'
      + inventoryStoryRules + expectedArrivalStory + arrivalStory
  return { text, data: { economy: receipt }, prompt: '【陈言本轮交易，只读】' + detail + '余额' + yuan(balance) + '。由程序结算，不计算或修改经济变量。' }
}

export const scale = 10000
export const units = n => String(n / scale)
const safe = n => {
  if (!Number.isSafeInteger(n)) throw Error('超出交易范围')
  return n
}
export function valueOfLots(lots, price) {
  return tradeAmount(lots, price, false)
}
function tradeAmount(lots, price, buy) {
  const amount = safe(lots * price) / scale
  return buy ? Math.ceil(amount) : Math.floor(amount)
}
export function portfolio(stat, quotes) {
  const book = stat.经济?.交易 || {}
  const positions = quotes.map((q,i) => book.positions?.[i] || { lots: 0, cost: 0 })
  const mark = (list, field) => list.reduce((sum,p,i) => sum + valueOfLots(p.lots, quotes[i][field]), 0)
  const value = mark(positions, 'price')
  const profit = value + (book.flow || 0)
  const start = book.day === stat.时空.累计天数 ? book.start : profit - value + mark(positions, 'open')
  return { positions, value, profit, today: profit - start, start }
}
// 旧持仓仍以万分之一股记账。买入步长为百分之一股。
const buyStep = scale / 100
export function minimumBuy(price) {
  return Math.ceil(100 * scale / (price * buyStep)) * buyStep
}
export function buyPortion(balance, price, quarters) {
  const steps = BigInt(balance) * BigInt(scale) * BigInt(quarters) / (4n * BigInt(price) * BigInt(buyStep))
  return Number(steps) * buyStep
}
export function sellForAmount(cents, price, heldLots) {
  const proceeds = valueOfLots(heldLots, price)
  if (cents > proceeds) throw Error('超过可卖金额 ' + yuan(proceeds))
  if (cents === proceeds) return heldLots
  // 以最少的股数达到目标金额，若一步跨过该金额，则少卖一个万分位。
  const target = BigInt(cents) * BigInt(scale)
  const stepPrice = BigInt(price)
  const lots = Number((target + stepPrice - 1n) / stepPrice)
  return valueOfLots(lots, price) > cents ? lots - 1 : lots
}
export function quoteTrade(stat, draft, quotes) {
  const { coin, side, lots, price } = draft
  if (!Number.isInteger(coin) || coin < 0 || coin >= quotes.length ||
      !['buy','sell'].includes(side) || !Number.isSafeInteger(lots) || lots <= 0) throw Error('交易参数无效')
  const q = quotes[coin]
  if (price !== q.price) throw Error('报价已变化，请刷新')
  const buy = side === 'buy'
  const { positions, start } = portfolio(stat, quotes)
  const held = positions[coin]
  if (!buy && lots > held.lots) throw Error('持仓不足')
  if (buy && lots % buyStep) throw Error('买入最多两位小数')
  if (buy && lots < minimumBuy(price)) throw Error('至少买入 ' + units(minimumBuy(price)) + ' 股，成交额须满 ¥1')
  // 扣款向上取分，入账向下取分。只有明确确认的整仓清理允许零到账。
  const amount = valueOfLots(lots, price)
  const dust = !buy && lots === held.lots && !amount
  if (dust && draft.clearDust !== true) throw Error('不足一分，请确认零到账清仓')
  if (!dust && draft.clearDust !== undefined) throw Error('清仓条件已变化')
  if (!amount && !dust) throw Error('卖出不足一分，请增加数量或选择全卖')
  if (!buy && lots < held.lots && !valueOfLots(held.lots - lots, price))
    throw Error('余仓不足一分，请减少卖出数量或选择全卖')
  const delta = buy ? -tradeAmount(lots, price, true) : amount
  const balance = safe((stat.经济 || legacyWallet).余额分 + delta)
  if (balance < 0) throw Error('余额不足')
  const remaining = safe(held.lots + (buy ? lots : -lots))
  safe(remaining * 20000)
  const cost = buy ? safe(held.cost - delta) : Number(BigInt(held.cost) * BigInt(remaining) / BigInt(held.lots))
  positions[coin] = { lots: remaining, cost }
  const day = stat.时空.累计天数
  const clock = stat.时空.当前时间
  return { kind: 'trade', delta, balance, minutes: 0,
    orders: [], items: [], trade: { day, clock, coin, name: q.name, side, price, lots, delta },
    position: positions[coin], coin, start }
}

export const inventoryStoryRules = '网购到期自动入库，当轮可交代到货，程序结算后下一轮起可使用或送出。未到期的订单仍在等待。'
const expectedArrivalStory = '只有正文因当前情节自然明确推进到相应到货日或时刻，且有合适的镜头，才在到期之后顺笔写到货。勿为了到货推进时间或中断场景。'
const arrivalStory = '用一两句旁白交代具体商品、数量和怎么到手，例如早晨门边已放着送到的包裹，也可简短回顾。合并同场到货。勿为交代来路替陈言取件、开门、拆用或送人，也别写他睡着时主动收货。略过派送流程，林微只知道她在情节中实际看到或听到的事。'

export function arrivalLabel({ dueDay, at }) {
  if (dueDay !== undefined) return '第' + dueDay + '天自动收入背包'
  // 已付款的旧订单继续按原先承诺的时间兑现。
  const clock = [Math.floor(at / 60) % 24, at % 60].map(n => String(n).padStart(2, '0')).join(':')
  return '第' + Math.floor(at / 1440) + '天 ' + clock + '自动收入背包'
}
export function inventoryText(wallet) {
  const book = wallet?.物品
  if (!book) return ''
  const list = field => products.flatMap(([name]) => book[field][name] ? [name + '×' + book[field][name]] : []).join('、') || '无'
  return '陈言持有：' + list('owned') + '。林微已收：' + list('given') + '。已消耗：' + list('used') +
    '。待收货：' + (book.pending.map(i => i.name + '×' + i.count + ' ' + arrivalLabel(i)).join('、') || '无')
}

export function inventoryArrivalContext(stat, previousTurn, gameTime) {
  const book = stat.经济?.物品
  const arrival = book?.arrival
  const text = []
  if (arrival?.turn === previousTurn) {
    const items = arrival.items.map(item => item.name + '×' + item.count + '（' + arrivalLabel(item) + '）').join('、')
    text.push(`【上轮已到货】截至第${arrival.day}天 ${arrival.clock}，陈言已收到${items}。以上一轮正文为准。已经交代怎么收到的直接接续，其余在本轮就近用旁白补一句，先交代来路再写玩家所要求的使用或赠送。`)
  }
  if (book?.pending.length) {
    text.push(`【待收货叙事条件】本轮从${gameTime}开始。上面的待收货清单是未来安排。${expectedArrivalStory}`)
  }
  return text.length ? '\n' + text.join('\n') + '\n' + arrivalStory : ''
}

export function giftQuote(stat, { product, count, note }) {
  if (!Number.isInteger(product) || product < 0 || product >= products.length ||
      !Number.isSafeInteger(count) || count < 1 || typeof note !== 'string' || note.length > 100) throw Error('赠送参数无效')
  const name = products[product][0]
  if (count > (stat.经济?.物品?.owned?.[name] || 0)) throw Error('可赠数量不足')
  if (!together(stat)) throw Error('请与林微当面赠送')
  return { kind:'gift', gift:{ name, count }, orders:[], delta:0, balance:stat.经济.余额分 }
}
function together(stat) {
  const t = stat.时空
  return !!t.主角位置 && t.主角位置 === t.林微位置 && (!t.林微在场状态 || t.林微在场状态 === '同处一室')
}
export function inventoryAfter(stat, receipt, day, clock, facts, story = '', togetherAtEnd = false, turn) {
  const old = stat.经济?.物品
  if (!old && !receipt?.shipments) return
  const book = { owned:{...old?.owned}, given:{...old?.given}, used:{...old?.used}, pending:[], feedback:[] }
  const arrived = []
  const now = day * 1440 + startMinute({ 时空:{当前时间:clock} })
  const gift = receipt?.gift
  const seen = new Set()
  let transferred = false
  for (const line of String(facts || '').split(/[；;\n]/)) {
    const [action, name, raw, proof] = line.trim().split('|').map(x => x.trim())
    const count = Number(raw)
    const giving = action === '收下'
    if (!products.some(([n]) => n === name) || seen.has(action + name) || !Number.isSafeInteger(count) ||
        count < 1 || !(book.owned[name] >= count) || !proof || proof.length < 2 || !story.includes(proof)) continue
    if (gift && (!giving || name !== gift.name || count > gift.count)) continue
    if (giving ? !together(stat) && !togetherAtEnd : action !== '消耗') continue
    seen.add(action + name)
    book.owned[name] -= count
    const target = giving ? book.given : book.used
    target[name] = safe((target[name] || 0) + count)
    if (giving) transferred = true
    book.feedback.push((giving ? '林微收下 ' : '已消耗 ') + name + ' × ' + count)
  }
  if (gift && !transferred) book.feedback.push('未确认收下，仍由你持有')
  if (receipt?.kind === 'shop') {
    const items = receipt.items.map(({ name, count }) => name + ' × ' + count).join('、')
    book.feedback.push('网购已下单 ' + items + ' · 实付 ' + yuan(-receipt.delta) + ' · 余额 ' + yuan(receipt.balance) + ' · ' + arrivalLabel(receipt.shipments[0]))
  }
  // 本轮结束才到货的物品从下一轮起可送。
  for (const item of [...(old?.pending || []), ...(receipt?.shipments || [])]) {
    const { name, count, dueDay, at } = item
    const pending = dueDay === undefined ? at > now : dueDay > day
    const batch = pending ? book.pending : arrived
    const same = batch.find(row => row.name === name && row.dueDay === dueDay && row.at === at)
    if (same) same.count = safe(same.count + count)
    else batch.push({ ...item })
    if (!pending) {
      book.owned[name] = safe((book.owned[name] || 0) + count)
      book.feedback.push('已自动收入背包 ' + name + ' × ' + count)
    }
  }
  // 只保存本轮实际入库的批次，重生成按前态重算，不从库存推断到货。
  if (arrived.length && Number.isSafeInteger(turn)) book.arrival = { turn, day, clock, items: arrived }
  return book
}
