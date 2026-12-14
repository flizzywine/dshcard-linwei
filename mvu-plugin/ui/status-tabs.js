// 《同居女友（林微）· MVU》状态栏 4 个信息页签渲染器（概览 / 时空作息 / 关系周期 / 记忆穿搭）

function renderOverviewTab({
  ext,
  day,
  clock,
  heroLoc,
  linweiLoc,
  presence,
  tasks,
  doneCount,
  pendingAppointments,
  completedAppointments,
  apptText,
}) {
  return h(React.Fragment, null,
    h('div', { className: 'lw-card' },
      h('div', { className: 'lw-card-hd' },
        h('span', null, '空间与在场'),
        h('span', { className: 'lw-card-sub' }, presence === '同处一室' ? '同处一室 · 可当面互动' : `${presence} · 非同室`)),
      h('div', { className: 'lw-ov-loc' },
        h('div', { className: 'lw-loc-box' },
          h('span', { className: 'lw-loc-who' }, '陈言（你）'),
          h('span', { className: 'lw-loc-name' }, heroLoc)),
        h('div', { className: 'lw-loc-box' },
          h('span', { className: 'lw-loc-who' }, '林微'),
          h('span', { className: 'lw-loc-name' }, linweiLoc)))),

    h('div', { className: 'lw-card' },
      h('div', { className: 'lw-card-hd' },
        h('span', null, '当前阶段任务'),
        h('span', { className: 'lw-card-sub' }, `${doneCount}/${tasks.length} 已达成`)),
      h(TaskList, { list: tasks })),

    h('div', { className: 'lw-card' },
      h('div', { className: 'lw-card-hd' },
        h('span', null, '📅 日程与约定'),
        h('span', { className: 'lw-card-sub' }, pendingAppointments.length > 0 ? `${pendingAppointments.length} 项待办` : '暂无待办')),
      h(AppointmentList, {
        list: pendingAppointments,
        completedList: completedAppointments,
        nowDay: Number(day) || 1,
        nowClock: clock,
      }),
      h(OutfitTags, { text: ext.当前衣着简述 }),
      apptText && pendingAppointments.length === 0 ? h('div', { className: 'lw-appt-box has-appt' }, `备忘约定：${apptText}`) : null))
}

function renderSpaceTab({
  day,
  clock,
  heroLoc,
  linweiLoc,
  presence,
  pendingAppointments,
  completedAppointments,
  schedRows,
  activeLabel,
}) {
  const hasUnifiedSchedule = pendingAppointments.length > 0 || completedAppointments.length > 0
  return h(React.Fragment, null,
    h('div', { className: 'lw-card' },
      h('div', { className: 'lw-card-hd' },
        h('span', null, '公寓与街区位置指示'),
        h('span', { className: 'lw-card-sub' }, presence)),
      h('div', { className: 'lw-zone-label' }, '公寓室内'),
      h(RoomGrid, { rooms: HOME_ROOMS, heroLoc, linweiLoc }),
      h('div', { className: 'lw-zone-label' }, '城市室外'),
      h(RoomGrid, { rooms: OUT_ROOMS, heroLoc, linweiLoc })),

    hasUnifiedSchedule || schedRows.length === 0
      ? h('div', { className: 'lw-card' },
          h('div', { className: 'lw-card-hd' },
            h('span', null, '📅 日程与约定时间轴'),
            h('span', { className: 'lw-card-sub' }, pendingAppointments.length > 0 ? `${pendingAppointments.length} 项待办` : `第 ${day} 天 ${clock}`)),
          h(AppointmentList, {
            list: pendingAppointments,
            completedList: completedAppointments,
            nowDay: Number(day) || 1,
            nowClock: clock,
          }))
      : h('div', { className: 'lw-card' },
          h('div', { className: 'lw-card-hd' },
            h('span', null, '今日作息时间轴'),
            h('span', { className: 'lw-card-sub' }, `当前时段 ${activeLabel}`)),
          h('div', { className: 'lw-sched-list' },
            schedRows.map(r => h('div', { key: r.key, className: 'lw-sched-row' + (r.isNow ? ' now' : '') },
              h('span', { className: 'lw-sched-time' }, r.timeText),
              h('span', null, r.desc))))))
}

