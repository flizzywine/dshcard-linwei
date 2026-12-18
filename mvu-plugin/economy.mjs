// 纯函数。构建时同源嵌入右栏供预览，只有宿主 prepare 的结果能进入 tick。
export const economyAction = 'linwei-economy'
// 没有经济字段的旧档继续沿用原来的起始资金。
export const legacyWallet = { 余额分: 50000 }
export const initialWallet = { 余额分: 50_000_000 }
const dayMilliseconds = 86_400_000
const calendarStartYear = 2023
const calendarStartMonth = 4 // UTC 月份从 0 开始。
const calendarStart = Date.UTC(calendarStartYear, calendarStartMonth, 8)
const paydayOfMonth = 10
export const monthlySalary = 1_500_000
export const gameCalendarStoryRule = '游戏第1天对应公历2023年5月8日周一，按公历月长和闰年计算，跨年继续累计天数。'
export const payrollStoryRules = gameCalendarStoryRule + '大公司每月10日自动给陈言发工资，周末照发，整笔1.5万元入可用余额，无税费和打卡条件。工资是私人信息，林微只知道陈言主动告知或当面展示的内容。'
const tradeBalancePath = '/stat_data/经济/余额分'
const tradeBookPath = '/stat_data/经济/交易'
const latestTradePath = tradeBookPath + '/records/0'
const tradeFields = ['name', 'side', 'price', 'lots', 'delta', 'coin']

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

function gameDate(day) {
  return new Date(calendarStart + (day - 1) * dayMilliseconds)
}

export function gameDateLabel(day) {
  const date = gameDate(day)
  return `${date.getUTCMonth() + 1}月${date.getUTCDate()}日 · 第${day}天`
}

function payrollMonth(date) {
  return (date.getUTCFullYear() - calendarStartYear) * 12 + date.getUTCMonth() - calendarStartMonth + 1
}

function paydaysThrough(day) {
  const date = gameDate(day)
  return payrollMonth(date) - (date.getUTCDate() < paydayOfMonth ? 1 : 0)
}

const payday = month => (Date.UTC(calendarStartYear, calendarStartMonth + month - 1, paydayOfMonth) - calendarStart) / dayMilliseconds + 1

function creditedPayday(credit, index) {
  const month = credit.firstMonth + index
  return credit.calendar === 'gregorian' ? payday(month) : (month - 1) * 30 + paydayOfMonth
}

function settledPayrollMonths(day, payroll) {
  const passed = paydaysThrough(Math.max(day, payroll?.throughDay ?? day))
  const credit = payroll?.lastCredit
  if (!credit || credit.calendar === 'gregorian') return passed
  // 旧到账仍对应原来的累计天数。如果该月已有一笔旧工资，跳过同月新的发薪日。
  const lastPaidDay = creditedPayday(credit, credit.count - 1)
  return Math.max(passed, payrollMonth(gameDate(lastPaidDay)))
}

export function settlePayroll(wallet, baselineDay, nextDay, turn) {
  // 游标随轮次存档回滚。首次结算从前态当天之后起算，跳过旧档中过去的发薪日。
  const previous = wallet.工资
  const throughDay = previous?.throughDay ?? baselineDay
  if (previous && nextDay <= throughDay) return
  const settled = settledPayrollMonths(baselineDay, previous)
  const due = paydaysThrough(nextDay)
  const count = due - settled
  wallet.工资 = { throughDay: nextDay, lastCredit: previous?.lastCredit ?? null }
  if (count <= 0) return
  wallet.余额分 = safe(wallet.余额分 + count * monthlySalary)
  wallet.工资.lastCredit = { turn, firstMonth: settled + 1, count, calendar: 'gregorian' }
}

export function projectPayroll(wallet, day) {
  const payroll = wallet?.工资
  return {
    nextDay: payday(settledPayrollMonths(day, payroll) + 1),
    credit: payroll?.lastCredit,
  }
}

export function creditedPaydays(credit) {
  return Array.from({ length: credit?.count ?? 0 }, (_, index) => creditedPayday(credit, index))
}

export function payrollCreditLabel(credit) {
  const first = gameDateLabel(creditedPayday(credit, 0))
  const span = credit.count === 1 ? first : first + ' 至 ' + gameDateLabel(creditedPayday(credit, credit.count - 1))
  return span + '工资已到账 ' + yuan(credit.count * monthlySalary)
}

export function payrollTurnContext(stat, previousTurn) {
  const { nextDay, credit } = projectPayroll(stat.经济, Number(stat.时空.累计天数) || 1)
  const latest = credit?.turn === previousTurn ? payrollCreditLabel(credit) + '。如眼下情节合适，可用一笔入账通知轻带过去的结果。' : ''
  return '【工资，只读】' + latest + '下次发薪为' + gameDateLabel(nextDay) + '。' +
    '到账由程序在推进日期时结算。写到发薪日可先略过，等账已结算再按实际入账承接。无须为了工资切场，不替陈言查看手机、查账或花钱。'
}

