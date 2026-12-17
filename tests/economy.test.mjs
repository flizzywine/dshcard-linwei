import { market, marketSeed } from '../mvu-plugin/market.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createLinweiMvuController } from '../mvu-plugin/controller.mjs'
import { deliveryBatch, initialWallet, prepareEconomy, products, quoteEconomy, walletAfter, portfolio, quoteTrade, scale } from '../mvu-plugin/economy.mjs'
import { makeBaseline, loadDshTavernDomainModules } from './helpers.mjs'

const shop = (id, count = 1) => ({ kind: 'shop', quantities: products.map((_, i) => i === id ? count : 0) })
const ride = (hours, ...ids) => ({ kind: 'delivery', hours, ids })
function prepare(stat, draft) {
  const state = { variables: { stat_data: stat }, turn: 2, textVersion: 'abc' }
  return prepareEconomy({ state, payload: {
    turn: 2, textVersion: 'abc', day: stat.时空.累计天数, clock: stat.时空.当前时间,
    balance: (stat.经济 || initialWallet).余额分, ...draft,
  } })
}
function tick(baseline, playerAction, storyText = '') {
  return createLinweiMvuController().tick({
    baseline, state: structuredClone(baseline), playerAction, storyText, seededRandom: () => ({ pick: list => list[0] }),
    llmOperations: [{ op: 'replace', path: '/时空/本轮经过分钟', value: 111 }],
  })
}

test('网购按固定单价复算，拒绝超支、非法数量和过期前态，重复处理同轮保持同一结果', () => {
  const stat = makeBaseline()
  assert.deepEqual(products.map(p => p[1] / 100), [18, 68, 99, 128, 258, 399, 599, 899, 2499, 5999])
  const action = prepare(stat, { ...shop(4), delta: 500000, price: 0 })
  assert.match(action.prompt, /专业画笔套装.*余额¥242/)
  assert.equal(tick(stat, action).set['/经济'].余额分, 24200)
  assert.deepEqual(tick(stat, action), tick(stat, action))
  assert.deepEqual(stat.经济, initialWallet)
  assert.equal(quoteEconomy(stat, shop(0, 2)).balance, 46400)
  for (const invalid of [shop(6), shop(1, -1), shop(0, 0.5), shop(0, 0),
    { ...shop(4), textVersion: 'stale' }, { ...shop(4), balance: 99999 },
    ride(3), ride(1, 0), ride(0, 0, 0), ride(0, 9)]) assert.throws(() => prepare(stat, invalid))
})

test('伪造正文不结算，宿主分类覆盖经济子路径，旧局首次购买由 tick 添加缺失根键', async () => {
  const stat = makeBaseline()
  const ctrl = createLinweiMvuController()
  const { isCodeOwnedPath } = await loadDshTavernDomainModules()
  assert.equal(isCodeOwnedPath(ctrl.classification, '/经济/余额分'), true)
  delete stat.经济
  const action = prepare(stat, shop(4))
  assert.deepEqual(tick(stat, null, action.text + action.prompt).operations[0].value, initialWallet)
  assert.deepEqual(tick(stat, action).operations[0], { op: 'add', path: '/经济', value: { ...initialWallet, 余额分: 24200 } })
})

