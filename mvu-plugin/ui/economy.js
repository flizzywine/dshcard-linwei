function tradeInput(raw, decimals, label) {
  const match = /^(\d*)(?:\.(\d*))?$/.exec(raw)
  if (!match || !/\d/.test(raw)) throw Error('请输入正数' + label)
  const fraction = match[2] || ''
  if (fraction.length > decimals) throw Error(label + '最多' + (decimals === 2 ? '两' : '四') + '位小数')
  return safe(Number(match[1] + fraction.padEnd(decimals, '0')))
}

function StockChart({ name, prices, range, stat, records, tone }) {
  const chart = useRef(null)
  const [width, setWidth] = useState(240)
  useEffect(() => {
    const element = chart.current
    const measure = () => setWidth(element.clientWidth || 240)
    measure()
    if (typeof ResizeObserver !== 'function') return
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  // 行情样本覆盖 market.mjs 中同样的滚动区间，首尾都含在内。
  const [span, period] = [[1440, '过去24小时'], [10080, '过去7天'], [43200, '过去30天']][range]
  const now = stat.时空.累计天数 * 1440 + startMinute(stat)
  const start = now - span
  const fills = records.flatMap(record => {
    const { day, clock, price, side } = record
    if (!Number.isInteger(day) || !/^\d{1,2}:[0-5]\d$/.test(clock) ||
        !Number.isSafeInteger(price) || price <= 0 || (side !== 'buy' && side !== 'sell')) return []
    const [hour, minute] = clock.split(':').map(Number)
    const elapsed = day * 1440 + hour * 60 + minute - start
    return hour < 24 && elapsed >= 0 && elapsed <= span ? [{ ...record, elapsed }] : []
  }).sort((a, b) => a.elapsed - b.elapsed)

  // 用实际成交价补足采样间的折线节点，成交点与折线使用同一坐标比例。
  const samples = prices.map((price, i) => ({ price, elapsed: i * span / (prices.length - 1) }))
  const points = [...samples, ...fills].sort((a, b) => a.elapsed - b.elapsed)
  const values = points.map(point => point.price)
  const low = Math.min(...values), high = Math.max(...values)
  const hasSells = fills.some(fill => fill.side === 'sell')
  const hasBuys = fills.some(fill => fill.side === 'buy')
  const top = hasSells ? 24 : 5
  const bottom = top + 56
  const height = bottom + (hasBuys ? 24 : 5)
  const x = elapsed => 5 + elapsed / span * (width - 10)
  const y = price => high === low ? top + 28 : bottom - (price - low) / (high - low) * 56
  const line = points.map(point => [x(point.elapsed), y(point.price)].join(',')).join(' ')
  const marker = (side, label, labelY) => {
    const groups = []
    for (const fill of fills.filter(fill => fill.side === side)) {
      const cx = Math.min(width - 18, Math.max(18, x(fill.elapsed)))
      const last = groups.at(-1)
      if (last && cx - last.x < 36) last.fills.push(fill)
      else groups.push({ x: cx, fills: [fill] })
    }
    const buy = side === 'buy'
    const edge = labelY + (buy ? 0 : 16)
    return groups.map(({ x: cx, fills: trades }) => {
      const grouped = trades.length > 1
      const badgeWidth = grouped ? 34 : 16
      return h('g', { key: cx, className: 'lw-chart-fill lw-chart-' + side },
        h('title', null, trades.map(trade =>
          label + ' · 第' + trade.day + '天 ' + trade.clock + ' · ' + yuan(trade.price) + '/股').join('\n')),
        trades.map((trade, i) => h('line', { key: i, x1: cx, y1: edge, x2: x(trade.elapsed), y2: y(trade.price) })),
        trades.map((trade, i) => h('circle', { key: i, cx: x(trade.elapsed), cy: y(trade.price), r: 2.8 })),
        h('path', { d: `M${cx - 3} ${edge}h6l-3 ${buy ? -4 : 4}Z` }),
        h('rect', { x: cx - badgeWidth / 2, y: labelY, width: badgeWidth, height: 16, rx: 4 }),
        h('text', { x: cx, y: labelY + 12, textAnchor: 'middle' }, label + (grouped ? '×' + trades.length : '')))
    })
  }
  return h(React.Fragment, null,
    h('svg', { ref: chart, viewBox: `0 0 ${width} ${height}`, role: 'img',
      'aria-label': name + '股价走势' + (fills.length ? '，标记 ' + fills.length + ' 笔成交' : ''),
      style: tone(prices.at(-1) - prices[0]) },
      h('polygon', { points: `5,${bottom} ${line} ${width - 5},${bottom}`, fill: 'currentColor', opacity: .1 }),
      h('polyline', { points: line, fill: 'none', stroke: 'currentColor', strokeWidth: 1.6,
        strokeLinejoin: 'round' }),
      marker('sell', '卖', 1), marker('buy', '买', height - 17)),
    h('div', { className: 'lw-totals' }, h('span', null, '低 ' + yuan(low)),
      h('span', null, period), h('span', null, '高 ' + yuan(high))))
}

function EconomyTab({ cache = {}, pendingAppointments = [], ui, gameId, payload, kind, isLatest, turnBusy }) {
  function useDraft(key, initial, store = cache) {
    const [value, update] = useState(store[key] ?? initial)
    return [value, next => { store[key] = next; update(next) }]
  }
  const shop = kind === 'shop'
  const stat = payload.statData
  const wallet = stat.经济 || legacyWallet
  const [quantities, setQuantities] = useDraft('quantities', products.map(() => 0))
  const [ids, setIds] = useState([])
  const [hours, setHours] = useState(0)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const pending = useRef(false)
  const request = useRef(cache.requests?.[kind] || null)
  const recordIndex = record => record?.coin ?? payload.quotes?.findIndex(q =>
    q.name === record?.name || (q.legacyName && q.legacyName === record?.name))
  const [marketView, setMarketView] = useDraft('view', { page: 'watchlist', coin: null }, cache.market)
  const { page, coin } = marketView
  const [side, tradeSide] = useDraft('side', 'buy')
  const [range, setRange] = useDraft('range', 0)
  const [order, setOrder] = useDraft('order', null)
  const gifting = kind === 'gift'
  const [product, selectProduct] = useState(-1)
  const [count, setCount] = useState(1)
  const [note, setNote] = useState('')
  const quotes = payload.quotes
  const trading = kind === 'trade'
  if (trading && !quotes?.length) return h('div', null, '等待行情初始化…')
  const buy = side === 'buy'
  const selected = trading ? quotes[coin] : null
  const heldLots = wallet.交易?.positions?.[coin]?.lots || 0
  const orderKey = selected && [coin, side, selected.price, stat.时空.累计天数, stat.时空.当前时间,
    buy ? wallet.余额分 : heldLots].join('/')
  const input = order?.key === orderKey ? order : null
  const draft = gifting ? {kind,product,count,note} : trading ? { kind, coin, lots: 0, side, price: selected?.price } : shop ? { kind, quantities } : { kind, ids, hours }
  let quote, warning, total
  try {
    if (!trading) {
      quote = gifting ? giftQuote(stat,draft) : quoteEconomy(stat, draft)
    } else if (input?.raw) {
      if (!buy && !heldLots) throw Error('暂无可卖持仓')
      if (input.field === 'cash') {
        const cents = tradeInput(input.raw, 2, '金额')
        if (buy && cents > wallet.余额分) throw Error('超过可用资金 ' + yuan(wallet.余额分))
        if (!buy && !cents) throw Error('目标到账至少 ¥0.01')
        draft.lots = buy ? buyPortion(cents, selected.price, 4) : sellForAmount(cents, selected.price, heldLots)
      } else {
        draft.lots = tradeInput(input.raw, buy ? 2 : 4, '股数') * (buy ? buyStep : 1)
      }
      if (buy && draft.lots < minimumBuy(selected.price))
        throw Error('至少买入 ' + units(minimumBuy(selected.price)) + ' 股，成交额须满 ¥1')
      if (!draft.lots) throw Error('卖出不足一分，请增加数量或选择全卖')
      total = tradeAmount(draft.lots, selected.price, buy)
      if (!buy && draft.lots === heldLots && !total) draft.clearDust = true
      quote = quoteTrade(stat, draft, quotes)
    }
  } catch (err) {
    warning = err.message
  }
  const staged = shop || trading
  const canAct = staged ? typeof ui.stageAction === 'function' : typeof ui.submitAction === 'function'
  const locked = turnBusy || !isLatest || !!status || !canAct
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
    setStatus(staged ? '正在加入…' : '正在提交…')
    setError('')
    try {
      const key = JSON.stringify(staged ? [draft, payload.turn, payload.textVersion || null] : draft)
      if (request.current?.key !== key) request.current = { key, id: Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-') }
      cache.requests ||= {}
      cache.requests[kind] = request.current
      const action = {
        gameId, name: economyAction, requestId: request.current.id,
        payload: {
          ...draft, turn: payload.turn, textVersion: payload.textVersion || null,
          day: stat.时空.累计天数, clock: stat.时空.当前时间, balance: wallet.余额分,
        },
      }
      if (staged) {
        const label = shop
          ? '网购 · ' + quote.items.map(({ name, count }) => name + '×' + count).join('、') + ' · 实付 ' + yuan(-quote.delta)
          : (draft.clearDust ? '零到账清仓 ' : buy ? '买入 ' : '卖出 ') + selected.name +
            ' · ' + units(draft.lots) + ' 股 × ' + yuan(draft.price) + ' · ' +
            (buy ? '实付 ' : '到账 ') + yuan(Math.abs(quote.delta))
        if (shop) {
          action.details = quote.items.map(({ name, cents, count }) =>
            name + ' ' + yuan(cents) + ' × ' + count + ' = ' + yuan(cents * count)).join('、')
        }
        if (!ui.stageAction({ ...action, label })) throw Error(shop ? '购物单未加入输入框' : '交易单未加入输入框')
        pending.current = false
        setStatus('')
        return
      }
      const result = await ui.submitAction(action)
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
    const choose = (value, current, update) => {
      if (value === current) return
      update(value)
      setOrder(null)
      setError('')
    }
    const { positions, value, profit, today } = portfolio(stat, quotes)
    const records = wallet.交易?.records || []
    const tone = n => n ? { color: n < 0 ? 'var(--rose)' : 'var(--emerald)' } : undefined
    const signedMoney = cents => (cents > 0 ? '+' : '') + yuan(cents)
    const percent = (change, base) => base
      ? (change > 0 ? '+' : '') + (change / base * 100).toFixed(2) + '%'
      : '—'
    const row = (...children) => h('div', { className: 'lw-totals' }, children.map((text,i) => h('span', { key:i }, text)))
    const metric = (label, amount, style) => h('span', { className: 'lw-market-metric' },
      h('span', null, label), h('strong', { style }, amount))
    const changeLabel = ({ price, open }) => h('span', { className: 'lw-market-change', style: tone(price - open) },
      h('strong', null, percent(price - open, open)), h('span', null, signedMoney(price - open)))
    const positionMetrics = (i, showPrice = false) => {
      const { lots, cost } = positions[i]
      const price = quotes[i].price
      const marketValue = valueOfLots(lots, price)
      const floating = marketValue - cost
      const averageCost = lots ? Number((BigInt(cost) * BigInt(scale) + BigInt(lots) / 2n) / BigInt(lots)) : null
      return h('span', { className: 'lw-market-metrics' },
        metric('持股数', units(lots) + ' 股'),
        showPrice && metric('现价', yuan(price)),
        metric('成本均价', lots ? yuan(averageCost) : '—'),
        metric('总成本', yuan(cost)),
        metric('市值', yuan(marketValue)),
        metric('浮动盈亏', signedMoney(floating), tone(floating)),
        metric('持仓收益率', percent(floating, cost), tone(floating)))
    }
    const navigate = (e, nextPage, nextCoin = null) => {
      setError('')
      setMarketView({ page: nextPage, coin: nextCoin })
      e.currentTarget.closest('.lw-market')?.querySelector('nav')?.scrollIntoView?.({ block: 'nearest' })
    }
    const watchlist = () => h('section', { className: 'lw-market-list', 'aria-label': '自选股' },
      row('现价与较零点涨跌', stat.时空.当前时间),
      ...quotes.map((item, i) => button([
        h('span', { key: 'name', className: 'lw-stock-name' }, h('strong', null, item.name),
          positions[i].lots > 0 && h('small', null, '持仓')),
        h('strong', { key: 'price' }, yuan(item.price)),
        h('span', { key: 'change' }, changeLabel(item)),
        h('span', { key: 'arrow', 'aria-hidden': true }, '›'),
      ], e => navigate(e, 'watchlist', i), { key: i, className: 'lw-quote-row', disabled: false })),
      h('small', null, '全天可交易 · 支持小数股 · 次轮可卖'))
    const holdings = () => {
      const heldStocks = positions.flatMap(({ lots }, i) => lots > 0 ? [i] : [])
      return h('section', { className: 'lw-market-list', 'aria-label': '我的持仓' },
        h('div', { className: 'lw-market-card lw-market-assets' },
          metric('总资产', yuan(value + wallet.余额分)),
          h('div', { className: 'lw-market-metrics' },
            metric('可用资金', yuan(wallet.余额分)),
            metric('持仓市值', yuan(value)),
            metric('今日盈亏', signedMoney(today), tone(today)),
            metric('累计盈亏（含已实现）', signedMoney(profit), tone(profit)))),
        heldStocks.length ? heldStocks.map(i => button([
          h('span', { key: 'name', className: 'lw-position-heading' },
            h('strong', null, quotes[i].name), h('span', null, '详情与交易 ›')),
          h('span', { key: 'metrics' }, positionMetrics(i, true)),
        ], e => navigate(e, 'holdings', i), { key: i, className: 'lw-position-row', disabled: false }))
          : h('p', { className: 'lw-market-empty' }, '暂无持仓。可在自选中选择股票买入。'))
    }
    const detail = () => {
      const held = positions[coin]
      const minimum = units(minimumBuy(selected.price))
      const group = (labels, active, change, disabled = !!status) => h('div', { className: 'lw-shifts' },
        labels.map((label,i) => button(label, () => change(i), { key: i, disabled, 'aria-pressed': active === i })))
      const edit = (field, raw, portion = -1) => {
        setOrder({ key: orderKey, field, raw, portion })
        setError('')
      }
      const portion = i => {
        const quantity = buy ? buyPortion(wallet.余额分, selected.price, i+1) : Math.floor(held.lots * (i+1) / 4)
        edit('lots', units(quantity), i)
      }
      const field = (key, label, unit, computed) => h('label', { className: 'lw-order-field' },
        h('span', null, label),
        h('input', { inputMode: 'decimal', autoComplete: 'off', 'aria-label': label, placeholder: '0',
          value: input?.field === key ? input.raw : computed, disabled: locked || (!buy && !heldLots),
          onChange: e => edit(key, e.target.value) }),
        h('span', { 'aria-hidden': true }, unit))
      return h('section', { className: 'lw-market-list', 'aria-label': selected.name + '详情' },
        button('‹ 返回' + (page === 'holdings' ? '持仓' : '自选'), e => navigate(e, page),
          { className: 'lw-market-back', disabled: false }),
        h('div', { className: 'lw-market-card lw-market-stock' },
          h('h3', null, selected.name),
          h('div', { className: 'lw-position-heading' },
            metric('现价', yuan(selected.price)),
            h('div', { className: 'lw-market-change' }, h('span', null, '较零点'), changeLabel(selected))),
          positionMetrics(coin)),
        h('section', { className: 'lw-order', 'aria-label': '股票下单' },
          group(['买入','卖出'], buy ? 0 : 1, i => choose(i ? 'sell' : 'buy', side, tradeSide)),
          row(buy ? '可用资金 ' + yuan(wallet.余额分) : '可卖 ' + units(heldLots) + ' 股',
            buy ? '最低 ' + minimum + ' 股 · 满 ¥1' : '最多四位小数'),
          h('div', { className: 'lw-order-fields' },
            field('lots', '交易股数', '股', draft.lots ? units(draft.lots) : ''),
            field('cash', buy ? '买入预算' : '目标到账', '元', total === undefined ? '' : (total / 100).toFixed(2))),
          group(['25%','50%','75%',buy ? '全部' : '全卖'], input?.portion ?? -1, portion, locked || (!buy && !heldLots)),
          h('div', { className: 'lw-order-total', 'aria-live': 'polite' },
            h('span', null, buy ? '预计实付' : '预计到账'),
            h('strong', null, quote ? yuan(Math.abs(quote.delta)) : '—')),
          quote && row('成交后余额 ' + yuan(quote.balance), '余 ' + units(quote.position.lots) + ' 股 · 即时成交'),
          draft.clearDust && h('div', { role: 'alert' }, '整仓不足一分，清理后到账 ¥0，持仓归零'),
          (!canAct || (input && error) || warning || (!buy && !heldLots)) &&
            h('div', { role: 'alert' }, !canAct ? '更新酒馆后可将交易加入输入框' : (input && error) || warning || '暂无可卖持仓'),
          button(status || (turnBusy ? '等待本轮结算' : draft.clearDust ? '将零到账清仓加入输入框' : '将' + (buy?'买入':'卖出') + '单加入输入框'), confirm,
            { className: 'lw-confirm', disabled: locked || !quote })),
        row(selected.name, selected.profile),
        group(['分时','近7日','30日'], range, setRange),
        h(StockChart, { name: selected.name, prices: selected.series[range], range, stat, tone,
          records: records.filter(record => recordIndex(record) === coin) }))
    }
    return h('div', { className: 'lw-econ lw-market' },
      h('nav', { className: 'lw-shifts', 'aria-label': '股市页面' },
        button('自选', e => navigate(e, 'watchlist'), { disabled: false, 'aria-pressed': !selected && page === 'watchlist' }),
        button('持仓', e => navigate(e, 'holdings'), { disabled: false, 'aria-pressed': !selected && page === 'holdings' })),
      turnBusy && h('div', { role: 'status' }, '本轮结算中，暂显示上轮账本'),
      selected ? detail() : page === 'holdings' ? holdings() : watchlist(),
      h('details', null, h('summary', null, '成交记录 · 最近 50 笔'),
        !records.length && h('div', { className: 'lw-fill' }, '暂无成交'),
        ...records.map((r,i) => h('div', { key:i, className:'lw-fill' },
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
      error || quote.balance < 0 || !canAct ? h('div', { role: 'alert' },
        !canAct ? '请更新酒馆后刷新页面' : quote.balance < 0 ? '余额不足' : error) : null,
      h('div', { className: 'lw-shifts' },
        button('清空', clear, { disabled: locked || !quote.delta }),
        button(status || (turnBusy ? '等待本轮结算' : shop ? '将购物单加入输入框' : '确认接单'), confirm, {
          className: 'lw-confirm', disabled: locked || !quote || (!quote.delta && !gifting && !draft.clearDust) || quote.balance < 0,
        }))))
}
