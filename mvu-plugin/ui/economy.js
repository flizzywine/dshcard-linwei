function EconomyTab({ ui, gameId, payload, kind, isLatest, turnBusy }) {
  const shop = kind === 'shop'
  const stat = payload.statData
  const wallet = stat.经济 || initialWallet
  const [quantities, setQuantities] = useState(products.map(() => 0))
  const [ids, setIds] = useState([])
  const [hours, setHours] = useState(0)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const pending = useRef(false)
  const request = useRef(null)
  const draft = { kind, quantities, ids, hours }
  const quote = quoteEconomy(stat, draft)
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
    setQuantities(products.map(() => 0))
    setIds([])
    setHours(0)
    setError('')
  }
  const confirm = async () => {
    if (pending.current || locked || !quote.delta || quote.balance < 0) return
    pending.current = true
    setStatus('正在提交…')
    setError('')
    try {
      const key = JSON.stringify(draft)
      if (request.current?.key !== key) request.current = { key, id: Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-') }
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
  const batch = deliveryBatch(stat)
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
      error || quote.balance < 0 || !ui.submitAction ? h('div', { role: 'alert' },
        !ui.submitAction ? '请更新酒馆后刷新页面' : quote.balance < 0 ? '余额不足' : error) : null,
      h('div', { className: 'lw-shifts' },
        button('清空', clear, { disabled: locked || !quote.delta }),
        button(status || (turnBusy ? '等待本轮结算' : shop ? '确认购买' : '确认接单'), confirm, {
          className: 'lw-confirm', disabled: locked || !quote.delta || quote.balance < 0,
        }))))
}
