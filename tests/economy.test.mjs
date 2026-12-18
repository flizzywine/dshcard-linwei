import { market, marketSeed } from '../mvu-plugin/market.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { buildMvuCard, initialVariables } from '../mvu/card-source.mjs'
import { createLinweiMvuController } from '../mvu-plugin/controller.mjs'
import { minimumBuy, buyPortion, sellForAmount, deliveryBatch, inventoryAfter, legacyWallet, prepareEconomy, products, quoteEconomy, walletAfter, portfolio, quoteTrade, scale, valueOfLots, summarizeTradeReceipt, tradeReceiptPaths } from '../mvu-plugin/economy.mjs'
import { makeBaseline, loadDshTavernDomainModules, resolveDshTavernDomainModule } from './helpers.mjs'

function makeLegacyBaseline(overrides = {}) {
  return makeBaseline({ ...overrides, 经济: { ...legacyWallet, ...overrides.经济 } })
}

const shop = (id, count = 1) => ({ kind: 'shop', quantities: products.map((_, i) => i === id ? count : 0) })
const ride = (hours, ...ids) => ({ kind: 'delivery', hours, ids })

test('卖出按到账分换算，跨过目标时向下取量，输入全仓金额时保留全部万分位', () => {
  assert.equal(sellForAmount(100, 289, 367085), 3461)
  assert.equal(valueOfLots(3461, 289), 100)
  assert.equal(sellForAmount(5, 15100, 100), 3)
  assert.equal(valueOfLots(3, 15100), 4)
  assert.equal(sellForAmount(10608, 289, 367085), 367085)
  assert.throws(() => sellForAmount(10609, 289, 367085), /超过可卖金额/)
})

test('成交摘要使用当前楼层已结算记录，折叠索引移位，保留其他变量', () => {
  const book = '/stat_data/经济/交易'
  const balance = '/stat_data/经济/余额分'
  const position = book + '/positions/2'
  const record = book + '/records/0'
  const trade = { coin:2, name:'星海科技', side:'sell', price:2046, lots:121900, delta:24940 }
  const values = Object.fromEntries(Object.entries(trade).map(([field, value]) => [record + '/' + field, value]))
  values[balance] = 49950
  values[position + '/lots'] = 0
  const changes = [
    { path: balance, before:'25010', after:'49950' },
    { path: position + '/cost', before:'24990', after:'0' },
    { path: record + '/side', before:'buy', after:'sell' },
    { path: book + '/records/1', after:'{"name":"星海科技","side":"buy"}', operation:'insert' },
    { path:'/stat_data/时空/当前时间', before:'11:36', after:'11:38' },
  ]
  assert.deepEqual(tradeReceiptPaths({ data:{ economy:{ kind:'trade', coin:2 } } }).sort(), Object.keys(values).sort())
  assert.deepEqual(tradeReceiptPaths({ data:{ economy:{ kind:'shop' } } }), [])
  assert.equal(summarizeTradeReceipt({ changes }), null)
  assert.deepEqual(summarizeTradeReceipt({ changes, playerAction:{ name:'linwei-economy', values } }), {
    text:'卖出星海科技 12.19 股 · 每股 20.46 元 · 到账 249.40 元 · 余额 499.50 元 · 已清仓 · 本次盈亏 −0.50 元',
    coveredPaths:[changes[1].path, changes[2].path, changes[3].path, balance],
  })
  const first = { path:book, operation:'insert', after:JSON.stringify({
    records:[{ ...trade, side:'buy', price:2050, delta:-24990 }], positions:{ 2:{ lots:121900, cost:24990 } },
  }) }
  assert.match(summarizeTradeReceipt({ changes:[first] }).text, /^买入星海科技 12\.19 股 · 每股 20\.50 元 · 实付 249\.90 元 · 持仓 12\.19 股$/)
})
function prepare(stat, draft) {
  const state = { variables: { stat_data: stat }, turn: 2, textVersion: 'abc' }
  return prepareEconomy({ state, payload: {
    turn: 2, textVersion: 'abc', day: stat.时空.累计天数, clock: stat.时空.当前时间,
    balance: (stat.经济 || legacyWallet).余额分, ...draft,
  } })
}
function tick(baseline, playerAction, storyText = '') {
  return createLinweiMvuController().tick({
    baseline, state: structuredClone(baseline), playerAction, storyText, seededRandom: () => ({ pick: list => list[0] }),
    llmOperations: [{ op: 'replace', path: '/时空/本轮经过分钟', value: 111 }],
  })
}

