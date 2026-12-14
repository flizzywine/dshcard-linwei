// 《同居女友（林微）· MVU》正文就地内嵌媒体卡片（微信 / 朋友圈）

function InlineWechatMediaCard({ item }) {
  const data = item && typeof item.data === 'object' ? item.data : {}
  const isPlayer = data.sender === 'player' || data.sender === 'chenyan'
  const senderKey = isPlayer ? 'player' : 'linwei'
  const defaultName = isPlayer ? '陈言' : '林微'
  const senderName = String(data.senderName || defaultName).trim() || defaultName
  const text = String(data.text || '').trim()
  const photo = String(data.photo || '').trim()
  const emoji = String(data.emoji || '').trim()
  const gameTime = String(data.gameTime || '').trim()
  const displayText = text
    ? (emoji && !text.includes(emoji) ? `${text} ${emoji}` : text)
    : emoji
  if (!displayText && !photo) return null
  return h('div', {
    className:
      'lw-inline-card lw-inline-wechat ' +
      (isPlayer ? 'is-player' : 'is-linwei') +
      (item?.streaming ? ' is-streaming' : ''),
    'data-sender': senderKey,
    role: 'group',
    'aria-label': `${senderName}的微信消息`,
  },
    h('div', { className: 'lw-inline-hd' },
      h('span', { className: 'lw-inline-badge ' + (isPlayer ? 'is-player' : 'is-linwei') },
        h('span', { className: 'lw-inline-dot is-wechat ' + (isPlayer ? 'is-player' : 'is-linwei'), 'aria-hidden': true }),
        h('span', null, `${senderName} · 微信`)),
      gameTime ? h('span', { className: 'lw-inline-time' }, gameTime) : null),
    h('div', { className: 'lw-inline-body' },
      photo
        ? h('div', { className: 'lw-inline-polaroid' },
            h(PolaroidPhotoCard, { photo, gameTime, variant: 'wechat' }))
        : null,
      displayText ? h('div', { className: 'lw-inline-text' }, displayText) : null))
}

function InlineMomentMediaCard({ item }) {
  const data = item && typeof item.data === 'object' ? item.data : {}
  const action = String(data.action || 'post')
  const isPlayer =
    data.sender === 'player' ||
    data.sender === 'chenyan' ||
    data.actor === 'player' ||
    data.actor === 'chenyan'
  const senderKey = isPlayer ? 'player' : 'linwei'
  const defaultName = isPlayer ? '陈言' : '林微'
  const actorName = String(data.actorName || data.senderName || defaultName).trim() || defaultName
  const text = String(data.text || '').trim()
  const photo = String(data.photo || '').trim()
  const location = String(data.location || '').trim()
  const momentAuthorName = String(data.momentAuthorName || '').trim()
  const momentText = String(data.momentText || '').trim()
  const gameTime = String(data.gameTime || '').trim()
  const actionLabel = action === 'comment'
    ? '朋友圈评论'
    : action === 'like'
      ? '朋友圈点赞'
      : '朋友圈'
  if (action === 'post' && !text && !photo) return null
  if (action === 'comment' && !text) return null
  return h('div', {
    className:
      'lw-inline-card lw-inline-moment ' +
      (isPlayer ? 'is-player' : 'is-linwei') +
      (item?.streaming ? ' is-streaming' : ''),
    'data-sender': senderKey,
    role: 'group',
    'aria-label': `${actorName}的${actionLabel}`,
  },
    h('div', { className: 'lw-inline-hd' },
      h('span', { className: 'lw-inline-badge ' + (isPlayer ? 'is-player' : 'is-linwei') },
        h('span', { className: 'lw-inline-dot is-moment ' + (isPlayer ? 'is-player' : 'is-linwei'), 'aria-hidden': true }),
        h('span', null, `${actorName} · ${actionLabel}`)),
      gameTime ? h('span', { className: 'lw-inline-time' }, gameTime) : null),
    h('div', { className: 'lw-inline-body' },
      action === 'like'
        ? h(React.Fragment, null,
            h('div', { className: 'lw-inline-text' },
              `赞了${momentAuthorName ? ` ${momentAuthorName} 的` : ''}朋友圈动态`),
            momentText ? h('div', { className: 'lw-inline-quote' }, momentText) : null)
        : action === 'comment'
          ? h(React.Fragment, null,
              momentText
                ? h('div', { className: 'lw-inline-quote' },
                    `${momentAuthorName ? `${momentAuthorName}：` : ''}${momentText}`)
                : null,
              h('div', { className: 'lw-inline-text' }, text))
          : h(React.Fragment, null,
              text ? h('div', { className: 'lw-inline-text' }, text) : null,
              photo
                ? h('div', { className: 'lw-inline-polaroid' },
                    h(PolaroidPhotoCard, { photo, gameTime, location, variant: 'moment' }))
                : null,
              !photo && location ? h('div', { className: 'lw-inline-loc' }, `📍 ${location}`) : null)))
}
