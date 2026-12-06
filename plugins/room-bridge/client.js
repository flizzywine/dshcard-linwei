window.__ModuleLoader__.load({
  id: 'room-bridge',
  factory: (require) => {
    const React = require('react')
    const h = React.createElement
    const STYLE_ID = 'room-bridge-v6-styles'

    function ensureStyles() {
      if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return
      const style = document.createElement('style')
      style.id = STYLE_ID
      style.textContent = `
        @keyframes rbFloatUp {
          0% { opacity: 0; transform: translateY(14px) scale(0.92); }
          18% { opacity: 1; transform: translateY(0) scale(1); }
          82% { opacity: 1; transform: translateY(-18px) scale(1); }
          100% { opacity: 0; transform: translateY(-30px) scale(0.96); }
        }
        @keyframes rbPulse {
          0%, 100% { opacity: 0.65; }
          50% { opacity: 1; }
        }
        .rb-root {
          box-sizing: border-box;
          width: 100%;
          height: 100%;
          min-height: 620px;
          display: grid;
          grid-template-columns: minmax(0, 1.35fr) minmax(320px, 0.95fr);
          gap: 14px;
          padding: 14px;
          background: radial-gradient(circle at 18% 12%, #2a2138 0%, #14131c 48%, #0c0c12 100%);
          color: #f3effa;
          font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", sans-serif;
          overflow: hidden;
        }
        @media (max-width: 920px) {
          .rb-root { grid-template-columns: 1fr; overflow-y: auto; height: auto; }
        }
        .rb-glass {
          background: rgba(255, 255, 255, 0.055);
          border: 1px solid rgba(255, 255, 255, 0.11);
          backdrop-filter: blur(18px);
          -webkit-backdrop-filter: blur(18px);
          border-radius: 18px;
        }
        .rb-stage {
          display: flex;
          flex-direction: column;
          position: relative;
          overflow: hidden;
          min-height: 580px;
        }
        .rb-hud {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 12px 14px;
          border-bottom: 1px solid rgba(255,255,255,0.08);
          background: rgba(12, 12, 18, 0.45);
          z-index: 3;
        }
        .rb-stat-pill {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 4px 10px;
          border-radius: 999px;
          font-size: 12px;
          font-weight: 600;
          background: rgba(255,255,255,0.08);
          border: 1px solid rgba(255,255,255,0.1);
        }
        .rb-portrait-wrap {
          flex: 1;
          position: relative;
          display: flex;
          align-items: flex-end;
          justify-content: center;
          overflow: hidden;
          padding: 10px 16px 0;
          background: radial-gradient(circle at 50% 35%, rgba(244, 180, 198, 0.16), transparent 65%);
        }
        .rb-portrait-img {
          max-height: 100%;
          max-width: 100%;
          object-fit: contain;
          filter: drop-shadow(0 18px 36px rgba(0, 0, 0, 0.55));
          transition: transform 0.28s ease, opacity 0.24s ease;
          user-select: none;
        }
        .rb-floats {
          position: absolute;
          top: 18px;
          right: 18px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          pointer-events: none;
          z-index: 6;
        }
        .rb-float-badge {
          padding: 6px 12px;
          border-radius: 999px;
          font-size: 13px;
          font-weight: 700;
          box-shadow: 0 8px 20px rgba(0,0,0,0.35);
          animation: rbFloatUp 2.6s ease forwards;
        }
        .rb-bubble-box {
          padding: 12px 16px;
          margin: 0 14px 10px;
          border-radius: 14px;
          background: rgba(15, 14, 24, 0.78);
          border: 1px solid rgba(255, 255, 255, 0.14);
          backdrop-filter: blur(14px);
          z-index: 4;
        }
        .rb-chat-feed {
          flex: 1;
          min-height: 180px;
          overflow-y: auto;
          padding: 10px 14px;
          display: flex;
          flex-direction: column;
          gap: 10px;
          border-top: 1px solid rgba(255, 255, 255, 0.08);
          background: rgba(10, 10, 16, 0.36);
        }
        .rb-msg-user {
          align-self: flex-end;
          max-width: 82%;
          padding: 8px 12px;
          border-radius: 14px 14px 4px 14px;
          background: linear-gradient(135deg, rgba(228, 122, 166, 0.28), rgba(185, 119, 232, 0.28));
          border: 1px solid rgba(244, 155, 186, 0.35);
          font-size: 13px;
          line-height: 1.55;
          color: #fff;
        }
        .rb-msg-action-pill {
          align-self: center;
          padding: 3px 10px;
          border-radius: 999px;
          font-size: 11px;
          background: rgba(255, 255, 255, 0.07);
          border: 1px solid rgba(255, 255, 255, 0.1);
          color: rgba(243, 239, 250, 0.72);
        }
        .rb-msg-npc {
          align-self: flex-start;
          max-width: 88%;
          padding: 10px 13px;
          border-radius: 4px 14px 14px 14px;
          background: rgba(20, 18, 32, 0.82);
          border: 1px solid rgba(255, 255, 255, 0.12);
          font-size: 13px;
          line-height: 1.6;
          color: #f6f2ff;
        }
        .rb-input-bar {
          display: flex;
          gap: 8px;
          padding: 10px 14px 14px;
          background: rgba(10, 10, 16, 0.58);
          border-top: 1px solid rgba(255,255,255,0.08);
          z-index: 4;
        }
        .rb-input {
          flex: 1;
          background: rgba(255,255,255,0.07);
          border: 1px solid rgba(255,255,255,0.14);
          border-radius: 12px;
          color: #fff;
          padding: 10px 12px;
          font-size: 13px;
          outline: none;
        }
        .rb-input:focus {
          border-color: rgba(244, 155, 186, 0.65);
          background: rgba(255,255,255,0.1);
        }
        .rb-btn {
          border: 1px solid rgba(255,255,255,0.13);
          background: rgba(255,255,255,0.08);
          color: #f6f2ff;
          border-radius: 11px;
          padding: 8px 12px;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .rb-btn:hover:not(:disabled) {
          background: rgba(255,255,255,0.15);
          border-color: rgba(255,255,255,0.26);
        }
        .rb-btn:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }
        .rb-btn-primary {
          background: linear-gradient(135deg, #e47aa6, #b977e8);
          border-color: transparent;
          color: #fff;
        }
        .rb-btn-primary:hover:not(:disabled) {
          filter: brightness(1.08);
          background: linear-gradient(135deg, #e47aa6, #b977e8);
        }
        .rb-btn-active {
          background: rgba(228, 122, 166, 0.24);
          border-color: rgba(244, 155, 186, 0.7);
          color: #ffdce9;
        }
        .rb-deck {
          display: flex;
          flex-direction: column;
          overflow: hidden;
          min-height: 580px;
        }
        .rb-tabs {
          display: grid;
          grid-template-columns: repeat(5, 1fr);
          gap: 5px;
          padding: 10px 10px 8px;
          border-bottom: 1px solid rgba(255,255,255,0.08);
        }
        .rb-tab-body {
          flex: 1;
          overflow-y: auto;
          padding: 12px;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .rb-card {
          background: rgba(255,255,255,0.045);
          border: 1px solid rgba(255,255,255,0.09);
          border-radius: 13px;
          padding: 10px 12px;
        }
        .rb-section-title {
          font-size: 12px;
          font-weight: 700;
          color: rgba(243, 239, 250, 0.72);
          margin-bottom: 8px;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .rb-grid-2 {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 8px;
        }
        .rb-chip {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 3px 8px;
          border-radius: 999px;
          font-size: 11px;
          background: rgba(255,255,255,0.08);
          border: 1px solid rgba(255,255,255,0.1);
          color: rgba(255,255,255,0.85);
          cursor: pointer;
        }
        .rb-chip:hover { background: rgba(255,255,255,0.16); }
        .rb-busy-dot {
          display: inline-block;
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #f59ec4;
          animation: rbPulse 1s infinite;
        }
        .rb-pre {
          white-space: pre-wrap;
          word-break: break-word;
          font-size: 11px;
          line-height: 1.5;
          background: rgba(0,0,0,0.32);
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 10px;
          padding: 8px 10px;
          color: rgba(240,235,255,0.85);
          max-height: 180px;
          overflow-y: auto;
          margin: 6px 0 0;
        }
      `
      document.head.appendChild(style)
    }

    function floatToneStyle(tone) {
      if (tone === 'gold') return { background: 'rgba(250, 198, 72, 0.92)', color: '#241800' }
      if (tone === 'pink') return { background: 'rgba(240, 128, 174, 0.92)', color: '#240514' }
      if (tone === 'warn') return { background: 'rgba(245, 114, 114, 0.92)', color: '#240505' }
      return { background: 'rgba(130, 176, 255, 0.92)', color: '#07142b' }
    }

    const MOOD_VISUALS = {
      relaxed: { emoji: '😌', expr: '眉眼舒展，唇角带着浅浅笑意', glow: 'rgba(130, 176, 255, 0.16)' },
      happy: { emoji: '😊', expr: '眼尾弯起，整个人轻快明亮', glow: 'rgba(250, 204, 102, 0.18)' },
      shy: { emoji: '😳', expr: '耳尖与脸颊微微泛红，视线略微闪躲', glow: 'rgba(244, 140, 180, 0.22)' },
      excited: { emoji: '✨', expr: '眼睛亮晶晶的，藏不住雀跃', glow: 'rgba(186, 148, 255, 0.22)' },
      tsundere: { emoji: '😤', expr: '轻轻抿起嘴角，带着点嘴硬的傲娇', glow: 'rgba(245, 140, 130, 0.18)' },
      obedient: { emoji: '🥺', expr: '眼神温顺柔和，乖乖听候你的意思', glow: 'rgba(244, 168, 210, 0.22)' },
    }

    const POSE_VISUALS = {
      standing: '她自然地站着，身姿轻盈放松',
      window_lean: '她斜倚在窗台边，侧影被午后的暖光镀上一层柔边',
      sitting: '她陷在柔软的沙发里，微微蜷起膝盖抱着抱枕',
      desk_work: '她伏在原木书桌前，指尖轻轻转着数位笔',
      bed_sit: '她坐在单人床沿，双腿微微并拢轻轻晃着',
      lean_close: '她主动往你这边凑近了些，肩头几乎挨到你身侧',
      spin_show: '她原地轻轻转了一圈，裙摆与发尾划出轻快的弧度',
      kneel: '她乖巧地跪坐在毛绒地毯上，微微仰起脸看着你',
    }

    function buildTextPortrait(state, catalog, cyclePhase) {
      const zone = catalog.zones[state.location] || catalog.zones.living_room || Object.values(catalog.zones)[0]
      const area = (catalog.areas && catalog.areas[zone.area]) || { id: 'home', label: '家里', icon: '🏠' }
      const pose = catalog.poses[state.pose] || catalog.poses.standing
      const moodVis = MOOD_VISUALS[state.mood] || MOOD_VISUALS.relaxed
      const poseDesc = POSE_VISUALS[state.pose] || `她正保持着「${pose.label}」的姿态`

      const outer = state.outfit?.outer ? catalog.clothing[state.outfit.outer]?.name : null
      const top = state.outfit?.top ? catalog.clothing[state.outfit.top]?.name : '纯白短袖 T 恤'
      const bottom = state.outfit?.bottom ? catalog.clothing[state.outfit.bottom]?.name : '浅色牛仔裤'
      const acc = state.outfit?.accessory ? catalog.clothing[state.outfit.accessory]?.name : null

      const outfitLine = outer
        ? `身披「${outer}」，内搭${top}与${bottom}${acc ? `，搭配${acc}` : '，光着脚丫'}。`
        : `外套已经脱下，只穿着贴身的「${top}」与「${bottom}」${acc ? `，脚上是${acc}` : '，赤着脚'}。`

      const cycleLine =
        cyclePhase.id === 'period'
          ? '生理期让她比平时更怕冷，下意识拢了拢衣角，透出几分惹人怜爱的倦意。'
          : cyclePhase.id === 'pms'
            ? '经前情绪有些敏感，偶尔轻轻蹙眉，格外需要温柔安抚。'
            : ''

      return {
        area,
        zone,
        pose,
        moodVis,
        sceneLine: `在【${area.label}·${zone.label}】（${zone.desc}），${poseDesc}。`,
        outfitLine,
        cycleLine,
        slots: [
          { label: '外套', value: outer || '已脱下', active: !outer },
          { label: '上装', value: top, active: false },
          { label: '下装', value: bottom, active: bottom !== '浅色直筒牛仔裤' },
          { label: '配饰/鞋袜', value: acc || '赤脚 / 无', active: !acc || acc !== '白色中筒棉袜' },
        ],
      }
    }

    return {
      name: 'room-bridge',
      inject: ['tavernUi'],
      apply(ctx) {
        const ui = ctx.tavernUi
        if (!ui || typeof ui.registerGameModeView !== 'function') return

        function RoomLobby({ busy, start }) {
          ensureStyles()
          return h(
            'div',
            {
              style: {
                width: '100%',
                height: '100%',
                minHeight: 540,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'radial-gradient(circle at 25% 20%, #2a2138, #0e0e15)',
                color: '#f5f0ff',
                padding: 24,
              },
            },
            h(
              'div',
              { className: 'rb-glass', style: { maxWidth: 460, width: '100%', padding: 26, textAlign: 'center' } },
              h('img', {
                src: ui.assetUrl('linwei-avatar.png'),
                alt: '林微',
                style: { width: 88, height: 88, borderRadius: '50%', objectFit: 'cover', border: '2px solid rgba(244,155,186,0.6)', marginBottom: 14 },
              }),
              h('div', { style: { fontSize: 20, fontWeight: 800, marginBottom: 6 } }, '一间屋子 · 林微（v6.1 标准 6 工具）'),
              h(
                'div',
                { style: { fontSize: 13, color: 'rgba(245,240,255,0.72)', lineHeight: 1.6, marginBottom: 18 } },
                '程序管生理周期、时间、金钱、立绘与记忆库；林微 Agent 永远只拿 6 个基础工具（self_act / item_act / social_act + speak / feel / recall），按场景隔离上下文。',
              ),
              h(
                'button',
                { className: 'rb-btn rb-btn-primary', disabled: busy, onClick: () => start(), style: { width: '100%', padding: '11px 16px', fontSize: 14 } },
                busy ? '正在进入房间…' : '进入房间',
              ),
            ),
          )
        }

        function RoomGameView({ data, revision, busy, error, resume, advance }) {
          ensureStyles()
          const [tab, setTab] = React.useState('room')
          const [askLinweiOnClick, setAskLinweiOnClick] = React.useState(false)
          const [draft, setDraft] = React.useState('')
          const chatEndRef = React.useRef(null)

          const historyLen = data?.state?.history?.length || 0
          React.useEffect(() => {
            if (chatEndRef.current && typeof chatEndRef.current.scrollIntoView === 'function') {
              chatEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' })
            }
          }, [historyLen, busy])

          const state = data?.state
          const catalog = data?.catalog
          const cyclePhase = data?.cyclePhase || { id: 'normal', label: '平时(1/6)', icon: '☀️' }
          const clock = data?.clock || { text: '14:30', label: '午后', icon: '🌤️' }
          if (!state || !catalog) {
            return h('div', { style: { padding: 24, color: '#ddd' } }, '正在加载房间状态…')
          }

          const zone = catalog.zones[state.location] || catalog.zones.living_room || Object.values(catalog.zones)[0]
          const area = (catalog.areas && catalog.areas[zone.area]) || { id: 'home', label: '家里', icon: '🏠' }
          const pose = catalog.poses[state.pose] || catalog.poses.standing
          const moodLabel = catalog.moods[state.mood] || state.mood
          const textPortrait = buildTextPortrait(state, catalog, cyclePhase)
          const avatarUrl = ui.assetUrl('linwei-avatar.png')

          const runUiAction = (action, target, label, extra = {}) => {
            if (busy) return
            advance({
              kind: 'ui-action',
              action,
              target,
              label,
              askLinwei: askLinweiOnClick,
              ...extra,
            })
          }

          const togglePhone = (forceOpen) => {
            const nextOpen = typeof forceOpen === 'boolean' ? forceOpen : !state.phoneOpen
            if (nextOpen) setTab('phone')
            runUiAction('toggle_phone', '', nextOpen ? '打开手机（进入手机场景）' : '收起手机（退出手机场景）', { open: nextOpen })
          }

          const sendChat = (customText) => {
            const text = String(customText ?? draft).trim()
            if (!text || busy) return
            setDraft('')
            advance({
              kind: 'chat',
              text,
              askLinwei: true,
            })
          }

          const lastTrace = state.lastTrace
          const linweiUsedLast = lastTrace?.linwei && !lastTrace.linwei.skipped

          return h(
            'div',
            { className: 'rb-root' },

            // ==================== 左侧：全屏主画面 + 立绘 + 气泡 + 输入框 ====================
            h(
              'div',
              { className: 'rb-glass rb-stage' },

              // 顶部状态 HUD
              h(
                'div',
                { className: 'rb-hud' },
                h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', gap: 10 } },
                  h('img', {
                    src: avatarUrl,
                    alt: '林微',
                    style: { width: 34, height: 34, borderRadius: '50%', objectFit: 'cover', border: '1.5px solid rgba(244,155,186,0.7)' },
                  }),
                  h(
                    'div',
                    null,
                    h(
                      'div',
                      { style: { fontSize: 14, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 } },
                      '林微',
                      h('span', { style: { fontSize: 11, fontWeight: 600, padding: '2px 7px', borderRadius: 999, background: 'rgba(244,155,186,0.2)', color: '#ffd2e4' } }, moodLabel),
                      h(
                        'span',
                        {
                          style: {
                            fontSize: 11,
                            fontWeight: 600,
                            padding: '2px 7px',
                            borderRadius: 999,
                            background: 'rgba(130,176,255,0.16)',
                            color: '#cbe0ff',
                          },
                        },
                        `第${state.day || 1}天 ${clock.text} ${clock.icon}${clock.label}`,
                      ),
                      h(
                        'button',
                        {
                          onClick: () => setTab('agents'),
                          title: '点击查看完整 28 天生理周期面板与规则',
                          style: {
                            fontSize: 11,
                            fontWeight: 600,
                            padding: '2px 8px',
                            borderRadius: 999,
                            border: 'none',
                            cursor: 'pointer',
                            background: cyclePhase.id === 'period' ? 'rgba(245,100,130,0.32)' : cyclePhase.id === 'ovulation' ? 'rgba(244,155,186,0.22)' : 'rgba(255,255,255,0.1)',
                            color: cyclePhase.id === 'period' ? '#ffb8c9' : '#f3effa',
                          },
                        },
                        `${cyclePhase.icon} ${cyclePhase.label}`,
                      ),
                    ),
                    h('div', { style: { fontSize: 11, color: 'rgba(255,255,255,0.62)' } }, `${area.icon} ${area.label} · ${zone.icon} ${zone.label} · ${pose.label}`),
                  ),
                ),
                h(
                  'div',
                  { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 } },
                  h('span', { className: 'rb-stat-pill' }, `💕 ${state.affection}`),
                  h('span', { className: 'rb-stat-pill' }, `✨ ${state.obedience}`),
                  h('span', { className: 'rb-stat-pill', style: { color: '#ffd97d' } }, `💰 ${state.coins}`),
                  h(
                    'button',
                    {
                      className: 'rb-btn',
                      disabled: busy,
                      onClick: () => runUiAction('work', 'organize_drafts', '帮林微整理画稿（+80 金币）'),
                      style: { padding: '4px 8px', fontSize: 11, borderColor: 'rgba(255,217,125,0.45)', color: '#ffe39c' },
                    },
                    '+80 画稿',
                  ),
                  h(
                    'button',
                    {
                      className: `rb-btn ${state.phoneOpen ? 'rb-btn-active' : ''}`,
                      disabled: busy,
                      onClick: () => togglePhone(),
                      style: { padding: '4px 8px', fontSize: 11 },
                      title: '打开手机进入虚拟场景（末尾临时挂载微信/朋友圈工具）；收起后立即 0 字隔离',
                    },
                    state.phoneOpen ? '📱 收起手机' : '📱 打开手机',
                  ),
                  h(
                    'button',
                    {
                      className: 'rb-btn',
                      disabled: busy,
                      onClick: () => runUiAction('next_day', '', `时间推进到第 ${(state.day || 1) + 1} 天`),
                      style: { padding: '4px 8px', fontSize: 11, borderColor: 'rgba(130,176,255,0.45)', color: '#bdd6ff' },
                      title: '推进一天，第3~4天进入生理期，体验0工具子系统如何自动生效',
                    },
                    '🌙 睡到明早',
                  ),
                ),
              ),

              // 错误提示条
              error
                ? h(
                    'div',
                    { style: { padding: '8px 14px', background: 'rgba(220,60,60,0.22)', borderBottom: '1px solid rgba(255,120,120,0.3)', fontSize: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
                    h('span', null, `执行出错：${error}`),
                    h('button', { className: 'rb-btn', onClick: () => resume() }, '恢复'),
                  )
                : null,

              // 上部紧凑动态文字立绘与神态卡 + 飘字反馈
              h(
                'div',
                {
                  className: 'rb-portrait-wrap',
                  style: {
                    flex: '0 0 auto',
                    alignItems: 'center',
                    padding: '12px 14px',
                    background: `radial-gradient(circle at 50% 38%, ${textPortrait.moodVis.glow}, transparent 68%)`,
                  },
                },
                h(
                  'div',
                  { className: 'rb-floats', key: `floats-${revision}-${state.step}` },
                  ...(state.lastFloats || []).map((f, idx) =>
                    h(
                      'div',
                      {
                        key: `${state.step}-${idx}`,
                        className: 'rb-float-badge',
                        style: { ...floatToneStyle(f.tone), animationDelay: `${idx * 0.12}s` },
                      },
                      f.text,
                    ),
                  ),
                ),
                h(
                  'div',
                  {
                    style: {
                      width: '100%',
                      padding: '13px 16px',
                      borderRadius: 16,
                      background: 'rgba(18, 16, 28, 0.62)',
                      border: '1px solid rgba(255, 255, 255, 0.13)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 9,
                    },
                  },
                  h(
                    'div',
                    { style: { display: 'flex', alignItems: 'center', gap: 11 } },
                    h(
                      'div',
                      {
                        style: {
                          width: 44,
                          height: 44,
                          borderRadius: 12,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 24,
                          background: 'rgba(255, 255, 255, 0.08)',
                          border: '1px solid rgba(255, 255, 255, 0.14)',
                          flexShrink: 0,
                        },
                      },
                      textPortrait.moodVis.emoji,
                    ),
                    h(
                      'div',
                      { style: { minWidth: 0 } },
                      h('div', { style: { fontSize: 14, fontWeight: 800, color: '#fff' } }, `${area.icon} ${area.label} · ${zone.icon} ${zone.label} · ${pose.label}`),
                      h('div', { style: { fontSize: 12, color: '#ffd5e7', marginTop: 2 } }, `神态【${moodLabel}】：${textPortrait.moodVis.expr}`),
                    ),
                  ),
                  h(
                    'div',
                    { style: { fontSize: 12, lineHeight: 1.6, color: 'rgba(246, 242, 255, 0.88)' } },
                    h('div', null, `${textPortrait.sceneLine}${textPortrait.outfitLine}`),
                    state.currentAction ? h('div', { style: { marginTop: 4, color: '#a8cbff' } }, `此刻动态：${state.currentAction}`) : null,
                    textPortrait.cycleLine ? h('div', { style: { marginTop: 4, color: '#ffb8c9' } }, textPortrait.cycleLine) : null,
                  ),
                  h(
                    'div',
                    { style: { display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 } },
                    ...textPortrait.slots.map((s) =>
                      h(
                        'div',
                        {
                          key: s.label,
                          style: {
                            padding: '4px 7px',
                            borderRadius: 8,
                            fontSize: 11,
                            background: s.active ? 'rgba(244, 155, 186, 0.18)' : 'rgba(255, 255, 255, 0.05)',
                            border: s.active ? '1px solid rgba(244, 155, 186, 0.45)' : '1px solid rgba(255, 255, 255, 0.08)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          },
                          title: `${s.label}：${s.value}`,
                        },
                        h('span', { style: { color: 'rgba(255,255,255,0.52)', marginRight: 4 } }, `${s.label}`),
                        h('strong', { style: { color: s.active ? '#ffd6e8' : '#f3effa' } }, s.value),
                      ),
                    ),
                  ),
                ),
              ),

              // 中部可滚动 Agent 对话列表
              h(
                'div',
                { className: 'rb-chat-feed' },
                ...(state.history || []).map((item, idx) =>
                  h(
                    'div',
                    { key: item.id || `h-${idx}`, style: { display: 'flex', flexDirection: 'column', gap: 6 } },
                    item.step > 0
                      ? h(
                          'div',
                          { className: 'rb-msg-user' },
                          h('div', null, item.playerText),
                          item.kind !== 'chat'
                            ? h('div', { style: { fontSize: 10, color: 'rgba(255,255,255,0.6)', marginTop: 3, textAlign: 'right' } }, '⚡ 按钮直达 · 0 LLM')
                            : null,
                        )
                      : null,
                    (item.executed?.length || item.rejected?.length)
                      ? h(
                          'div',
                          { style: { display: 'flex', flexWrap: 'wrap', gap: 5, justifyContent: 'center' } },
                          ...(item.executed || []).map((ex, i) =>
                            h(
                              'span',
                              {
                                key: `ex-${i}`,
                                style: { fontSize: 11, padding: '2px 8px', borderRadius: 999, background: 'rgba(130, 224, 170, 0.14)', border: '1px solid rgba(130, 224, 170, 0.3)', color: '#aef5c8' },
                              },
                              `✓ ${ex}`,
                            ),
                          ),
                          ...(item.rejected || []).map((rj, i) =>
                            h(
                              'span',
                              {
                                key: `rj-${i}`,
                                style: { fontSize: 11, padding: '2px 8px', borderRadius: 999, background: 'rgba(245, 114, 114, 0.16)', border: '1px solid rgba(245, 114, 114, 0.35)', color: '#ffbaba' },
                              },
                              `✗ ${rj}`,
                            ),
                          ),
                        )
                      : null,
                    item.speech
                      ? h(
                          'div',
                          { className: 'rb-msg-npc' },
                          h(
                            'div',
                            { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4, fontSize: 11 } },
                            h('span', { style: { color: '#f5a5c8', fontWeight: 700 } }, '林微'),
                            h(
                              'span',
                              { style: { color: 'rgba(255,255,255,0.45)' } },
                              item.usedAi ? '✨ 林微 Agent' : item.step === 0 ? '开场' : '⚡ 程序即时',
                            ),
                          ),
                          h('div', null, item.speech),
                        )
                      : null,
                  ),
                ),
                busy
                  ? h(
                      'div',
                      { className: 'rb-msg-npc', style: { opacity: 0.8 } },
                      h('span', { className: 'rb-busy-dot', style: { marginRight: 6 } }),
                      '林微 Agent 正在思考与调用工具…',
                    )
                  : null,
                h('div', { ref: chatEndRef }),
              ),

              // 快捷语义短句
              h(
                'div',
                { style: { display: 'flex', flexWrap: 'wrap', gap: 6, padding: '0 14px 8px' } },
                ...(state.phoneOpen
                  ? [
                      '发一条朋友圈记录一下今天的心情吧',
                      '去评论一下苏晴刚发的那条咖啡馆朋友圈吧',
                      '在微信里给我发句悄悄话',
                      '给苏晴发条微信约她周末去喝手冲',
                    ]
                  : [
                      '出门去街角咖啡馆喝杯热拿铁吧',
                      '我们去游乐场坐摩天轮好不好',
                      '去画室看看你刚画好的草稿吧',
                      '帮我捏捏肩，今天好累呀',
                    ]).map((phrase) =>
                  h(
                    'button',
                    {
                      key: phrase,
                      className: 'rb-chip',
                      disabled: busy,
                      onClick: () => sendChat(phrase),
                    },
                    `💬 ${phrase}`,
                  ),
                ),
              ),

              // 底部自然语言输入框
              h(
                'div',
                { className: 'rb-input-bar' },
                h('input', {
                  className: 'rb-input',
                  value: draft,
                  disabled: busy,
                  placeholder: '对林微说话（仅喂隔离后的极简体感 + 眼前场景菜单）…',
                  onChange: (e) => setDraft(e.target.value),
                  onKeyDown: (e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      sendChat()
                    }
                  },
                }),
                h(
                  'button',
                  { className: 'rb-btn rb-btn-primary', disabled: busy || !draft.trim(), onClick: () => sendChat() },
                  busy ? '处理中…' : '发送',
                ),
              ),
            ),

            // ==================== 右侧：程序控制台 & 上下文隔离透视 ====================
            h(
              'div',
              { className: 'rb-glass rb-deck' },

              h(
                'div',
                {
                  style: {
                    padding: '10px 12px',
                    borderBottom: '1px solid rgba(255,255,255,0.08)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    background: 'rgba(12,12,18,0.4)',
                  },
                },
                h(
                  'div',
                  { style: { fontSize: 11, color: 'rgba(255,255,255,0.72)' } },
                  `🧠 对话 ${state.agentStats?.linweiCalls || 0} · 物理 ${(state.agentStats?.selfActCalls || 0) + (state.agentStats?.itemActCalls || 0) + (state.agentStats?.socialActCalls || 0)} · 心智 ${(state.agentStats?.feelCalls || 0) + (state.agentStats?.recallCalls || 0)}`,
                ),
                h(
                  'button',
                  {
                    className: `rb-btn ${askLinweiOnClick ? 'rb-btn-active' : ''}`,
                    style: { padding: '4px 9px', fontSize: 11 },
                    onClick: () => setAskLinweiOnClick((v) => !v),
                  },
                  askLinweiOnClick ? '🤖 按钮联动林微：开' : '⚡ 按钮纯程序：快',
                ),
              ),

              h(
                'div',
                { className: 'rb-tabs' },
                ...[
                  ['room', '🗺️ 地图'],
                  ['phone', state.phoneOpen ? '📱 手机●' : '📱 手机'],
                  ['wardrobe', '👗 衣柜'],
                  ['shop', '🛍️ 商店'],
                  ['agents', '🧠 隔离'],
                ].map(([id, label]) =>
                  h(
                    'button',
                    {
                      key: id,
                      className: `rb-btn ${tab === id ? 'rb-btn-active' : ''}`,
                      style: { padding: '7px 3px', fontSize: 11 },
                      onClick: () => setTab(id),
                    },
                    label,
                  ),
                ),
              ),

              h(
                'div',
                { className: 'rb-tab-body' },

                // --- Tab 1: 两级世界地图（家里 6 处 + 屋外 4 处）与互动 ---
                tab === 'room'
                  ? [
                      h(
                        'div',
                        { key: 'zones-home', className: 'rb-card' },
                        h('div', { className: 'rb-section-title' }, h('span', null, '🏠 家里（6 个房间）'), h('span', null, area.id === 'home' ? `当前：${zone.label}` : '点击回家')),
                        h(
                          'div',
                          { className: 'rb-grid-2' },
                          ...Object.values(catalog.zones)
                            .filter((z) => z.area === 'home')
                            .map((z) => {
                              const active = state.location === z.id
                              const locked =
                                (z.minAffection && state.affection < z.minAffection) ||
                                (z.id === 'bedroom' && state.affection < 35 && state.obedience < 25)
                              return h(
                                'button',
                                {
                                  key: z.id,
                                  className: `rb-btn ${active ? 'rb-btn-active' : ''}`,
                                  disabled: busy,
                                  style: { textAlign: 'left', padding: '8px 10px' },
                                  onClick: () => runUiAction('move', z.id, `移动到家里·${z.label}`),
                                },
                                h('div', { style: { fontSize: 12, fontWeight: 700 } }, `${z.icon} ${z.label}${locked ? ' 🔒' : ''}`),
                                h('div', { style: { fontSize: 10, color: 'rgba(255,255,255,0.55)', marginTop: 2 } }, z.desc.slice(0, 13) + '…'),
                              )
                            }),
                        ),
                      ),
                      h(
                        'div',
                        { key: 'zones-outside', className: 'rb-card' },
                        h('div', { className: 'rb-section-title' }, h('span', null, '🌆 屋外城市（4 处地点）'), h('span', null, area.id === 'outside' ? `当前：${zone.label}` : '点击出门')),
                        h(
                          'div',
                          { className: 'rb-grid-2' },
                          ...Object.values(catalog.zones)
                            .filter((z) => z.area === 'outside')
                            .map((z) => {
                              const active = state.location === z.id
                              const coldBlocked = cyclePhase.id === 'period' && !state.outfit?.outer
                              return h(
                                'button',
                                {
                                  key: z.id,
                                  className: `rb-btn ${active ? 'rb-btn-active' : ''}`,
                                  disabled: busy,
                                  style: { textAlign: 'left', padding: '8px 10px' },
                                  onClick: () => runUiAction('move', z.id, `出门去${z.label}`),
                                },
                                h('div', { style: { fontSize: 12, fontWeight: 700 } }, `${z.icon} ${z.label}${coldBlocked ? ' 🩸' : ''}`),
                                h('div', { style: { fontSize: 10, color: 'rgba(255,255,255,0.55)', marginTop: 2 } }, coldBlocked ? '生理期需先穿外套' : z.desc.slice(0, 13) + '…'),
                              )
                            }),
                        ),
                      ),
                      h(
                        'div',
                        { key: 'social', className: 'rb-card' },
                        h('div', { className: 'rb-section-title' }, h('span', null, '💞 亲密互动（social_act · 生理期拥抱门槛降低）')),
                        h(
                          'div',
                          { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 } },
                          ...[
                            ['pat', '🤲 轻拍安慰', 0],
                            ['hold_hand', '🤝 牵手', 45],
                            ['hug', '🫂 拥抱', cyclePhase.id === 'period' ? 45 : 55],
                          ].map(([actId, label, need]) =>
                            h(
                              'button',
                              {
                                key: actId,
                                className: 'rb-btn',
                                disabled: busy,
                                style: { padding: '8px 6px', fontSize: 11 },
                                onClick: () => runUiAction(actId, '玩家', label),
                              },
                              `${state.affection < need ? '🔒 ' : ''}${label}`,
                            ),
                          ),
                        ),
                      ),
                      h(
                        'div',
                        { key: 'poses', className: 'rb-card' },
                        h('div', { className: 'rb-section-title' }, h('span', null, '姿势指令（含好感/生理期校验）'), h('span', null, pose.label)),
                        h(
                          'div',
                          { className: 'rb-grid-2' },
                          ...Object.values(catalog.poses).map((p) => {
                            const active = state.pose === p.id
                            const locked = state.affection < p.minAffection || state.obedience < p.minObedience || (cyclePhase.id === 'period' && p.active)
                            return h(
                              'button',
                              {
                                key: p.id,
                                className: `rb-btn ${active ? 'rb-btn-active' : ''}`,
                                disabled: busy,
                                style: { textAlign: 'left', padding: '8px 10px' },
                                onClick: () => runUiAction('pose', p.id, `摆出姿势：${p.label}`),
                              },
                              h('div', { style: { fontSize: 12, fontWeight: 700 } }, `${locked ? '🔒 ' : ''}${p.label}`),
                              h(
                                'div',
                                { style: { fontSize: 10, color: 'rgba(255,255,255,0.55)', marginTop: 2 } },
                                cyclePhase.id === 'period' && p.active
                                  ? '🩸 生理期不适合'
                                  : p.minAffection || p.minObedience
                                    ? `需好感 ${p.minAffection} / 服从 ${p.minObedience}`
                                    : '随时可用',
                              ),
                            )
                          }),
                        ),
                      ),
                    ]
                  : null,

                // --- Tab 1.5: 手机虚拟场景（微信 + 朋友圈） ---
                tab === 'phone'
                  ? [
                      h(
                        'div',
                        { key: 'phone-banner', className: 'rb-card' },
                        h(
                          'div',
                          { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
                          h(
                            'div',
                            null,
                            h('div', { style: { fontSize: 12, fontWeight: 700, color: state.phoneOpen ? '#9ef0b8' : '#ffd97d' } }, state.phoneOpen ? '📱 手机场景已激活（末尾已挂载 3 个手机工具）' : '📱 手机已收起（当前 0 字隔离）'),
                            h('div', { style: { fontSize: 10, color: 'rgba(255,255,255,0.58)', marginTop: 2 } }, '打开手机后，林微可直接发微信、发朋友圈、评论动态'),
                          ),
                          h(
                            'button',
                            {
                              className: `rb-btn ${state.phoneOpen ? '' : 'rb-btn-primary'}`,
                              disabled: busy,
                              style: { padding: '5px 10px', fontSize: 11, flexShrink: 0 },
                              onClick: () => togglePhone(),
                            },
                            state.phoneOpen ? '收起手机' : '打开手机',
                          ),
                        ),
                      ),
                      h(
                        'div',
                        { key: 'wechat-msgs', className: 'rb-card' },
                        h('div', { className: 'rb-section-title' }, h('span', null, '💬 微信消息'), h('span', null, `${(state.phone?.messages || []).length} 条`)),
                        ...(state.phone?.messages || [])
                          .slice(-6)
                          .map((m) =>
                            h(
                              'div',
                              { key: m.id, style: { padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: 12 } },
                              h('div', { style: { fontSize: 10, color: '#a8cbff' } }, `${m.from} → ${m.to} · 第${m.day}天`),
                              h('div', { style: { marginTop: 2, color: '#fff' } }, m.text),
                            ),
                          ),
                      ),
                      h(
                        'div',
                        { key: 'moments-list', className: 'rb-card' },
                        h('div', { className: 'rb-section-title' }, h('span', null, '📸 朋友圈'), h('span', null, `${(state.phone?.moments || []).length} 条`)),
                        ...(state.phone?.moments || []).map((m) =>
                          h(
                            'div',
                            { key: m.id, style: { padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.08)', fontSize: 12 } },
                            h(
                              'div',
                              { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 } },
                              h('strong', { style: { color: '#ffc2dc' } }, `${m.author} · ${m.id}`),
                              h(
                                'button',
                                {
                                  className: 'rb-btn',
                                  disabled: busy,
                                  style: { padding: '2px 8px', fontSize: 10 },
                                  onClick: () => runUiAction('like_moment', m.id, `点赞 ${m.author} 的朋友圈`),
                                },
                                `👍 ${(m.likes || []).length}`,
                              ),
                            ),
                            h('div', { style: { lineHeight: 1.55, color: '#f6f2ff' } }, m.text),
                            m.photo
                              ? h('div', { style: { fontSize: 10, color: 'rgba(255,255,255,0.55)', marginTop: 4, padding: '3px 7px', borderRadius: 6, background: 'rgba(255,255,255,0.05)', display: 'inline-block' } }, `🖼️ ${m.photo}`)
                              : null,
                            (m.comments || []).length
                              ? h(
                                  'div',
                                  { style: { marginTop: 6, padding: '6px 8px', borderRadius: 8, background: 'rgba(0,0,0,0.25)', fontSize: 11, display: 'flex', flexDirection: 'column', gap: 3 } },
                                  ...m.comments.map((c, ci) =>
                                    h('div', { key: `${m.id}-c-${ci}` }, h('strong', { style: { color: '#a8cbff' } }, `${c.author}：`), c.text),
                                  ),
                                )
                              : null,
                          ),
                        ),
                      ),
                    ]
                  : null,

                // --- Tab 2: 衣柜 ---
                tab === 'wardrobe'
                  ? [
                      h(
                        'div',
                        { key: 'current-outfit', className: 'rb-card' },
                        h('div', { className: 'rb-section-title' }, h('span', null, '当前穿着（生理期脱外套会被拦截）')),
                        ...['outer', 'top', 'bottom', 'accessory'].map((slot) => {
                          const slotNames = { outer: '外套', top: '上装', bottom: '下装', accessory: '鞋袜/配饰' }
                          const itemId = state.outfit?.[slot]
                          const item = itemId ? catalog.clothing[itemId] : null
                          const canRemove = (slot === 'outer' || slot === 'accessory') && Boolean(item)
                          const canPutBackOuter = slot === 'outer' && !item
                          return h(
                            'div',
                            {
                              key: slot,
                              style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '7px 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: 12 },
                            },
                            h(
                              'div',
                              null,
                              h('span', { style: { color: 'rgba(255,255,255,0.55)', marginRight: 6 } }, `${slotNames[slot]}:`),
                              h('strong', null, item ? item.name : '已脱下 / 无'),
                            ),
                            canRemove
                              ? h(
                                  'button',
                                  {
                                    className: 'rb-btn',
                                    disabled: busy,
                                    style: { padding: '4px 10px', fontSize: 11, borderColor: 'rgba(244,155,186,0.55)', color: '#ffd5e7' },
                                    onClick: () => runUiAction('remove', slot, `脱下${item.name}`),
                                  },
                                  '脱下',
                                )
                              : canPutBackOuter
                                ? h(
                                    'button',
                                    {
                                      className: 'rb-btn',
                                      disabled: busy,
                                      style: { padding: '4px 10px', fontSize: 11 },
                                      onClick: () => runUiAction('wear', 'cardigan_cream', '穿上奶白针织开衫'),
                                    },
                                    '穿回开衫',
                                  )
                                : h('span', { style: { fontSize: 11, color: 'rgba(255,255,255,0.35)' } }, '基础穿着'),
                          )
                        }),
                      ),
                      h(
                        'div',
                        { key: 'owned-clothes', className: 'rb-card' },
                        h('div', { className: 'rb-section-title' }, h('span', null, '已有衣柜'), h('span', null, `${(state.ownedClothes || []).length} 件`)),
                        h(
                          'div',
                          { className: 'rb-grid-2' },
                          ...(state.ownedClothes || []).map((id) => {
                            const c = catalog.clothing[id]
                            if (!c) return null
                            const wearing = state.outfit?.[c.slot] === id
                            return h(
                              'button',
                              {
                                key: id,
                                className: `rb-btn ${wearing ? 'rb-btn-active' : ''}`,
                                disabled: busy || wearing,
                                style: { textAlign: 'left', padding: '8px 10px' },
                                onClick: () => runUiAction('wear', id, `换上${c.name}`),
                              },
                              h('div', { style: { fontSize: 12, fontWeight: 700 } }, c.name),
                              h('div', { style: { fontSize: 10, color: 'rgba(255,255,255,0.55)', marginTop: 2 } }, wearing ? '✓ 穿着中' : '点击换上'),
                            )
                          }),
                        ),
                      ),
                    ]
                  : null,

                // --- Tab 3: 商店 ---
                tab === 'shop'
                  ? [
                      h(
                        'div',
                        { key: 'gifts', className: 'rb-card' },
                        h('div', { className: 'rb-section-title' }, h('span', null, '🎁 送礼物（生理期热饮双倍好感）'), h('span', null, `💰 ${state.coins}`)),
                        ...Object.values(catalog.gifts).map((g) =>
                          h(
                            'div',
                            {
                              key: g.id,
                              style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.06)' },
                            },
                            h(
                              'div',
                              null,
                              h('div', { style: { fontSize: 12, fontWeight: 700 } }, `${g.name} · 💰${g.price}${cyclePhase.id === 'period' && g.warm ? ' 🔥双倍' : ''}`),
                              h('div', { style: { fontSize: 10, color: 'rgba(255,255,255,0.58)' } }, g.desc),
                            ),
                            h(
                              'button',
                              {
                                className: 'rb-btn rb-btn-primary',
                                disabled: busy || state.coins < g.price,
                                style: { padding: '5px 10px', fontSize: 11 },
                                onClick: () => runUiAction('buy', g.id, `送出${g.name}`),
                              },
                              '购买送出',
                            ),
                          ),
                        ),
                      ),
                      h(
                        'div',
                        { key: 'shop-clothes', className: 'rb-card' },
                        h('div', { className: 'rb-section-title' }, h('span', null, '👗 服装商店')),
                        ...Object.values(catalog.clothing)
                          .filter((c) => c.price > 0)
                          .map((c) => {
                            const owned = (state.ownedClothes || []).includes(c.id)
                            return h(
                              'div',
                              {
                                key: c.id,
                                style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.06)' },
                              },
                              h(
                                'div',
                                null,
                                h('div', { style: { fontSize: 12, fontWeight: 700 } }, `${c.name} · 💰${c.price}`),
                                h('div', { style: { fontSize: 10, color: 'rgba(255,255,255,0.58)' } }, `${c.tag} · 好感 +${c.affection || 5}`),
                              ),
                              h(
                                'button',
                                {
                                  className: `rb-btn ${owned ? '' : 'rb-btn-primary'}`,
                                  disabled: busy || (!owned && state.coins < c.price),
                                  style: { padding: '5px 10px', fontSize: 11 },
                                  onClick: () => runUiAction('buy', c.id, owned ? `换上${c.name}` : `购买并换上${c.name}`),
                                },
                                owned ? '直接换上' : '买下试穿',
                              ),
                            )
                          }),
                      ),
                    ]
                  : null,

                // --- Tab 4: 生理周期 & 上下文隔离透视 ---
                tab === 'agents'
                  ? [
                      h(
                        'div',
                        { key: 'cycle-panel', className: 'rb-card' },
                        h(
                          'div',
                          { className: 'rb-section-title' },
                          h('span', null, `${cyclePhase.icon} 28 天生理周期系统（纯程序托管 · 0 LLM）`),
                          h('span', { style: { color: '#ffc2dc' } }, cyclePhase.label),
                        ),
                        // 28 天进度条（按 5 阶段分段着色）
                        h(
                          'div',
                          { style: { display: 'grid', gridTemplateColumns: 'repeat(28, 1fr)', gap: 2, marginBottom: 8 } },
                          ...Array.from({ length: 28 }, (_, i) => {
                            const d = i + 1
                            const isCur = d === (cyclePhase.cycleDay || 1)
                            const bg = d <= 5
                              ? 'rgba(245, 100, 130, 0.78)'
                              : d <= 12
                                ? 'rgba(255, 255, 255, 0.16)'
                                : d <= 16
                                  ? 'rgba(244, 155, 186, 0.65)'
                                  : d <= 24
                                    ? 'rgba(130, 210, 165, 0.25)'
                                    : 'rgba(168, 140, 245, 0.6)'
                            return h('div', {
                              key: d,
                              title: `周期第 ${d} 天`,
                              style: {
                                height: isCur ? 14 : 9,
                                borderRadius: 3,
                                background: bg,
                                outline: isCur ? '2px solid #fff' : 'none',
                                alignSelf: 'center',
                              },
                            })
                          }),
                        ),
                        h(
                          'div',
                          { style: { fontSize: 11, color: 'rgba(255,255,255,0.78)', lineHeight: 1.55, marginBottom: 8 } },
                          h('div', null, cyclePhase.daysToPeriod === 0 ? '🩸 当前正处于经期中（第 ' + cyclePhase.cycleDay + '/5 天）' : `📅 距离下次经期还有 ${cyclePhase.daysToPeriod} 天`),
                          ...(cyclePhase.effects || []).map((ef, idx) => h('div', { key: `ef-${idx}`, style: { color: 'rgba(255,255,255,0.65)' } }, `• ${ef}`)),
                        ),
                        h(
                          'div',
                          { style: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5 } },
                          ...[
                            ['period', '🩸 经期'],
                            ['follicular', '☀️ 平时'],
                            ['ovulation', '🌸 排卵'],
                            ['pms', '🌙 经前'],
                          ].map(([key, label]) =>
                            h(
                              'button',
                              {
                                key,
                                className: `rb-btn ${cyclePhase.id === key ? 'rb-btn-active' : ''}`,
                                disabled: busy,
                                style: { padding: '5px 4px', fontSize: 10 },
                                onClick: () => runUiAction('jump_cycle', key, `体验周期阶段：${label}`),
                              },
                              label,
                            ),
                          ),
                        ),
                      ),
                      h(
                        'div',
                        { key: 'iso-summary', className: 'rb-card' },
                        h('div', { className: 'rb-section-title' }, h('span', null, '6 基础工具 + 1 场景动态工具壳')),
                        h(
                          'div',
                          { style: { fontSize: 11, color: 'rgba(255,255,255,0.78)', lineHeight: 1.6 } },
                          h('div', null, `• self_act / item_act / social_act — ${(state.agentStats?.selfActCalls || 0) + (state.agentStats?.itemActCalls || 0) + (state.agentStats?.socialActCalls || 0)} 次`),
                          h('div', { style: { color: '#ffe39c' } }, `• use_scene_tool（末尾动态场景工具）— ${state.agentStats?.sceneToolCalls || 0} 次`),
                          h('div', null, `• feel / recall / speak — ${(state.agentStats?.feelCalls || 0) + (state.agentStats?.recallCalls || 0)} 次`),
                        ),
                      ),
                      h(
                        'div',
                        { key: 'iso-report', className: 'rb-card' },
                        h('div', { className: 'rb-section-title' }, h('span', null, '本轮上下文隔离报告'), h('span', null, lastTrace ? `第 ${lastTrace.step} 步` : '未触发')),
                        lastTrace?.isolation
                          ? h(
                              'div',
                              { style: { display: 'flex', flexDirection: 'column', gap: 6, fontSize: 11, lineHeight: 1.5 } },
                              h(
                                'div',
                                null,
                                h('strong', { style: { color: '#9ef0b8' } }, '✓ 0 字隔离模块：'),
                                (lastTrace.isolation.isolatedModules || []).map((m) => m.title).join('、') || '无',
                              ),
                              h(
                                'div',
                                null,
                                h('strong', { style: { color: '#a8cbff' } }, '👁️ 注入体感模块：'),
                                (lastTrace.isolation.activeModules || []).map((m) => m.title).join('、') || '无',
                              ),
                              h(
                                'div',
                                null,
                                h('strong', { style: { color: '#ffe39c' } }, '🧩 本轮末尾挂载的场景工具：'),
                                (lastTrace.isolation.sceneTools || []).length
                                  ? lastTrace.isolation.sceneTools.map((t) => t.name).join('、')
                                  : '无（当前场景仅用基础工具）',
                              ),
                              h(
                                'div',
                                null,
                                h('strong', { style: { color: '#ffd97d' } }, '📚 记忆隔离：'),
                                `${lastTrace.isolation.memoryCountHidden} 条长期记忆未塞进上下文（仅调 recall 时按需查）`,
                              ),
                              lastTrace.linwei?.promptPreview
                                ? h(
                                    'div',
                                    null,
                                    h('strong', { style: { color: '#ffc2dc' } }, `📨 实际发给林微的精简 Prompt（${lastTrace.linwei.promptChars} 字）：`),
                                    h('pre', { className: 'rb-pre' }, lastTrace.linwei.promptPreview),
                                  )
                                : h('div', { style: { color: 'rgba(255,255,255,0.55)' } }, '本步为纯程序按钮，未调用 LLM（0 字上下文）。'),
                            )
                          : h('div', { style: { fontSize: 12, color: 'rgba(255,255,255,0.5)' } }, '发一句话或点「过一天」，这里会实时展示哪些子系统被 0 字隔离、哪些按场景注入了体感。'),
                      ),
                      h(
                        'div',
                        { key: 'memories', className: 'rb-card' },
                        h('div', { className: 'rb-section-title' }, h('span', null, '📚 程序记忆库（默认隔离，recall 按需查）'), h('span', null, `${(state.memories || []).length} 条`)),
                        ...(state.memories || [])
                          .slice(-6)
                          .reverse()
                          .map((m) =>
                            h(
                              'div',
                              { key: m.id, style: { padding: '5px 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: 11 } },
                              h('span', { style: { color: '#a8cbff', marginRight: 6 } }, `第${m.day}天`),
                              h('span', null, m.text),
                            ),
                          ),
                      ),
                    ]
                  : null,
              ),
            ),
          )
        }

        ui.registerGameModeView({
          name: 'room-sim',
          presentation: 'page',
          lobby: RoomLobby,
          render: RoomGameView,
        })
      },
    }
  },
})