test('网购按固定单价复算，拒绝超支、非法数量和过期前态，重复处理同轮保持同一结果', () => {
  const stat = makeLegacyBaseline()
  assert.deepEqual(products.map(p => p[1] / 100), [18, 68, 99, 128, 258, 399, 599, 899, 2499, 5999])
  const action = prepare(stat, { ...shop(4), delta: 500000, price: 0 })
  assert.match(action.prompt, /专业画笔套装.*余额¥242/)
  assert.equal(tick(stat, action).set['/经济'].余额分, 24200)
  assert.equal(tick(stat, action).set['/时空/当前时间'], stat.时空.当前时间)
  assert.deepEqual(tick(stat, action), tick(stat, action))
  assert.deepEqual(stat.经济, legacyWallet)
  assert.equal(quoteEconomy(stat, shop(0, 2)).balance, 46400)
  for (const invalid of [shop(6), shop(1, -1), shop(0, 0.5), shop(0, 0),
    { ...shop(4), textVersion: 'stale' }, { ...shop(4), balance: 99999 },
    ride(3), ride(1, 0), ride(0, 0, 0), ride(0, 9)]) assert.throws(() => prepare(stat, invalid))
})

test('伪造正文不结算，宿主分类覆盖经济子路径，旧局首次购买由 tick 添加缺失根键', async () => {
  const stat = makeLegacyBaseline()
  const ctrl = createLinweiMvuController()
  const { isCodeOwnedPath } = await loadDshTavernDomainModules()
  assert.equal(isCodeOwnedPath(ctrl.classification, '/经济/余额分'), true)
  delete stat.经济
  const action = prepare(stat, shop(4))
  assert.deepEqual(tick(stat, null, action.text + action.prompt).operations[0].value, legacyWallet)
  assert.deepEqual(tick(stat, action).operations[0], { op: 'add', path: '/经济', value: { ...legacyWallet, 余额分: 24200, 物品:{ owned:{}, given:{}, used:{}, feedback:['网购已下单 专业画笔套装 × 1 · 实付 ¥258 · 余额 ¥242 · 第2天自动收入背包'], pending:[{ name:'专业画笔套装', count:1, dueDay:2 }] } } })
})

test('同批三单固定、峰时加价、手选与批量互斥，后台提议的 111 分钟不重复叠加', () => {
  const stat = makeLegacyBaseline()
  assert.deepEqual(deliveryBatch(stat), deliveryBatch(structuredClone(stat)))
  assert.equal(deliveryBatch(stat).length, 3)
  for (const [clock, peak] of [['10:59', false], ['11:00', true], ['14:00', false], ['17:00', true], ['20:00', false]]) {
    const order = deliveryBatch(makeLegacyBaseline({ 时空: { 当前时间: clock } }))[0]
    assert.equal(order.cents, 400 + 15 * order.km10 + (peak ? 300 : 0))
  }
  for (const draft of [ride(0, 2), ride(0, 0, 2), ride(1), ride(2), ride(4)]) {
    const action = prepare(stat, draft)
    const quote = action.data.economy
    const { set } = tick(stat, action)
    assert.equal(set['/经济'].今日完成单数, draft.hours * 3 || draft.ids.length)
    assert.equal(set['/经济'].余额分, 50000 + quote.orders.reduce((n, o) => n + o.cents, 0))
    assert.equal(set['/时空/主角位置'], quote.orders.at(-1).destination)
    assert.equal(set['/时空/当前时间'], quote.endTime)
    if (draft.hours) assert.equal(quote.minutes, draft.hours * 60)
  }
})

test('按每单送达日归账，普通跨日也清零今日值，累计收入和余额保留', () => {
  const stat = makeLegacyBaseline({ 时空: { 当前时间: '23:20' }, 经济: { 今日完成单数: 5, 今日收入分: 1000, 累计收入分: 3000 } })
  const action = prepare(stat, ride(1))
  const { orders, delta } = action.data.economy
  const { set } = tick(stat, action)
  assert.equal(set['/时空/当前时间'], '00:20')
  assert.equal(set['/时空/累计天数'], 2)
  assert.deepEqual(set['/经济'], { 余额分: 50000 + delta, 今日收入分: delta - orders[0].cents, 今日完成单数: 2, 累计收入分: 3000 + delta })
  assert.deepEqual(walletAfter(stat, null, 2), { ...legacyWallet, 累计收入分: 3000 })
})


