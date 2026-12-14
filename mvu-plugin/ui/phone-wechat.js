// 《同居女友（林微）· MVU》随身手机：微信聊天、+ 抽屉、相册、候选项胶囊与自适应输入框

function renderPhoneWechatView({
  status,
  context,
  notice,
  setNotice,
  listRef,
  messages,
  isLatest,
  candOpen,
  candLoading,
  candError,
  candidates,
  selectedCandIdx,
  hasCandidates,
  busy,
  chatDraft,
  setChatDraft,
  chatPhoto,
  setChatPhoto,
  chatInputRef,
  plusView,
  setPlusView,
  snapDraft,
  setSnapDraft,
  album,
  selectedAlbumId,
  setSelectedAlbumId,
  selectedAlbumItem,
  handleGenerateCandidates,
  setCandidateOpenState,
  handleToggleCandidates,
  handlePickCandidate,
  sendWechatPayload,
  handleSendWechat,
  handleAlbumSnapOnly,
}) {
  return h('div', { className: 'lw-phone-body' },
    h('div', { className: 'lw-appbar' },
      h('div', { className: 'lw-appbar-title' },
        h('span', null, '林微'),
        h('span', { className: `lw-presence-pill ${status.cls}` }, h('span', { className: 'lw-dot' }), status.label)),
      h('span', { style: { fontSize: 10.5, opacity: 0.62 } }, `第${context.day || 1}天`)),

    notice
      ? h('div', { className: `lw-banner is-${notice.type}`, role: notice.type === 'err' ? 'alert' : 'status' },
          h('span', null, notice.text),
          h('button', { type: 'button', className: 'lw-banner-x', onClick: () => setNotice(null) }, '×'))
      : null,

    h('div', { className: 'lw-chat-list', ref: listRef },
      messages.length === 0
        ? h('div', { className: 'lw-empty' },
            '还没有微信聊天记录。',
            h('br'),
            context.unavailableReason
              ? `林微此刻${context.unavailableReason}，消息会先留作未读（0 Token）。`
              : '发一条微信，会在主对话里自然触发林微回复。')
        : messages.map(msg => {
            const self = msg.sender === 'chenyan'
            const hasPhoto = Boolean(msg.photo && String(msg.photo).trim())
            const hasText = Boolean((msg.text && String(msg.text).trim()) || msg.emoji)
            const unreadTag = self
              ? (msg.status === 'unread' ? (msg.heldReason ? `未读·${msg.heldReason}` : '未读') : '已读')
              : ''
            return h('div', { key: msg.id, className: 'lw-msg-row ' + (self ? 'is-self' : 'is-other') },
              h('span', { className: 'lw-avatar ' + (self ? 'is-chenyan' : 'is-linwei') }, self ? '陈' : '微'),
              h('div', { className: 'lw-msg-col' + (hasPhoto ? ' has-photo' : '') },
                hasPhoto ? h(PolaroidPhotoCard, { photo: msg.photo, gameTime: msg.gameTime, variant: 'wechat' }) : null,
                hasText ? h('div', { className: 'lw-bubble' }, msg.text, msg.emoji ? ` ${msg.emoji}` : '') : null,
                h('div', { className: 'lw-msg-foot' },
                  h('span', null, msg.gameTime),
                  unreadTag ? h('span', { className: msg.status === 'unread' ? 'lw-unread-tag' : '' }, unreadTag) : null)))
          })),

    isLatest
      ? h(React.Fragment, null,
          candOpen
            ? h('div', { className: 'lw-cand-panel', role: 'region', 'aria-label': '微信候选项' },
                h('div', { className: 'lw-cand-head' },
                  h('span', null, candLoading ? '✨ 正在生成微信候选项…' : '✨ 微信候选项（点击填入）'),
                  h('div', { className: 'lw-cand-ops' },
                    h('button', {
                      type: 'button',
                      className: 'lw-cand-mini-btn',
                      disabled: candLoading || busy,
                      onClick: handleGenerateCandidates,
                    }, '↻ 重新生成'),
                    h('button', {
                      type: 'button',
                      className: 'lw-cand-mini-btn',
                      onClick: () => setCandidateOpenState(false),
                    }, '收起'))),
                candLoading
                  ? h('div', { className: 'lw-cand-state' }, '结合当前剧情与最近微信生成中…')
                  : candError
                    ? h('div', { className: 'lw-cand-state is-err' }, candError)
                    : h('div', { className: 'lw-cand-list' },
                        candidates.map((cand, idx) => h('div', { key: `cand-${idx}`, className: 'lw-cand-row' },
                          h('button', {
                            type: 'button',
                            className: 'lw-cand-pill' + (selectedCandIdx === idx ? ' is-selected' : ''),
                            disabled: busy,
                            title: '点击填入微信输入框',
                            onClick: () => handlePickCandidate(cand, idx),
                          },
                            cand.label ? h('span', { className: 'lw-cand-label' }, cand.label) : null,
                            h('span', { className: 'lw-cand-text' }, cand.text)),
                          h('button', {
                            type: 'button',
                            className: 'lw-cand-send',
                            disabled: busy,
                            title: '直接发送这条微信',
                            onClick: () => sendWechatPayload(cand.text, chatPhoto),
                          }, '↑')))))
            : null,
          h('div', { className: 'lw-emoji-bar' },
            h('div', { className: 'lw-emoji-strip' },
              QUICK_EMOJIS.map(em => h('button', {
                key: em, type: 'button', className: 'lw-emoji-btn', disabled: busy,
                onClick: () => setChatDraft(prev => prev + em),
              }, em))),
            h('button', {
              type: 'button',
              className: 'lw-cand-trigger' + (candOpen ? ' is-open' : '') + (hasCandidates ? ' has-cached' : ''),
              disabled: busy || candLoading,
              title: hasCandidates
                ? (candOpen ? '收起已生成的微信候选项' : '展开已生成的微信候选项（不重新生成）')
                : '结合当前剧情与微信记录生成 3 条口语回复',
              onClick: handleToggleCandidates,
            }, candLoading
              ? '✨ 生成中…'
              : hasCandidates
                ? `✨ 候选项 (${candidates.length}) ${candOpen ? '▴' : '▾'}`
                : '✨ 生成候选项')),
          chatPhoto.trim()
            ? h('div', { className: 'lw-photo-chip' },
                h('span', { className: 'lw-photo-chip-txt' }, `📷 已选照片：${chatPhoto.trim()}`),
                h('button', {
                  type: 'button', className: 'lw-photo-clear', title: '移除已选照片',
                  onClick: () => setChatPhoto(''),
                }, '×'))
            : null,
          h('div', { className: 'lw-composer' },
            h('textarea', {
              ref: chatInputRef,
              rows: 1,
              className: 'lw-chat-textarea',
              placeholder: context.unavailableReason
                ? `林微${context.unavailableReason}（发后留作未读）…`
                : (chatPhoto.trim() ? '配一句文字（可选，直接点 ↑ 发图）…' : '发微信给林微…'),
              value: chatDraft, disabled: busy,
              onChange: e => {
                setChatDraft(e.target.value)
                syncTextareaHeight(e.target, CHAT_TEXTAREA_MAX_HEIGHT)
              },
              onKeyDown: e => {
                if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !e.nativeEvent?.isComposing) {
                  e.preventDefault()
                  handleSendWechat()
                }
              },
            }),
            h('button', {
              type: 'button',
              className: 'lw-plus-btn' + (plusView ? ' is-open' : ''),
              title: plusView ? '收起功能面板' : '随手拍 / 手机相册',
              disabled: busy,
              onClick: () => setPlusView(prev => (prev ? '' : 'menu')),
            }, '+'),
            h('button', {
              type: 'button', className: 'lw-send-circle', title: '发送微信',
              disabled: busy || (!chatDraft.trim() && !chatPhoto.trim()), onClick: handleSendWechat,
            }, '↑')),
          plusView
            ? h('div', { className: 'lw-plus-drawer' },
                plusView === 'menu'
                  ? h('div', { className: 'lw-plus-grid' },
                      h('button', {
                        type: 'button', className: 'lw-plus-tile', disabled: busy,
                        onClick: () => setPlusView('snap'),
                      },
                        h('span', { className: 'lw-plus-icon' }, '📷'),
                        h('span', null, '随手拍')),
                      h('button', {
                        type: 'button', className: 'lw-plus-tile', disabled: busy,
                        onClick: () => setPlusView('album'),
                      },
                        h('span', { className: 'lw-plus-icon' },
                          '🖼️',
                          album.length > 0 ? h('span', { className: 'lw-plus-count' }, String(album.length)) : null),
                        h('span', null, '相册')))
                  : plusView === 'snap'
                    ? h(React.Fragment, null,
                        h('div', { className: 'lw-drawer-hd' },
                          h('button', {
                            type: 'button', className: 'lw-drawer-back',
                            onClick: () => setPlusView('menu'),
                          }, '‹ 📷 随手拍'),
                          h('span', null, `${context.gameTime || ''} · ${context.heroLocation || '客厅'}`)),
                        h('input', {
                          type: 'text', className: 'lw-pill-input lw-photo-input', maxLength: 200,
                          placeholder: '描述拍下的画面（如：餐桌上刚端上来的番茄牛腩面）…',
                          value: snapDraft, disabled: busy,
                          onChange: e => setSnapDraft(e.target.value),
                          onKeyDown: e => {
                            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent?.isComposing) {
                              e.preventDefault()
                              sendWechatPayload(chatDraft, snapDraft)
                            }
                          },
                        }),
                        h('div', { className: 'lw-snap-actions' },
                          h('button', {
                            type: 'button', className: 'lw-appbar-btn',
                            disabled: busy || !snapDraft.trim(), onClick: handleAlbumSnapOnly,
                          }, '仅存相册'),
                          h('button', {
                            type: 'button', className: 'lw-appbar-btn is-accent',
                            disabled: busy || !snapDraft.trim(),
                            onClick: () => sendWechatPayload(chatDraft, snapDraft),
                          }, '拍完直接发送')))
                    : h(React.Fragment, null,
                        h('div', { className: 'lw-drawer-hd' },
                          h('button', {
                            type: 'button', className: 'lw-drawer-back',
                            onClick: () => setPlusView('menu'),
                          }, `‹ 🖼️ 手机相册 (${album.length})`),
                          h('button', {
                            type: 'button', className: 'lw-appbar-btn',
                            onClick: () => setPlusView('snap'),
                          }, '+ 拍一张')),
                        album.length === 0
                          ? h('div', { className: 'lw-empty', style: { margin: '2px 0', padding: '10px 8px' } }, '相册还是空的，点右上角「+ 拍一张」留住眼前画面吧。')
                          : h('div', { className: 'lw-album-grid' },
                              album.map(item => h('button', {
                                key: item.id,
                                type: 'button',
                                title: item.location ? `${item.location} · ${item.time}` : item.time,
                                className: 'lw-album-item' + (selectedAlbumId === item.id ? ' is-selected' : ''),
                                onClick: () => setSelectedAlbumId(prev => (prev === item.id ? '' : item.id)),
                              },
                                h('div', { className: 'lw-album-thumb' }, item.caption),
                                h('div', { className: 'lw-album-meta' },
                                  h('span', { className: 'lw-album-src' }, item.source === 'linwei' ? '微' : '我'),
                                  h('span', null, item.time))))),
                        selectedAlbumItem
                          ? h('div', { className: 'lw-album-bar' },
                              h('button', {
                                type: 'button', className: 'lw-appbar-btn', disabled: busy,
                                onClick: () => {
                                  setChatPhoto(selectedAlbumItem.caption)
                                  setSelectedAlbumId('')
                                  setPlusView('')
                                },
                              }, '挂为草稿配文'),
                              h('button', {
                                type: 'button', className: 'lw-appbar-btn is-accent', disabled: busy,
                                onClick: () => sendWechatPayload(chatDraft, selectedAlbumItem.caption),
                              }, '直接发送给林微'))
                          : null))
            : null)
      : h('div', { className: 'lw-readonly-note' }, '历史轮次快照 · 请在最新轮次发送消息'))
}
