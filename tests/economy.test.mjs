import test from 'node:test'
import assert from 'node:assert/strict'
import { createLinweiMvuController } from '../mvu-plugin/controller.mjs'
import { deliveryBatch, initialWallet, prepareEconomy, products, quoteEconomy, walletAfter } from '../mvu-plugin/economy.mjs'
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
