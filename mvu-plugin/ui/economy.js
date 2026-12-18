function renderWalletSummary(wallet) {
  const credit = wallet.工资?.lastCredit
  return h('div', { className: 'lw-cash' },
    h('div', null, '可用余额', h('strong', null, yuan(wallet.余额分))),
    credit && h('span', null, payrollCreditLabel(credit)))
}

function EconomyTab({ cache = {}, ui, gameId, payload, kind, isLatest, turnBusy }) {
  const stat = payload.statData
  const wallet = stat.经济 || legacyWallet
  const [quantities, updateQuantities] = useState(cache.quantities || products.map(() => 0))
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [product, selectProduct] = useState(-1)
  const [count, setCount] = useState(1)
  const [note, setNote] = useState('')
  const pending = useRef(false)
  const request = useRef(cache.requests?.[kind] || null)
  const gifting = kind === 'gift'
  const draft = gifting ? { kind, product, count, note } : { kind, quantities }
  let quote, warning
  try {
    quote = gifting ? giftQuote(stat, draft) : quoteEconomy(stat, draft)
  } catch (error) {
    warning = error.message
  }

  const canAct = gifting ? typeof ui.submitAction === 'function' : typeof ui.stageAction === 'function'
  const locked = turnBusy || !isLatest || !!status || !canAct
  const button = (label, onClick, options = {}) => h('button', {
    type: 'button', onClick, disabled: locked, ...options,
  }, label)
  const setQuantities = next => {
    cache.quantities = next
    updateQuantities(next)
  }
  const change = (index, step) => setQuantities(quantities.map((count, i) => i === index ? count + step : count))
  const clear = () => {
    setQuantities(products.map(() => 0))
    setError('')
  }
  const canConfirm = !!quote && (gifting || quote.delta < 0) && quote.balance >= 0
  const confirm = async () => {
    if (pending.current || locked || !canConfirm) return
    pending.current = true
    setStatus(gifting ? '正在提交…' : '正在加入…')
    setError('')
    try {
      const key = JSON.stringify(gifting ? draft : [draft, payload.turn, payload.textVersion || null])
      if (request.current?.key !== key) {
        request.current = { key, id: Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-') }
      }
      cache.requests ||= {}
      cache.requests[kind] = request.current
      const action = {
        gameId, name: economyAction, requestId: request.current.id,
        payload: {
          ...draft, turn: payload.turn, textVersion: payload.textVersion || null,
          day: stat.时空.累计天数, clock: stat.时空.当前时间, balance: wallet.余额分,
        },
      }
      if (gifting) {
        const result = await ui.submitAction(action)
        if (!result?.ok) throw Error('提交未确认，请检查正文')
        setStatus('已提交，等待结算')
        return
      }
      const label = '网购 · ' + quote.items.map(({ name, count }) => name + '×' + count).join('、') + ' · 实付 ' + yuan(-quote.delta)
      const details = quote.items.map(({ name, cents, count }) =>
        name + ' ' + yuan(cents) + ' × ' + count + ' = ' + yuan(cents * count)).join('、') + ' · ' + arrivalLabel(quote.shipments[0])
      if (!ui.stageAction({ ...action, label, details })) throw Error('购物单未加入输入框')
      pending.current = false
      setStatus('')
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
      h('strong',null,'待收货'),
      ...(book?.pending.length ? book.pending.map((i,k) => h('div',{key:'p'+k}, i.name+' × '+i.count+' · '+arrivalLabel(i))) : ['暂无订单']),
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
  return h('div', { className: 'lw-econ' },
    products.map(([name, cents], i) =>
      h('div', { className: 'lw-product', key: name },
        h('span', null, name), h('b', null, yuan(cents)),
        button('−', () => change(i, -1), { 'aria-label': '减少' + name, disabled: locked || !quantities[i] }),
        h('span', null, quantities[i]),
        button('+', () => change(i, 1), { 'aria-label': '增加' + name, disabled: locked || quantities[i] >= 99 }))),
    h('div', { className: 'lw-checkout' },
      quote && h('div', { className: 'lw-totals' },
        '合计 ' + yuan(-quote.delta), h('b', null, '预计余额 ' + yuan(quote.balance))),
      h('div', null, '所有商品在游戏次日自动收入背包'),
      (error || warning || quote?.balance < 0 || !canAct) && h('div', { role: 'alert' },
        !canAct ? '请更新酒馆后刷新页面' : quote?.balance < 0 ? '余额不足' : error || warning),
      h('div', { className: 'lw-shifts' },
        button('清空', clear, { disabled: locked || !quantities.some(Boolean) }),
        button(status || (turnBusy ? '等待本轮结算' : '将购物单加入输入框'), confirm, {
          className: 'lw-confirm', disabled: locked || !canConfirm,
        }))))
}
