import test from 'node:test'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { buildMvuCard, initialVariables } from '../mvu/card-source.mjs'
import { createLinweiMvuController } from '../mvu-plugin/controller.mjs'
import { inventoryAfter, legacyWallet, prepareEconomy, products, quoteEconomy, summarizeTradeReceipt } from '../mvu-plugin/economy.mjs'
import { makeBaseline, loadDshTavernDomainModules, resolveDshTavernDomainModule } from './helpers.mjs'

function makeLegacyBaseline(overrides = {}) {
  return makeBaseline({ ...overrides, 经济: { ...legacyWallet, ...overrides.经济 } })
}

const shop = (id, count = 1) => ({ kind: 'shop', quantities: products.map((_, i) => i === id ? count : 0) })
const retiredAction = { kind: 'delivery', hours: 1, ids: [] }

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
    retiredAction, { kind: 'trade', coin: 0, side: 'buy', lots: 10000 }]) assert.throws(() => prepare(stat, invalid))
})

test('伪造正文不结算，宿主分类覆盖经济子路径，旧局首次购买由 tick 添加缺失根键', async () => {
  const stat = makeLegacyBaseline()
  const ctrl = createLinweiMvuController()
  const { isCodeOwnedPath } = await loadDshTavernDomainModules()
  assert.equal(isCodeOwnedPath(ctrl.classification, '/经济/余额分'), true)
  delete stat.经济
  const action = prepare(stat, shop(4))
  const payroll = { throughDay: 1, lastCredit: null }
  assert.deepEqual(tick(stat, null, action.text + action.prompt).operations[0].value, { ...legacyWallet, 工资: payroll })
  assert.deepEqual(tick(stat, action).operations[0], { op: 'add', path: '/经济', value: { ...legacyWallet, 余额分: 24200, 工资: payroll, 物品:{ owned:{}, given:{}, used:{}, feedback:['网购已下单 专业画笔套装 × 1 · 实付 ¥258 · 付款后余额 ¥242 · 5月9日 · 第2天自动收入背包'], pending:[{ name:'专业画笔套装', count:1, dueDay:2 }] } } })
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

test('途中在咖啡馆进店认出交谈可达成任务，仅经过或微信不计', () => {
  const stat = makeLegacyBaseline({时空:{主角位置:'公司',林微位置:'街角咖啡馆'}})
  const key = '/关系/当前阶段任务/咖啡馆偶遇或约会'
  for (const story of ['经过咖啡馆，没进去。','林微坐在咖啡馆，给你发微信。','路过咖啡馆，只在门口停了停。'])
    assert.equal(tick(stat,null,story).set[key],undefined)
  const scene = '踏板车停在街角咖啡馆门口。\n推门进去，林微坐在那儿。她的视线移回你脸上，愣了两秒。“陈言？”'
  assert.equal(tick(stat,null,scene).set[key],true)
  assert.equal(tick(stat,null,'想象'+scene).set[key],undefined)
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
  assert.equal(later.经济.余额分,20600 + 1_500_000)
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