function renderRelationTab({ stageIdx, cap, tasks, cyclePhase, cycleDay, sensation, quietSensation }) {
  return h(React.Fragment, null,
    h('div', { className: 'lw-card' },
      h('div', { className: 'lw-card-hd' },
        h('span', null, '四阶段关系进程'),
        h('span', { className: 'lw-card-sub' }, `当前上限 ${cap} / 100`)),
      h('div', { className: 'lw-stage-track' },
        STAGES.map(st => {
          const cls = st.idx < stageIdx ? 'done' : st.idx === stageIdx ? 'current' : 'locked'
          return h('div', { key: st.idx, className: `lw-stage-node ${cls}` },
            h('div', { className: 'lw-stage-idx' }, `${st.idx < stageIdx ? '✓ ' : ''}阶段 ${st.idx}`),
            h('div', { className: 'lw-stage-name' }, st.name),
            h('div', { className: 'lw-stage-cap' }, `上限 ${st.cap}`))
        })),
      h(TaskList, { list: tasks })),

    h('div', { className: 'lw-card' },
      h('div', { className: 'lw-card-hd' },
        h('span', null, '28 天生理周期'),
        h('span', { className: 'lw-card-sub' }, `${cyclePhase} · 第 ${cycleDay}/28 天`)),
      h('div', { className: 'lw-cycle-legend' },
        CYCLE_PHASES.map(p => {
          const active = p.name === cyclePhase
          return h('div', {
            key: p.name,
            className: 'lw-cycle-item' + (active ? ' active' : ''),
            style: { '--phase-color': p.color },
          },
            h('span', null, p.name),
            h('span', { className: 'lw-cycle-days' }, p.days),
            active ? h('span', { className: 'lw-cycle-badge' }, `当前 · 第 ${cycleDay} 天`) : null)
        })),
      h('div', { className: 'lw-cycle-note' + (quietSensation ? ' quiet' : '') },
        quietSensation ? '当前处于平稳期，作息与状态如常。' : `体感提示：${sensation}`)))
}

function renderMemoryTab({ day, clock, ext, pendingAppointments, completedAppointments, apptText, memories }) {
  return h(React.Fragment, null,
    h('div', { className: 'lw-card' },
      h('div', { className: 'lw-card-hd' },
        h('span', null, '📅 日程与约定'),
        h('span', { className: 'lw-card-sub' }, pendingAppointments.length > 0 ? `${pendingAppointments.length} 项待办` : `第 ${day} 天 ${clock}`)),
      h(AppointmentList, {
        list: pendingAppointments,
        completedList: completedAppointments,
        nowDay: Number(day) || 1,
        nowClock: clock,
      })),

    h('div', { className: 'lw-card' },
      h('div', { className: 'lw-card-hd' },
        h('span', null, '当前衣着'),
        h('span', { className: 'lw-card-sub' }, '跨日自动换装 / 剧情覆写')),
      h(OutfitTags, { text: ext.当前衣着简述 }),
      apptText && pendingAppointments.length === 0
        ? h('div', { className: 'lw-appt-box has-appt' }, `备忘约定：${apptText}`)
        : null),

    h('div', { className: 'lw-card' },
      h('details', { className: 'lw-mem-details', open: true },
        h('summary', null,
          h('span', null, '关键记忆时间线'),
          h('span', { className: 'lw-card-sub' }, `${memories.length} 条`)),
        h('ul', { className: 'lw-mem-list' },
          memories.length === 0
            ? h('li', { className: 'lw-mem-item' }, '暂无关键记忆记录。')
            : memories.map((item, i) => h('li', { key: `m${i}`, className: 'lw-mem-item' }, String(item)))))))
}