test('五股行情只依赖存档种子与时刻，跨年直达，历史止于报价，分叉沿用源种子', async () => {
  const data = {}
  const store = { readGameData: async () => data, flushGameData: async () => {} }
  const seed = await marketSeed(store, 'source')
  assert.equal(await marketSeed(store, 'fork'), seed)
  const stat = makeLegacyBaseline()
  const quotes = market(stat, seed, true)
  assert.deepEqual(quotes.map(q => q.name), ['安泰银行', '鲜味食品', '星海科技', '云端智能', '金鼎传媒'])
  assert.deepEqual(quotes.map(q => q.legacyName), ['浅湾', '青轨', '灯屿', '暮潮', '跳糖'])
  assert.ok(quotes.every(q => q.profile))
  assert.notDeepEqual(quotes, market(stat, seed+1, true))
  for (const q of quotes) {
    assert.equal(q.series.length, 3)
    for (const line of q.series) assert.equal(line.at(-1), q.price)
  }
  const later = market(makeLegacyBaseline({ 时空: { 累计天数: 1000000, 当前时间:'00:00' } }), seed)
  assert.ok(later.every(q => q.price === q.open && q.price > 0))
  assert.deepEqual(market({ ...stat, turn: 900, 经济: null }, seed, true), quotes)
})

test('旧局交易锁价，拒绝过期、超支、超卖、非定点和零分订单，重生成从前态重放', () => {
  const stat = makeLegacyBaseline({ 时空: { 当前时间:'23:59' } })
  delete stat.经济
  const quotes = [{ name:'金鼎传媒', price:289, open:300 }]
  const payload = { turn:3, textVersion:'v', day:1, clock:'23:59', balance:50000,
    kind:'trade', side:'buy', coin:0, price:289, lots:734100 }
  const prepare = patch => prepareEconomy({ payload:{ ...payload,...patch }, quotes,
    state:{ turn:3, textVersion:'v', variables:{ stat_data:stat } } })
  for (const patch of [{ delta:9999 },{ price:288 },{ coin:5 },{ side:'sell' },{ side:'short' },{ lots:1 },
    { lots:0 },{ lots:-1 },{ lots:2.2 },{ lots:1e10 },{ lots:'123' },{ textVersion:'x' }])
    assert.throws(() => prepare(patch))
  const action = prepare({})
  assert.equal(action.text, '我以每股¥2.89买入73.41股金鼎传媒。')
  assert.match(action.prompt, /成交股数 73\.41 股，每股成交价 ¥2\.89/)
  assert.match(action.prompt, /实付 ¥212\.16，账户现金 ¥500 → ¥287\.84/)
  assert.match(action.prompt, /第1天 23:59即时成交，交易本身不耗时。持有时长未提供/)
  assert.match(action.prompt, /市场全天交易，本单手续费为零/)
  assert.doesNotMatch(action.prompt, /模拟|虚构|游戏|钱包|币|枚/)
  assert.equal(action.data.economy.trade.coin, 0)
  const result = tick(stat, action)
  assert.deepEqual(tick(stat, action), result)
  assert.equal(result.set['/时空/当前时间'], '23:59')
  assert.equal(result.set['/时空/累计天数'], undefined)
  const wallet = result.operations[0].value
  assert.equal(wallet.余额分, 28784)
  const next = makeLegacyBaseline({ 时空:{ 当前时间:'00:04', 累计天数:2 } })
  next.经济 = wallet
  const current = [{ name:'金鼎传媒', price:327, open:310 }]
  const sale = quoteTrade(next, { ...payload, price:327, side:'sell', lots:367084 }, current)
  const after = walletAfter(next, sale, 2)
  assert.equal(after.余额分, 40787)
  assert.deepEqual(after.交易.positions[0], { lots:367016, cost:10607 })
  assert.equal(wallet.交易.records.length, 1)
  const pnl = portfolio({ ...next, 经济:after }, current)
  assert.equal(pnl.today, pnl.value + sale.delta - Math.floor(734100 * 310 / scale))
  assert.equal(pnl.profit, pnl.value + after.余额分 - 50000)
})

