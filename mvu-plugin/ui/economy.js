function EconomyTab({ cache = {}, pendingAppointments = [], ui, gameId, payload, kind, isLatest, turnBusy }) {
  function useDraft(key, initial) {
    const [value, update] = useState(cache[key] ?? initial)
    return [value, next => { cache[key] = next; update(next) }]
  }
  const shop = kind === 'shop'
  const stat = payload.statData
  const wallet = stat.经济 || initialWallet
  const [quantities, setQuantities] = useDraft('quantities', products.map(() => 0))
  const [ids, setIds] = useState([])
  const [hours, setHours] = useState(0)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const pending = useRef(false)
  const request = useRef(cache.requests?.[kind] || null)
  const recordIndex = record => record?.coin ?? payload.quotes?.findIndex(q =>
    q.name === record?.name || (q.legacyName && q.legacyName === record?.name))
  const [coin, select] = useDraft('coin', Math.max(0, recordIndex(wallet.交易?.records?.[0]) ?? 0))
  const [side, tradeSide] = useDraft('side', 'buy')
  const [range, setRange] = useDraft('range', 0)
  const [amount, setAmount] = useDraft('amount', '')
  const gifting = kind === 'gift'
  const [product, selectProduct] = useState(-1)
  const [count, setCount] = useState(1)
  const [note, setNote] = useState('')
  const quotes = payload.quotes
  const trading = kind === 'trade'
  if (trading && !quotes?.length) return h('div', null, '等待行情初始化…')
  const buy = side === 'buy'
  const lots = /^\d+(?:\.\d{0,4})?$/.test(amount) ? Number(amount.split('.')[0] + (amount.split('.')[1] || '').padEnd(4, '0')) : 0
  const draft = gifting ? {kind,product,count,note} : trading ? { kind, coin, lots, side, price: quotes[coin].price } : shop ? { kind, quantities } : { kind, ids, hours }
  const heldLots = wallet.交易?.positions?.[coin]?.lots || 0
  if (trading && !buy && lots && lots === heldLots && !valueOfLots(lots, draft.price)) draft.clearDust = true
  let quote, warning
  try {
    if (trading && buy && !/^\d+(?:\.\d{0,2})?$/.test(amount)) throw Error('买入最多两位小数')
    quote = gifting ? giftQuote(stat,draft) : trading ? quoteTrade(stat, draft, quotes) : quoteEconomy(stat, draft)
  } catch (err) {
    warning = gifting ? err.message : lots ? err.message : buy ? '请输入正数，买入最多两位小数' :
      heldLots ? '请输入正数，最多四位小数，或选择全卖' : '暂无持仓'
  }
  const locked = turnBusy || !isLatest || !!status || !ui.submitAction
  const button = (label, onClick, options = {}) => h('button', {
    type: 'button', onClick, disabled: locked, ...options,
  }, label)
  const toggle = id => {
    setHours(0)
    setIds(ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id])
  }
  const change = (i, step) => setQuantities(quantities.map((n, j) => j === i ? n + step : n))
  const clear = () => {
    if (shop) setQuantities(products.map(() => 0))
    setIds([])
    setHours(0)
    setError('')
  }
  const confirm = async () => {
    if (pending.current || locked || !quote || (!quote.delta && !gifting && !draft.clearDust) || quote.balance < 0) return
    pending.current = true
    setStatus('正在提交…')
    setError('')
    try {
      const key = JSON.stringify(draft)
      if (request.current?.key !== key) request.current = { key, id: Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-') }
      cache.requests ||= {}
      cache.requests[kind] = request.current
      const result = await ui.submitAction({
        gameId, name: economyAction, requestId: request.current.id,
        payload: {
          ...draft, turn: payload.turn, textVersion: payload.textVersion || null,
          day: stat.时空.累计天数, clock: stat.时空.当前时间, balance: wallet.余额分,
        },
      })
      if (!result?.ok) throw Error('提交未确认，请检查正文')
      setStatus('已提交，等待结算')
    } catch (err) {
      pending.current = false
      setError(err.message || '提交失败')
      setStatus('')
    }
  }
  if (gifting) {
    const book = wallet.物品
    const owned = products.map(([name]) => book?.owned[name] || 0)
    return h('div', {className:'lw-econ lw-items'},
      turnBusy && h('div',{role:'status'},'本轮结算中，以下为上轮物品'),
      ...(turnBusy ? [] : book?.feedback || []).map((msg,i) => h('b',{key:i,role:'status'},msg)),
      h('strong',null,'待收货 · 按游戏时间自动到货'),
      ...(book?.pending.length ? book.pending.map((i,k) => h('div',{key:'p'+k}, i.name+' × '+i.count+' · '+arrivalLabel(i.at))) : ['暂无订单']),
      h('strong',null,'我拥有的物品'),
      !owned.some(Boolean) && '暂无物品，可前往网购',
      ...products.map(([name],i) => owned[i] ? button(name+' × '+owned[i], () => {
        selectProduct(i); setCount(1); setError('')
      },{key:name,'aria-pressed':product===i}) : null),
      product >= 0 && h('div',{className:'lw-checkout'},
        h('div',{className:'lw-product'}, h('span',null,'送林微 · '+products[product][0]),h('span',null,'数量'),
          button('−',()=>setCount(count-1),{disabled:locked || count<=1}),h('b',null,count),
          button('+',()=>setCount(count+1),{disabled:locked || count>=owned[product]})),
        h('input',{value:note,disabled:locked,placeholder:'附言（可选）',maxLength:100,onChange:e=>setNote(e.target.value)}),
        h('span',null,'当面递出，林微收下后才扣除'),
        (error || warning) && h('div',{role:'alert'},error || warning),
        button(status || (turnBusy ? '等待本轮结算' : '确认赠送林微'),confirm,{className:'lw-confirm',disabled:locked || !quote})),
      h('strong',null,'林微已收下'),
      products.flatMap(([name]) => book?.given[name] ? [name+' × '+book.given[name]] : []).join('、') || '暂无')
  }
  if (trading) {
    const choose = fn => { fn(); setAmount(''); setError('') }
    const { positions, value, profit, today } = portfolio(stat, quotes)
    const selected = quotes[coin]
    const held = positions[coin]
    const minimum = units(minimumBuy(selected.price))
    const prices = selected.series[range]
    const low = Math.min(...prices), high = Math.max(...prices)
    const points = prices.map((v,i) => [i * 2, 61 - (v-low) * 56 / (high-low || 1)].join(',')).join(' ')
    const tone = n => ({ color: n < 0 ? 'var(--rose)' : 'var(--emerald)' })
    const row = (...children) => h('div', { className: 'lw-totals' }, children.map((text,i) => h('span', { key:i }, text)))
    const group = (labels, active, change) => h('div', { className: 'lw-shifts' },
      labels.map((label,i) => button(label, () => change(i), { key: i, disabled: !!status, 'aria-pressed': active === i })))
    const portion = i => {
      const quantity = buy ? buyPortion(wallet.余额分, selected.price, i+1) : Math.floor(held.lots * (i+1) / 4)
      setAmount(units(quantity))
      setError(buy && !quantity ? '所选金额不足，至少买入 ' + minimum + ' 股' : '')
    }
    return h('div', { className: 'lw-econ lw-market' },
      h('div', { className: 'lw-cash' },
        h('div', null, '总资产', h('strong', null, yuan(value + wallet.余额分)), '可用 ' + yuan(wallet.余额分)),
        h('div', null, '持仓 ' + yuan(value), h('div', { style: tone(today) }, '今日 ' + yuan(today)),
          h('div', { style: tone(profit) }, '累计 ' + yuan(profit)))),
      h('strong', null, '游戏虚构股市 · 全年24小时交易'),
      row('小数股 · 次轮可卖', '较零点 · ' + stat.时空.当前时间),
      h('div', { className: 'lw-tickers' }, quotes.map(({ name, price, open }, i) =>
        button([name + (positions[i].lots ? ' •' : ''), h('strong', { key: 'p' }, yuan(price)), h('span', { key: 'd', style: tone(price-open) },
          (price>open?'+':'') + ((price/open-1)*100).toFixed(2)+'%')], () => choose(() => select(i)),
          { key: i, disabled: !!status, 'aria-pressed': i === coin }))),
      row(selected.name, selected.profile),
      group(['分时','近7日','30日'], range, setRange),
      h('svg', { viewBox: '0 0 240 66', role: 'img', 'aria-label': selected.name + '股价走势', style: tone(prices.at(-1)-prices[0]) },
        h('polygon', { points: '0,66 '+points+' 240,66', fill: 'currentColor', opacity: .1 }),
        h('polyline', { points, fill: 'none', stroke: 'currentColor', strokeWidth: 1.6 })),
      row('低 ' + yuan(low), ['过去24小时','过去7天','过去30天'][range], '高 ' + yuan(high)),
      row(selected.name + ' · ' + units(held.lots) + ' 股', '成本 ' + yuan(held.cost)),
      row('市值 ' + yuan(valueOfLots(held.lots, selected.price)), '浮盈亏 ' + yuan(valueOfLots(held.lots, selected.price)-held.cost)),
      group(['买入','卖出'], buy ? 0 : 1, i => choose(() => tradeSide(i ? 'sell' : 'buy'))),
      buy && row('最低买入 ' + minimum + ' 股', '满 ¥1 · 最多两位小数'),
      h('input', { inputMode: 'decimal', 'aria-label': '交易股数', placeholder: '股数', value: amount, disabled: locked,
        onChange: e => { setAmount(e.target.value); setError('') } }),
      group(['25%','50%','75%',buy ? '全部' : '全卖'], -1, portion),
      quote && row('锁定股价 ' + yuan(selected.price), '确认时成交'),
      quote && row('预计' + (buy?'支付':'到账') + yuan(Math.abs(quote.delta)), '剩余 ' + yuan(quote.balance)),
      quote && row('余 ' + units(quote.position.lots) + ' 股', quote.minutes + ' 分钟'),
      draft.clearDust && h('div', { role: 'alert' }, '整仓不足一分，清理后到账 ¥0，持仓归零'),
      (error || (amount && warning)) && h('div', { role: 'alert' }, error || warning),
      button(status || (turnBusy ? '等待本轮结算' : draft.clearDust ? '确认零到账清仓' : '确认' + (buy?'买入':'卖出') + selected.name), confirm,
        { className: 'lw-confirm', disabled: locked || !quote }),
      h('details', null, h('summary', null, '成交记录 · 最近 50 笔'),
        ...(wallet.交易?.records || []).map((r,i) => h('div', { key:i, className:'lw-fill' },
          row('第'+r.day+'天 '+r.clock, (r.side==='buy'?'买入':'卖出')+(quotes[recordIndex(r)]?.name || r.name)),
          row(units(r.lots)+' 股 × '+yuan(r.price), yuan(r.delta))))))
  }
  const batch = deliveryBatch(stat)
  const deadline = stat.时空.累计天数 * 1440 + startMinute(stat) + quote.minutes
  const risk = pendingAppointments.find(item => item.status !== 'completed' && item.timing !== 'overdue' &&
    item.time && item.day * 1440 + scheduleMinute(item) <= deadline)
  return h('div', { className: 'lw-econ' },
    h('div', { className: 'lw-cash' },
      h('div', null, '可用余额', h('strong', null, yuan(wallet.余额分))),
      h('div', null, '今日 ' + wallet.今日完成单数 + ' 单 · ' + yuan(wallet.今日收入分),
        h('div', null, '累计收入 ' + yuan(wallet.累计收入分)))),
    shop ? products.map(([name, cents], i) =>
      h('div', { className: 'lw-product', key: name },
        h('span', null, name), h('b', null, yuan(cents)),
        button('−', () => change(i, -1), { 'aria-label': '减少' + name, disabled: locked || !quantities[i] }),
        h('span', null, quantities[i]),
        button('+', () => change(i, 1), { 'aria-label': '增加' + name, disabled: locked || quantities[i] >= 99 })))
      : h('div', { className: 'lw-routes' },
        h('div', null, h('strong', null, '送外卖'), ' · 骑手接单赚配送费'),
        h('div', null, '自选配送单（可多选）', batch[0].peak && h('b', null, ' 高峰每单 +¥3')),
        ...batch.map(o => button([
          h('span', { key: 'route' }, o.merchant + ' → ' + o.destination),
          h('b', { key: 'price' }, '+' + yuan(o.cents)),
          h('small', { key: 'time' }, (o.km10 / 10).toFixed(1) + ' km · ' + o.minutes + ' 分钟'),
        ], () => toggle(o.id), { key: o.id, className: 'lw-route', 'aria-pressed': ids.includes(o.id) })),
        h('div', null, '或连续跑单 · 每小时 3 单'),
        h('div', { className: 'lw-shifts' }, ...[1, 2, 4].map(n => button(n + ' 小时', () => {
          setIds([])
          setHours(hours === n ? 0 : n)
        }, { key: n, 'aria-pressed': hours === n })))),
    h('div', { className: 'lw-checkout' },
      h('div', { className: 'lw-totals' },
        shop ? '合计 ' + yuan(-quote.delta) : quote.orders.length + ' 单 · ' + quote.minutes + ' 分钟',
        h('b', null, shop ? '预计余额 ' + yuan(quote.balance) : '预计收入 ' + yuan(quote.delta))),
      shop && (quote.shipments?.map(i => h('div',{key:i.name},i.name+' × '+i.count+' · '+arrivalLabel(i.at)+' 到货')) || '奶茶、草莓蛋糕 30 分钟到货，其他商品 24 小时'),
      !shop && quote.minutes > 0 && h('div', null, '预计第' + quote.endDay + '天 ' + quote.endTime + ' 送达 ' + quote.destination),
      !shop && quote.minutes > 0 && risk && h('div', { role:'status' }, '可能错过 ' + risk.time + ' 的约定：' + risk.title),
      error || quote.balance < 0 || !ui.submitAction ? h('div', { role: 'alert' },
        !ui.submitAction ? '请更新酒馆后刷新页面' : quote.balance < 0 ? '余额不足' : error) : null,
      h('div', { className: 'lw-shifts' },
        button('清空', clear, { disabled: locked || !quote.delta }),
        button(status || (turnBusy ? '等待本轮结算' : shop ? '确认购买' : '确认接单'), confirm, {
          className: 'lw-confirm', disabled: locked || !quote || (!quote.delta && !gifting && !draft.clearDust) || quote.balance < 0,
        }))))
}
