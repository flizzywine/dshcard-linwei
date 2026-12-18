// 《同居女友（林微）· MVU》随身手机：朋友圈列表、发动态、相册选图、评论与点赞

function renderPhoneMomentsView({
  isLatest,
  posting,
  setPosting,
  notice,
  setNotice,
  busy,
  postText,
  setPostText,
  postPhoto,
  setPostPhoto,
  postLoc,
  setPostLoc,
  postSync,
  setPostSync,
  momentAlbumOpen,
  setMomentAlbumOpen,
  album,
  moments,
  commentTarget,
  setCommentTarget,
  commentText,
  setCommentText,
  commentSync,
  setCommentSync,
  commentInputRef,
  handlePostMoment,
  handleToggleLike,
  handleCommentMoment,
}) {
  return h('div', { className: 'lw-phone-body' },
    h('div', { className: 'lw-appbar' },
      h('div', { className: 'lw-appbar-title' }, '朋友圈'),
      isLatest
        ? h('button', {
            type: 'button', className: 'lw-appbar-btn is-accent',
            onClick: () => setPosting(v => !v),
          }, posting ? '收起' : '＋ 发动态')
        : h('span', { style: { fontSize: 10.5, opacity: 0.6 } }, '历史快照')),

    notice
      ? h('div', { className: `lw-banner is-${notice.type}`, role: notice.type === 'err' ? 'alert' : 'status' },
          h('span', null, notice.text),
          h('button', { type: 'button', className: 'lw-banner-x', onClick: () => setNotice(null) }, '×'))
      : null,

    h('div', { className: 'lw-moments-scroll' },
      h('div', { className: 'lw-cover' },
        h('div', null,
          h('div', { className: 'lw-cover-name' }, '林微'),
          h('div', { className: 'lw-cover-bio' }, '把画架摆在落地窗边，等风也等光。')),
        h('span', { className: 'lw-avatar is-linwei', style: { width: 34, height: 34, fontSize: 14, borderRadius: 10 } }, '微')),

      isLatest && posting
        ? h('div', { className: 'lw-post-box' },
            h('textarea', {
              className: 'lw-textarea', placeholder: '记录此刻想发的朋友圈（若填了配图画面可留空）…',
              value: postText, disabled: busy, onChange: e => setPostText(e.target.value),
            }),
            h('input', {
              type: 'text', className: 'lw-pill-input lw-photo-input', maxLength: 200,
              placeholder: '📷 配图画面描述（可选，≤200 字，或点下方从相册选）',
              value: postPhoto, disabled: busy, onChange: e => setPostPhoto(e.target.value),
            }),
            h('div', { className: 'lw-album-pick-row' },
              h('button', {
                type: 'button', className: 'lw-appbar-btn', disabled: busy,
                onClick: () => setMomentAlbumOpen(v => !v),
              }, momentAlbumOpen ? '收起相册' : `🖼️ 从相册选图 (${album.length})`),
              postPhoto.trim()
                ? h('button', {
                    type: 'button', className: 'lw-photo-clear',
                    onClick: () => setPostPhoto(''),
                  }, '清除配图')
                : null),
            momentAlbumOpen
              ? (album.length === 0
                  ? h('div', { className: 'lw-empty', style: { margin: 0, padding: '8px' } }, '相册暂无照片，可先在微信「+」里随手拍，或直接上方手写画面。')
                  : h('div', { className: 'lw-album-grid is-compact' },
                      album.map(item => h('button', {
                        key: item.id,
                        type: 'button',
                        className: 'lw-album-item' + (postPhoto.trim() === item.caption ? ' is-selected' : ''),
                        onClick: () => {
                          setPostPhoto(item.caption)
                          if (!postLoc.trim() && item.location) setPostLoc(item.location)
                          setMomentAlbumOpen(false)
                        },
                      },
                        h('div', { className: 'lw-album-thumb' }, item.caption),
                        h('div', { className: 'lw-album-meta' },
                          h('span', { className: 'lw-album-src' }, item.source === 'linwei' ? '微' : '我'),
                          h('span', null, displayGameTime(item.time)))))))
              : null,
            h('input', {
              type: 'text', className: 'lw-pill-input', placeholder: '可选定位（如 客厅沙发 / 街角咖啡馆）',
              value: postLoc, disabled: busy, onChange: e => setPostLoc(e.target.value),
            }),
            h('div', { className: 'lw-post-foot' },
              h('label', { className: 'lw-check' },
                h('input', { type: 'checkbox', checked: postSync, onChange: e => setPostSync(e.target.checked) }),
                '同步进主对话'),
              h('button', {
                type: 'button', className: 'lw-appbar-btn is-accent',
                disabled: busy || (!postText.trim() && !postPhoto.trim()), onClick: handlePostMoment,
              }, '发布')))
        : null,

      moments.length === 0
        ? h('div', { className: 'lw-empty' }, '朋友圈暂时还没有动态。')
        : moments.map(mom => {
            const isChenyan = mom.author === 'chenyan'
            const liked = Array.isArray(mom.likes) && mom.likes.includes('陈言')
            const commenting = commentTarget === mom.id
            return h('div', { key: mom.id, className: 'lw-moment-card' },
              h('span', { className: 'lw-avatar ' + (isChenyan ? 'is-chenyan' : 'is-linwei') }, isChenyan ? '陈' : '微'),
              h('div', { className: 'lw-moment-main' },
                h('div', { className: 'lw-moment-head' },
                  h('span', { className: 'lw-moment-author' + (isChenyan ? ' is-chenyan' : '') }, mom.authorName || (isChenyan ? '陈言' : '林微')),
                  h('span', { className: 'lw-moment-time' }, displayGameTime(mom.gameTime))),
                mom.text ? h('div', { className: 'lw-moment-text' }, mom.text) : null,
                mom.photo ? h(PolaroidPhotoCard, { photo: mom.photo, gameTime: mom.gameTime, location: mom.location, variant: 'moment' }) : null,
                mom.location ? h('div', { className: 'lw-moment-loc' }, `📍 ${mom.location}`) : null,
                isLatest
                  ? h('div', { className: 'lw-moment-ops' },
                      h('button', {
                        type: 'button', className: 'lw-op-btn' + (liked ? ' is-liked' : ''),
                        disabled: busy, onClick: () => handleToggleLike(mom.id),
                      }, liked ? `♥ 已赞 (${mom.likes.length})` : `♡ 赞${mom.likes.length ? ` (${mom.likes.length})` : ''}`),
                      h('button', {
                        type: 'button', className: 'lw-op-btn', disabled: busy,
                        onClick: () => { setCommentTarget(commenting ? '' : mom.id); setCommentText('') },
                      }, commenting ? '取消' : `评论${mom.comments.length ? ` (${mom.comments.length})` : ''}`))
                  : null,
                (mom.likes.length > 0 || mom.comments.length > 0)
                  ? h('div', { className: 'lw-social-box' },
                      mom.likes.length > 0 ? h('div', { className: 'lw-likes-line' }, `♥ ${mom.likes.join('、')}`) : null,
                      mom.comments.map(cmt => h('div', { key: cmt.id },
                        h('span', { className: 'lw-cmt-author' }, `${cmt.authorName}：`),
                        h('span', null, cmt.text),
                        h('span', { className: 'lw-cmt-time' }, displayGameTime(cmt.gameTime)))))
                  : null,
                isLatest && commenting
                  ? h('div', { className: 'lw-cmt-form' },
                      h('div', { className: 'lw-cmt-row' },
                        h('textarea', {
                          ref: commentInputRef,
                          rows: 1,
                          className: 'lw-chat-textarea lw-cmt-textarea',
                          placeholder: '写一条评论…',
                          value: commentText, disabled: busy,
                          onChange: e => {
                            setCommentText(e.target.value)
                            syncTextareaHeight(e.target, CMT_TEXTAREA_MAX_HEIGHT)
                          },
                          onKeyDown: e => {
                            if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !e.nativeEvent?.isComposing) {
                              e.preventDefault()
                              handleCommentMoment(mom.id)
                            }
                          },
                        }),
                        h('button', {
                          type: 'button', className: 'lw-appbar-btn is-accent',
                          disabled: busy || !commentText.trim(), onClick: () => handleCommentMoment(mom.id),
                        }, '发')),
                      h('label', { className: 'lw-check' },
                        h('input', { type: 'checkbox', checked: commentSync, onChange: e => setCommentSync(e.target.checked) }),
                        '带入主对话互动'))
                  : null))
          })))
}