test('同价往返及拆单不增加现金，清仓归零', () => {
  for (const price of [111, 289, 12001]) {
    const stat = makeLegacyBaseline()
    const quotes = [{ name:'测试', price, open:price }]
    for (const [side,lots] of [['buy',10000],['sell',1000],['sell',9000]]) {
      const order = quoteTrade(stat, { coin:0, side, price, lots }, quotes)
      stat.经济 = walletAfter(stat, order, 1)
    }
    assert.ok(stat.经济.余额分 <= 50000)
    assert.deepEqual(stat.经济.交易.positions[0], { lots:0, cost:0 })
  }
})

test('按未取整金额检查一元，比例和全部按步长向下取整', () => {
  for (const price of [1, 100, 303, 606, 9999, 10000, 12001]) {
    const min = minimumBuy(price)
    assert.ok(min >= 100 && min % 100 === 0 && min * price >= 100 * scale)
    assert.ok((min - 100) * price < 100 * scale)
    for (const balance of [0, 99, 100, 50000, 50_000_000]) for (const part of [1,2,3,4]) {
      const qty = buyPortion(balance, price, part)
      const budget = balance * part * scale / 4
      assert.ok(qty % 100 === 0 && qty * price <= budget && (qty + 100) * price > budget)
    }
  }
  const order = lots => quoteTrade(makeLegacyBaseline(), { coin:0, side:'buy', price:303, lots }, [{price:303,open:303}])
  assert.throws(() => order(3300), /至少买入/) // ¥0.9999
  assert.throws(() => order(3401), /两位/)
  assert.equal(order(3400).delta, -104)
})

test('新局从五十万元按比例买入，成交提示和程序账本共用大金额', () => {
  const stat = makeBaseline()
  const price = 12001
  const lots = buyPortion(stat.经济.余额分, price, 1)
  const action = prepareEconomy({
    payload: { kind:'trade', coin:0, side:'buy', lots, price, turn:2, textVersion:'abc',
      day:1, clock:'12:00', balance:stat.经济.余额分 },
    state: { turn:2, textVersion:'abc', variables:{ stat_data:stat } },
    quotes: [{ name:'安泰银行', price, open:price }],
  })
  assert.equal(action.data.economy.delta, -12_499_882)
  assert.match(action.prompt, /实付 ¥124,998\.82，账户现金 ¥500,000 → ¥375,001\.18/)
  assert.match(action.prompt, /部分资金买入不要写成全仓/)
  assert.equal(tick(stat, action).set['/经济'].余额分, 37_500_118)
})

test('热更新旧档保留未结算的原始资金和真实持仓历史', async () => {
  const { migrateCardSnapshots } = await import(pathToFileURL(resolveDshTavernDomainModule('live-card-update.js')))
  const stat = makeLegacyBaseline()
  stat.经济 = { ...stat.经济, 余额分:28784, 交易: {
    positions:{ 0:{ lots:734169, cost:21218 } },
    records:[{ name:'跳糖', side:'buy', lots:734169 }],
  } }
  const savedWallet = structuredClone(stat.经济)
  const beforeWallet = makeLegacyBaseline()
  delete beforeWallet.经济
  const chat = { variables:{ stat_data:stat, schema:{} },
    messages:[{ variables:[{ stat_data:beforeWallet, schema:{} }] }] }
  migrateCardSnapshots(chat, initialVariables, buildMvuCard().data.extensions.dsh_tavern.stateMigrations)
  assert.deepEqual(chat.variables.stat_data.经济, savedWallet)
  assert.deepEqual(chat.messages[0].variables[0].stat_data.经济, legacyWallet)
})

