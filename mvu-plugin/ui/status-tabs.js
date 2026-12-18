// 林微个人状态、两人时空与关系进度

function renderAffection({ aff, cap }) {
  const hasScore = Number.isFinite(aff)
  const hasCap = Number.isFinite(cap)
  const reachedCap = hasScore && hasCap && aff >= cap && cap < 100
  return h('span', null,
    h('span', { className: 'lw-aff-meta' },
      h('span', null, '♥ 好感度'),
      h('span', { className: 'lw-aff-val' },
        hasScore ? aff : '—', hasCap && ` / ${cap}`, reachedCap && '（已达上限）')),
    h('span', { className: 'lw-bar-track', 'aria-hidden': true },
      hasScore && h('span', { className: 'lw-bar-fill', style: { width: `${aff}%` } }),
      hasCap && cap < 100 && h('span', { className: 'lw-bar-cap-mark', style: { left: `${cap}%` } })))
}

function renderStatusOverview({ clock, date, slot, heroLoc, linweiLoc, aff, cap }) {
  const sameLocation = heroLoc !== '—' && heroLoc === linweiLoc
  const place = (label, value, color) => h('span', { className: `lw-pill lw-pill-${color}` },
    h('span', { className: 'lw-place-label' }, label),
    h('span', { className: 'lw-place-name' }, value))
  return h('span', { className: 'lw-hero' },
    h('span', { className: 'lw-clock-col' },
      date && h('span', { className: 'lw-date-meta' }, date),
      h('span', { className: 'lw-clock-row' },
        h('span', { className: 'lw-clock' }, clock),
        slot && h('span', { className: 'lw-pill lw-pill-violet' }, slot)),
      h('span', { className: 'lw-hero-places' },
        sameLocation
          ? place('两人同在', heroLoc, 'emerald')
          : h(React.Fragment, null,
              place('陈言', heroLoc, 'violet'),
              place('林微', linweiLoc, 'rose')))),
    renderAffection({ aff, cap }))
}

function renderAgendaTab({ scenes, pendingAppointments, completedAppointments, heroRoutine, paydays }) {
  return h('div', { className: 'lw-card' },
    h('div', { className: 'lw-card-hd' }, '日程与约定'),
    h(AppointmentList, { scenes, list: pendingAppointments, completedList: completedAppointments, heroRoutine, paydays }))
}

function renderLinweiTab({ outfit, cyclePhase, cycleDay, sensation }) {
  const quiet = !sensation || sensation === '平稳'
  return h(React.Fragment, null,
    h('div', { className: 'lw-card' },
      h('div', { className: 'lw-card-hd' }, '当前衣着'),
      h(OutfitTags, { text: outfit })),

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
            active ? h('span', { className: 'lw-cycle-badge' }, '当前') : null)
        })),
      h('div', { className: 'lw-cycle-note' + (quiet ? ' quiet' : '') },
        quiet ? '当前处于平稳期，作息与状态如常。' : `体感提示：${sensation}`)))
}

function renderRelationshipTab({
  slot, heroLoc, linweiLoc, presence, stageIdx, stageName, aff, cap, tasks,
}) {
  const doneCount = tasks.filter(item => item.done).length
  return h(React.Fragment, null,
    h('div', { className: 'lw-card' },
      h('div', { className: 'lw-card-hd' },
        h('span', null, slot ? `${slot} · 在场状态` : '在场状态'),
        h('span', { className: 'lw-card-sub' }, presence)),
      h('details', { className: 'lw-status-details' },
        h('summary', null, '查看公寓与街区位置'),
        h('div', { className: 'lw-zone-label' }, '公寓室内'),
        h(RoomGrid, { rooms: HOME_ROOMS, heroLoc, linweiLoc }),
        h('div', { className: 'lw-zone-label' }, '城市室外'),
        h(RoomGrid, { rooms: OUT_ROOMS, heroLoc, linweiLoc }))),

    h('div', { className: 'lw-card' },
      h('div', { className: 'lw-card-hd' },
        h('span', null, `阶段 ${stageIdx}/4 · ${stageName}`)),
      renderAffection({ aff, cap })),

    h('div', { className: 'lw-card' },
      h('div', { className: 'lw-card-hd' },
        h('span', null, '当前阶段任务'),
        h('span', { className: 'lw-card-sub' }, `${doneCount}/${tasks.length} 已达成`)),
      h(TaskList, { list: tasks }),
      h('details', { className: 'lw-status-details' },
        h('summary', null, '查看四阶段进程'),
        h('div', { className: 'lw-stage-track' },
          STAGES.map(st => {
            const cls = st.idx < stageIdx ? 'done' : st.idx === stageIdx ? 'current' : 'locked'
            return h('div', { key: st.idx, className: `lw-stage-node ${cls}` },
              h('div', { className: 'lw-stage-idx' }, `${st.idx < stageIdx ? '✓ ' : ''}阶段 ${st.idx}`),
              h('div', { className: 'lw-stage-name' }, st.name),
              h('div', { className: 'lw-stage-cap' }, `上限 ${st.cap}`))
          })))))
}