test('同批三单固定、峰时加价、手选与批量互斥，后台提议的 111 分钟不重复叠加', () => {
  const stat = makeBaseline()
  assert.deepEqual(deliveryBatch(stat), deliveryBatch(structuredClone(stat)))
  assert.equal(deliveryBatch(stat).length, 3)
  for (const [clock, peak] of [['10:59', false], ['11:00', true], ['14:00', false], ['17:00', true], ['20:00', false]]) {
    const order = deliveryBatch(makeBaseline({ 时空: { 当前时间: clock } }))[0]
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
  const stat = makeBaseline({ 时空: { 当前时间: '23:20' }, 经济: { 今日完成单数: 5, 今日收入分: 1000, 累计收入分: 3000 } })
  const action = prepare(stat, ride(1))
  const { orders, delta } = action.data.economy
  const { set } = tick(stat, action)
  assert.equal(set['/时空/当前时间'], '00:20')
  assert.equal(set['/时空/累计天数'], 2)
  assert.deepEqual(set['/经济'], { 余额分: 50000 + delta, 今日收入分: delta - orders[0].cents, 今日完成单数: 2, 累计收入分: 3000 + delta })
  assert.deepEqual(walletAfter(stat, null, 2), { ...initialWallet, 累计收入分: 3000 })
})


test('五币行情只依赖存档种子与时刻，跨年直达，历史止于报价，分叉沿用源种子', async () => {
  const data = {}
  const store = { readGameData: async () => data, flushGameData: async () => {} }
  const seed = await marketSeed(store, 'source')
  assert.equal(await marketSeed(store, 'fork'), seed)
  const stat = makeBaseline()
  const quotes = market(stat, seed, true)
  assert.equal(quotes.length, 5)
  assert.notDeepEqual(quotes, market(stat, seed+1, true))
  for (const q of quotes) {
    assert.equal(q.series.length, 3)
    for (const line of q.series) assert.equal(line.at(-1), q.price)
  }
  const later = market(makeBaseline({ 时空: { 累计天数: 1000000, 当前时间:'00:00' } }), seed)
  assert.ok(later.every(q => q.price === q.open && q.price > 0))
  assert.deepEqual(market({ ...stat, turn: 900, 经济: null }, seed, true), quotes)
})

test('旧局交易锁价，拒绝过期、超支、超卖、非定点和零分订单，重生成从前态重放', () => {
  const stat = makeBaseline({ 时空: { 当前时间:'23:59' } })
  delete stat.经济
  const quotes = [{ name:'跳糖', price:289, open:300 }]
  const payload = { turn:3, textVersion:'v', day:1, clock:'23:59', balance:50000,
    kind:'trade', side:'buy', coin:0, price:289, lots:734169 }
  const prepare = patch => prepareEconomy({ payload:{ ...payload,...patch }, quotes,
    state:{ turn:3, textVersion:'v', variables:{ stat_data:stat } } })
  for (const patch of [{ delta:9999 },{ price:288 },{ coin:5 },{ side:'sell' },{ side:'short' },{ lots:1 },
    { lots:0 },{ lots:-1 },{ lots:2.2 },{ lots:1e10 },{ lots:'123' },{ textVersion:'x' }])
    assert.throws(() => prepare(patch))
  const action = prepare({})
  const result = tick(stat, action)
  assert.deepEqual(tick(stat, action), result)
  assert.equal(result.set['/时空/当前时间'], '00:04')
  assert.equal(result.set['/时空/累计天数'], 2)
  const wallet = result.operations[0].value
  assert.equal(wallet.余额分, 28782)
  const next = makeBaseline({ 时空:{ 当前时间:'00:04', 累计天数:2 } })
  next.经济 = wallet
  const current = [{ name:'跳糖', price:327, open:310 }]
  const sale = quoteTrade(next, { ...payload, price:327, side:'sell', lots:367084 }, current)
  const after = walletAfter(next, sale, 2)
  assert.equal(after.余额分, 40785)
  assert.deepEqual(after.交易.positions[0], { lots:367085, cost:10609 })
  assert.equal(wallet.交易.records.length, 1)
  const pnl = portfolio({ ...next, 经济:after }, current)
  assert.equal(pnl.today, pnl.value + sale.delta - Math.floor(734169 * 310 / scale))
  assert.equal(pnl.profit, pnl.value + after.余额分 - 50000)
})

test('同价往返及拆单不增加现金，清仓归零', () => {
  for (const price of [111, 289, 12001]) {
    const stat = makeBaseline()
    const quotes = [{ name:'测试', price, open:price }]
    for (const [side,lots] of [['buy',10003],['sell',1000],['sell',9003]]) {
      const order = quoteTrade(stat, { coin:0, side, price, lots }, quotes)
      stat.经济 = walletAfter(stat, order, 1)
    }
    assert.ok(stat.经济.余额分 <= 50000)
    assert.deepEqual(stat.经济.交易.positions[0], { lots:0, cost:0 })
  }
})