test('历史四位成交按凭据重放，拒绝制造尾仓，零到账仅允许主动整仓清理，回退保留原仓', () => {
  const stat = makeLegacyBaseline()
  const position = { lots:734169, cost:21218 }
  const receipt = { kind:'trade', coin:0, start:0, delta:-21218, orders:[], position,
    trade:{ day:1, clock:'11:35', price:289, lots:734169, side:'buy', name:'跳糖', delta:-21218 },
    endDay:1, endTime:'11:40' }
  const replay = () => tick(stat,{data:{economy:receipt}}).set['/经济']
  const wallet = replay()
  assert.deepEqual(wallet.交易.positions[0],position)
  const quotes = [{ name:'金鼎传媒', price:330, open:330 }]
  const baseline = makeLegacyBaseline()
  baseline.经济 = wallet
  const sell = (lots, extra={}) => prepareEconomy({ quotes, state:{ turn:2, variables:{stat_data:baseline} },
    payload:{kind:'trade',side:'sell',price:330,coin:0,lots,turn:2,day:1,clock:baseline.时空.当前时间,balance:28782,...extra} })
  assert.throws(() => sell(734168), /余仓/)
  assert.throws(() => sell(1), /卖出不足/)
  assert.equal(sell(734169).data.economy.delta, 24227)
  assert.throws(() => sell(734169,{clearDust:true}))
  assert.deepEqual(replay(),wallet)
  baseline.经济 = structuredClone(wallet)
  baseline.经济.交易.positions[0] = {lots:30,cost:1}
  const before = structuredClone(baseline)
  assert.throws(() => sell(30), /确认/)
  assert.throws(() => sell(29,{clearDust:true}))
  const clear = sell(30,{clearDust:true})
  assert.match(clear.prompt,/到账 ¥0/)
  assert.match(clear.prompt,/成交后持有 0 股，已清仓。/)
  assert.match(clear.prompt,/本次卖出已实现亏损 ¥0\.01/)
  assert.match(clear.prompt,/即时成交，交易本身不耗时。持有时长未提供/)
  const after = tick(baseline,clear).set['/经济']
  assert.equal(after.余额分,28782)
  assert.deepEqual(after.交易.positions[0],{lots:0,cost:0})
  assert.deepEqual(tick(baseline,clear).set['/经济'],after)
  assert.deepEqual(baseline,before)
})

test('途中在咖啡馆进店认出交谈可达成任务，仅经过或微信不计', () => {
  const stat = makeLegacyBaseline({时空:{主角位置:'公司',林微位置:'街角咖啡馆'}})
  const key = '/关系/当前阶段任务/咖啡馆偶遇或约会'
  const delivery = prepare(stat,ride(4))
  for (const story of ['经过咖啡馆，没进去。','林微坐在咖啡馆，给你发微信。','路过咖啡馆，只在门口停了停。'])
    assert.equal(tick(stat,delivery,story).set[key],undefined)
  const scene = '踏板车停在街角咖啡馆门口。\n推门进去，林微坐在那儿。她的视线移回你脸上，愣了两秒。“陈言？”'
  assert.equal(tick(stat,delivery,scene).set[key],true)
  assert.equal(tick(stat,delivery,'想象'+scene).set[key],undefined)
})

test('混单跨入次日统一入库，待收货不能送，重生成不多扣，拒收不转移', () => {
  const stat = makeLegacyBaseline({时空:{当前时间:'23:45',主角位置:'客厅画架',林微位置:'客厅画架'}})
  const cart = shop(0,2)
  cart.quantities[4] = 1
  const order = { ...prepare(stat,cart), message:'我继续整理客厅。' }
  assert.match(order.prompt,/第2天自动收入背包/)
  const advance = (baseline, playerAction, minutes, facts='', storyText='') => {
    const state = {...structuredClone(baseline),物品去向:facts}
    const {set} = createLinweiMvuController().tick({baseline,state,playerAction,storyText,
      llmOperations:[{op:'replace',path:'/时空/本轮经过分钟',value:minutes},{op:'replace',path:'/物品去向',value:facts}],seededRandom:()=>({pick:a=>a[0]})})
    return {...baseline,经济:set['/经济'],时空:{...baseline.时空,当前时间:set['/时空/当前时间'],累计天数:set['/时空/累计天数'] || baseline.时空.累计天数}}
  }
  const paid = advance(stat,order,14)
  assert.equal(paid.经济.余额分,20600)
  const gift = {kind:'gift',product:0,count:1,note:'尝尝？'}
  assert.throws(()=>prepare(paid,gift))
  const ready = advance(paid,null,1)
  assert.deepEqual(ready.经济.物品.owned,{奶茶:2,专业画笔套装:1})
  assert.equal(ready.经济.物品.pending.length,0)
  assert.equal(ready.时空.当前时间,'00:00')
  const skipped = advance(paid,null,2880)
  assert.equal(skipped.时空.累计天数,3)
  assert.deepEqual(skipped.经济.物品.owned,ready.经济.物品.owned)
  assert.deepEqual(advance(skipped,null,1).经济.物品.owned,ready.经济.物品.owned)
  for (const patch of [{count:0},{count:3},{count:1.5},{product:3},{product:10},{note:'a'.repeat(101)}])
    assert.throws(()=>prepare(ready,{...gift,...patch}))
  assert.throws(()=>prepare({...ready,时空:{...ready.时空,林微位置:'公司'}},gift))
  const action = prepare(ready,gift)
  const facts = '收下|奶茶|1|接过奶茶'
  const accept = () => advance(ready,action,1,facts+'；'+facts,'林微接过奶茶。')
  for (const denied of [advance(ready,action,1,facts,'她摆手拒绝。'),advance(ready,action,1),
    advance(ready,action,1,'收下|奶茶|2|接过奶茶','接过奶茶')])
    assert.equal(denied.经济.物品.owned.奶茶,2)
  const accepted = accept()
  assert.deepEqual(accepted,accept())
  assert.equal(accepted.经济.物品.owned.奶茶,1)
  assert.equal(accepted.经济.物品.given.奶茶,1)
  assert.equal(ready.经济.物品.owned.奶茶,2)
  const later = advance(accepted,null,1440,'消耗|奶茶|1|喝掉奶茶','我喝掉奶茶')
  assert.deepEqual(later.经济.物品.owned,{奶茶:0,专业画笔套装:1})
  assert.throws(()=>prepare(later,gift))
  assert.equal(later.经济.余额分,20600)
})

