// 纯函数。构建时同源嵌入右栏供预览，只有宿主 prepare 的结果能进入 tick。
export const economyAction = 'linwei-economy'
export const initialWallet = { 余额分: 50000, 今日收入分: 0, 今日完成单数: 0, 累计收入分: 0 }
export const products = [
  ['奶茶', 1800], ['草莓蛋糕', 6800], ['玫瑰花束', 9900], ['巧克力礼盒', 12800],
  ['专业画笔套装', 25800], ['香水', 39900], ['连衣裙', 59900], ['银质项链', 89900],
  ['数位板', 249900], ['新款手机', 599900],
]
export const yuan = cents => (cents < 0 ? '−¥' : '¥') + (Math.abs(cents) / 100).toFixed(2).replace(/\.00$/, '')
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
  const wallet = { ...(stat.经济 || initialWallet) }
  if (nextDay !== stat.时空.累计天数) {
    wallet.今日收入分 = 0
    wallet.今日完成单数 = 0
  }
  if (receipt) {
    wallet.余额分 += receipt.delta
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
  const balance = (stat.经济 || initialWallet).余额分 + delta
  const end = startMinute(stat) + minutes
  const endTime = [Math.floor(end / 60) % 24, end % 60].map(n => String(n).padStart(2, '0')).join(':')
  const endDay = stat.时空.累计天数 + Math.floor(end / 1440)
  return { kind, orders, items, minutes, delta, balance, endTime, endDay, destination: orders.at(-1)?.destination || '' }
}

export function prepareEconomy({ payload, state }) {
  const stat = state.variables?.stat_data
  if (!stat?.时空 || payload.turn !== state.turn || (payload.textVersion || null) !== (state.textVersion || null)
      || payload.clock !== stat.时空.当前时间 || payload.day !== stat.时空.累计天数
      || payload.balance !== (stat.经济 || initialWallet).余额分) throw Error('状态已变化，请刷新后重新选择')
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
    : items.map(i => i.name + ' ' + yuan(i.cents) + '×' + i.count).join('、') + '。实付' + yuan(-delta) + '，仅完成下单。'
  return { text, data: { economy: receipt }, prompt: '【陈言本轮交易，只读】' + detail + '余额' + yuan(balance) + '。由程序结算，不计算或修改经济变量。' }
}