function startMinute(stat) {
  const [hour, minute] = stat.时空.当前时间.split(':').map(Number)
  return hour * 60 + minute
}
export function walletAfter(stat, receipt) {
  // 旧档的经济字段原样保留，已计入的余额继续使用。
  const wallet = { ...(stat.经济 || legacyWallet) }
  if (receipt?.kind === 'shop' || receipt?.kind === 'trade') {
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
  }
  return wallet
}

export function quoteEconomy(stat, draft) {
  const { kind, quantities } = draft
  if (kind !== 'shop') throw Error('此操作已不可用，请刷新页面')
  if (!Array.isArray(quantities) || quantities.length !== products.length ||
      !products.every((_, i) => Number.isInteger(quantities[i]) && quantities[i] >= 0 && quantities[i] <= 99))
    throw Error('商品数量无效')
  const items = products.map(([name, cents], i) => ({ name, cents, count: quantities[i] })).filter(item => item.count)
  const delta = items.reduce((sum, item) => sum - item.cents * item.count, 0)
  const balance = (stat.经济 || legacyWallet).余额分 + delta
  const shipments = items.map(({ name, count }) => ({ name, count, dueDay: stat.时空.累计天数 + 1 }))
  return { kind, items, delta, balance, shipments }
}

export function prepareEconomy({ payload, state }) {
  if (!['shop', 'gift'].includes(payload?.kind)) throw Error('此操作已不可用，请刷新页面')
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
  const receipt = quoteEconomy(stat, payload)
  const { items, delta, balance } = receipt
  if (!delta || !Number.isSafeInteger(balance)) throw Error('请先选择商品')
  if (balance < 0) throw Error('余额不足')
  const list = items.map(i => i.name + '×' + i.count).join('、')
  const text = '我在网上下单买了' + list + '，确认付款。'
  const detail = items.map(i => i.name + ' ' + yuan(i.cents) + '×' + i.count).join('、') + '。实付' + yuan(-delta) +
      '，订单待收货，' + arrivalLabel(receipt.shipments[0]) + '。只提交购物单时，简短写完下单即可。' +
      '同轮还有对白或动作时，照常承接当前场景。订单、商品、价格和余额都是陈言的私人信息，除非他主动告知或出示，林微不知情。'
      + inventoryStoryRules + expectedArrivalStory + arrivalStory
  return { text, data: { economy: receipt }, prompt: '【陈言本轮网购，只读】' + detail + '付款后余额' + yuan(balance) + '。由程序结算，不计算或修改经济变量。' }
}

const units = n => String(n / 10000)
const safe = n => {
  if (!Number.isSafeInteger(n)) throw Error('数值超出范围')
  return n
}
export const inventoryStoryRules = '网购到期自动入库，当轮可交代到货，程序结算后下一轮起可使用或送出。未到期的订单仍在等待。'
const expectedArrivalStory = '只有正文因当前情节自然明确推进到相应到货日或时刻，且有合适的镜头，才在到期之后顺笔写到货。勿为了到货推进时间或中断场景。'
const arrivalStory = '用一两句旁白交代具体商品、数量和怎么到手，例如早晨门边已放着送到的包裹，也可简短回顾。合并同场到货。勿为交代来路替陈言取件、开门、拆用或送人，也别写他睡着时主动收货。略过派送流程，林微只知道她在情节中实际看到或听到的事。'

export function arrivalLabel({ dueDay, at }) {
  if (dueDay !== undefined) return gameDateLabel(dueDay) + '自动收入背包'
  // 已付款的旧订单继续按原先承诺的时间兑现。
  const clock = [Math.floor(at / 60) % 24, at % 60].map(n => String(n).padStart(2, '0')).join(':')
  return gameDateLabel(Math.floor(at / 1440)) + ' ' + clock + '自动收入背包'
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
    text.push(`【上轮已到货】截至${gameDateLabel(arrival.day)} ${arrival.clock}，陈言已收到${items}。以上一轮正文为准。已经交代怎么收到的直接接续，其余在本轮就近用旁白补一句，先交代来路再写玩家所要求的使用或赠送。`)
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
  return { kind:'gift', gift:{ name, count }, delta:0, balance:stat.经济.余额分 }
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
    book.feedback.push('网购已下单 ' + items + ' · 实付 ' + yuan(-receipt.delta) + ' · 付款后余额 ' + yuan(receipt.balance) + ' · ' + arrivalLabel(receipt.shipments[0]))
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