test('旧档已有的持有、消耗、赠送和已付未收货记录继续有效', () => {
  const stat = makeLegacyBaseline()
  stat.经济.物品 = {
    owned:{奶茶:1}, given:{草莓蛋糕:1}, used:{奶茶:2},
    pending:[{name:'奶茶',count:2,at:2190}],
  }
  const before = inventoryAfter(stat,null,1,'12:29')
  assert.deepEqual(before.pending,stat.经济.物品.pending)
  const arrived = inventoryAfter(stat,null,1,'12:30')
  assert.deepEqual(arrived.owned,{奶茶:3})
  assert.deepEqual(arrived.given,stat.经济.物品.given)
  assert.deepEqual(arrived.used,stat.经济.物品.used)
  assert.deepEqual(arrived.pending,[])
})

test('同轮自用与赠送按件核销，不重放上轮语义，也不清空本轮有效提议触发宿主拒绝', () => {
  const stat = makeLegacyBaseline({时空:{主角位置:'客厅画架',林微位置:'客厅画架'}})
  stat.经济.物品 = {owned:{奶茶:2},given:{},used:{},pending:[]}
  const facts = '消耗|奶茶|1|喝完一杯；收下|奶茶|1|接过另一杯'
  const storyText = '我喝完一杯，林微接过另一杯。'
  const run = llmOperations => createLinweiMvuController().tick({
    baseline:stat, state:{...structuredClone(stat),物品去向:facts},turn:9,storyText,llmOperations,
    seededRandom:()=>({pick:a=>a[0]})
  }).set
  const result = run([{op:'replace',path:'/stat_data/物品去向',value:facts}])
  assert.equal(result['/物品去向'],'已处理第9轮')
  assert.deepEqual(result['/经济'].物品.owned,{奶茶:0})
  assert.deepEqual(result['/经济'].物品.given,{奶茶:1})
  assert.deepEqual(result['/经济'].物品.used,{奶茶:1})
  assert.deepEqual(run([])['/经济'].物品.owned,{奶茶:2})
})

test('同轮走到林微身边后当面收下才核销，仍分处两地时不核销', () => {
  const baseline = makeLegacyBaseline({时空:{主角位置:'陈言卧室',林微位置:'客厅画架',林微在场状态:'各自独处'}})
  baseline.经济.物品 = {owned:{专业画笔套装:1},given:{},used:{},pending:[]}
  const storyText = '我走到画架边把画笔递给林微。她伸手接过画笔。'
  const llmOperations = [{op:'replace',path:'/物品去向',value:'收下|专业画笔套装|1|她伸手接过画笔'}]
  const run = hero => {
    const state = structuredClone(baseline)
    state.时空.主角位置 = hero
    return createLinweiMvuController().tick({baseline,state,storyText,llmOperations}).set['/经济'].物品
  }
  assert.deepEqual(run('客厅画架').given,{专业画笔套装:1})
  assert.deepEqual(run('陈言卧室').owned,{专业画笔套装:1})
})
