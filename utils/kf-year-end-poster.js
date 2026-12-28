/**
 * 客服年度趣味总结 · 海报绘制器（H5 专用）
 *
 * 来源：xueyuan-uni/static/js/kf-year-end-poster.js（原为 window.renderKfYearEndPoster）
 * 这里改成 ES 模块默认导出，由 pagesWeb/year-end/index.vue 静态 import，
 * 避免动态 script 注入在 hash 路由 + 子路径部署下解析错路径。
 *
 * 纯 Canvas 2D 绘制，不依赖外部库与跨域图片（小程序码由后端下发 base64），
 * 因此无跨域污染，可直接 canvas.toDataURL 导出 PNG。
 */

const W = 750
const H = 1380

const C = {
  cream: '#FFF8F0',
  peach: '#FDE7DB',
  coral: '#E96A5B',
  coralDeep: '#D95547',
  orange: '#F3A258',
  ink: '#4A2E28',
  sub: '#8D6A62',
  card: '#FFFFFF',
  gold: '#E7C6A4',
  soft: '#FFF1E6'
}

function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function font(ctx, size, bold) {
  ctx.font = (bold ? '700 ' : '400 ') + size + 'px "PingFang SC", "Microsoft YaHei", "Hiragino Sans GB", sans-serif'
}

function centerText(ctx, text, x, y, size, color, bold) {
  font(ctx, size, bold)
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(String(text == null ? '' : text), x, y)
}

function leftText(ctx, text, x, y, size, color, bold) {
  font(ctx, size, bold)
  ctx.fillStyle = color
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(String(text == null ? '' : text), x, y)
}

function wrapText(ctx, text, maxWidth) {
  const chars = String(text == null ? '' : text).split('')
  const lines = []
  let line = ''
  for (let i = 0; i < chars.length; i++) {
    const next = line + chars[i]
    if (ctx.measureText(next).width > maxWidth && line.length > 0) {
      lines.push(line)
      line = chars[i]
    } else {
      line = next
    }
  }
  if (line.length > 0) lines.push(line)
  return lines
}

function formatNum(n) {
  n = Number(n) || 0
  if (n >= 10000) {
    const v = (n / 10000).toFixed(1)
    return (v.indexOf('.0') > -1 ? v.slice(0, -2) : v) + '万'
  }
  return n.toLocaleString('zh-CN')
}

function star(ctx, cx, cy, r, color) {
  ctx.save()
  ctx.fillStyle = color
  ctx.beginPath()
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    const x = cx + Math.cos(a) * r
    const y = cy + Math.sin(a) * r
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
    const a2 = a + Math.PI / 4
    ctx.lineTo(cx + Math.cos(a2) * r * 0.32, cy + Math.sin(a2) * r * 0.32)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawBackground(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, '#FFF9F2')
  g.addColorStop(0.45, C.peach)
  g.addColorStop(1, '#F8D6C7')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)

  // 顶部暖光晕
  const halo = ctx.createRadialGradient(W / 2, 210, 20, W / 2, 210, 340)
  halo.addColorStop(0, 'rgba(255,255,255,0.85)')
  halo.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, W, 560)

  // 点状与星形装饰
  const dots = [[62, 92, 6], [690, 130, 8], [96, 430, 5], [672, 470, 6], [56, 980, 7], [702, 1030, 5]]
  for (let i = 0; i < dots.length; i++) {
    ctx.beginPath()
    ctx.arc(dots[i][0], dots[i][1], dots[i][2], 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(233,106,91,0.22)'
    ctx.fill()
  }
  star(ctx, 118, 162, 13, 'rgba(243,162,88,0.55)')
  star(ctx, 636, 236, 10, 'rgba(233,106,91,0.45)')
  star(ctx, 660, 845, 12, 'rgba(243,162,88,0.5)')
}

function drawHeader(ctx, data) {
  const year = data.year || new Date().getFullYear()
  // 品牌行
  ctx.strokeStyle = 'rgba(231,198,164,0.8)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(180, 76)
  ctx.lineTo(268, 76)
  ctx.moveTo(482, 76)
  ctx.lineTo(570, 76)
  ctx.stroke()
  centerText(ctx, '鼎耀AI教育', W / 2, 76, 26, C.sub, true)

  centerText(ctx, (data.range_start || (year + '-10-01')) + ' 至今 · 我的客服趣味回忆', W / 2, 132, 30, C.coral, true)

  const name = data.admin_name || '客服伙伴'
  centerText(ctx, name, W / 2, 215, 62, C.ink, true)

  // 主称号胶囊
  const title = data.hero_title || '温柔接话官'
  font(ctx, 42, true)
  const tw = Math.min(ctx.measureText(title).width + 84, W - 120)
  const tx = (W - tw) / 2
  const tg = ctx.createLinearGradient(tx, 0, tx + tw, 0)
  tg.addColorStop(0, C.orange)
  tg.addColorStop(1, C.coral)
  roundRect(ctx, tx, 268, tw, 82, 41)
  ctx.fillStyle = tg
  ctx.fill()
  centerText(ctx, title, W / 2, 309, 42, '#FFFFFF', true)

  // 副标题（最多两行）
  font(ctx, 28, false)
  let lines = wrapText(ctx, data.hero_subtitle || '', W - 130)
  if (lines.length > 2) lines = lines.slice(0, 2)
  for (let i = 0; i < lines.length; i++) {
    centerText(ctx, lines[i], W / 2, 394 + i * 42, 28, C.ink, false)
  }
}

function drawStats(ctx, data) {
  const s = data.stats || {}
  const cards = [
    { label: '发出去的回复', value: formatNum(s.replies), unit: '条' },
    { label: '接住过的伙伴', value: formatNum(s.visitors), unit: '位' },
    { label: '陪伴在线天数', value: formatNum(s.active_days), unit: '天' }
  ]
  const gap = 18
  const cw = (W - 64 - gap * 2) / 3
  const x0 = 32
  const y0 = 480
  const ch = 174
  for (let i = 0; i < cards.length; i++) {
    const x = x0 + i * (cw + gap)
    ctx.save()
    ctx.shadowColor = 'rgba(160,88,66,0.10)'
    ctx.shadowBlur = 18
    ctx.shadowOffsetY = 8
    roundRect(ctx, x, y0, cw, ch, 24)
    ctx.fillStyle = C.card
    ctx.fill()
    ctx.restore()
    centerText(ctx, cards[i].value, x + cw / 2, y0 + 68, 50, C.coral, true)
    centerText(ctx, cards[i].unit, x + cw / 2, y0 + 110, 22, C.sub, false)
    centerText(ctx, cards[i].label, x + cw / 2, y0 + 145, 21, C.sub, false)
  }
}

function drawMonthly(ctx, data) {
  const y0 = 682
  const h = 218
  ctx.save()
  ctx.shadowColor = 'rgba(160,88,66,0.08)'
  ctx.shadowBlur = 16
  ctx.shadowOffsetY = 6
  roundRect(ctx, 32, y0, W - 64, h, 24)
  ctx.fillStyle = C.card
  ctx.fill()
  ctx.restore()

  leftText(ctx, '这段时间的节奏', 60, y0 + 36, 28, C.ink, true)
  leftText(ctx, '每个月都在认真接话', 60, y0 + 68, 20, C.sub, false)

  const labels = data.month_labels && data.month_labels.length > 0 ? data.month_labels : ['10月', '11月', '12月']
  const monthly = data.monthly || []
  const n = labels.length
  let max = 1
  for (let i = 0; i < n; i++) {
    const v = Number(monthly[i]) || 0
    if (v > max) max = v
  }
  const baseY = y0 + 172
  const barMaxH = 82
  const availW = 590
  const step = availW / n
  const barW = Math.min(30, Math.max(14, step * 0.45))
  const startX = 80 + (step - barW) / 2
  for (let m = 0; m < n; m++) {
    const val = Number(monthly[m]) || 0
    const bh = Math.max(val > 0 ? 8 : 3, Math.round((val / max) * barMaxH))
    const bx = startX + m * step
    const bg = ctx.createLinearGradient(0, baseY - bh, 0, baseY)
    bg.addColorStop(0, val > 0 ? C.coral : '#EEDFD5')
    bg.addColorStop(1, val > 0 ? C.orange : '#F3E8E0')
    roundRect(ctx, bx, baseY - bh, barW, bh, 8)
    ctx.fillStyle = bg
    ctx.fill()
    if (n <= 8 || m % 2 === 0) {
      centerText(ctx, labels[m], bx + barW / 2, baseY + 22, 20, C.sub, false)
    }
  }
}

function drawTags(ctx, data) {
  const tags = data.tags || []
  if (tags.length === 0) return
  let y = 916
  let x = 36
  font(ctx, 24, true)
  for (let i = 0; i < tags.length; i++) {
    const label = '#' + tags[i]
    const tw = ctx.measureText(label).width + 36
    if (x + tw > W - 36) {
      x = 36
      y += 54
    }
    roundRect(ctx, x, y, tw, 46, 23)
    ctx.fillStyle = 'rgba(255,255,255,0.78)'
    ctx.fill()
    ctx.strokeStyle = C.gold
    ctx.lineWidth = 1.5
    ctx.stroke()
    leftText(ctx, label, x + 18, y + 23, 24, C.coralDeep, true)
    x += tw + 14
  }
}

function drawQrSection(ctx, data, img) {
  const y0 = 1040
  const h = 270
  ctx.save()
  ctx.shadowColor = 'rgba(160,88,66,0.12)'
  ctx.shadowBlur = 20
  ctx.shadowOffsetY = 8
  roundRect(ctx, 32, y0, W - 64, h, 26)
  ctx.fillStyle = C.card
  ctx.fill()
  ctx.restore()

  const qrSize = 210
  const qx = 56
  const qy = y0 + (h - qrSize) / 2
  roundRect(ctx, qx, qy, qrSize, qrSize, 14)
  ctx.fillStyle = C.soft
  ctx.fill()
  ctx.strokeStyle = C.gold
  ctx.lineWidth = 1.5
  ctx.stroke()

  if (img) {
    const side = qrSize - 14
    ctx.drawImage(img, qx + 7, qy + 7, side, side)
  } else {
    centerText(ctx, '小程序码', qx + qrSize / 2, qy + qrSize / 2 - 14, 24, C.sub, true)
    centerText(ctx, '配置中', qx + qrSize / 2, qy + qrSize / 2 + 20, 20, C.sub, false)
  }

  const tx = qx + qrSize + 26
  leftText(ctx, '长按识别小程序码', tx, y0 + 70, 31, C.ink, true)
  leftText(ctx, '来 AI 短剧研习社', tx, y0 + 122, 27, C.coral, true)
  leftText(ctx, '好课 · 资料 · 陪跑', tx, y0 + 168, 22, C.sub, false)
  roundRect(ctx, tx, y0 + 198, 204, 42, 21)
  ctx.fillStyle = C.soft
  ctx.fill()
  leftText(ctx, '微信扫一扫即刻进入', tx + 16, y0 + 219, 20, C.coralDeep, true)

  centerText(
    ctx,
    '数据来自 ' + (data.range_start || ((data.year || new Date().getFullYear()) + '-10-01')) + ' 至 ' + (data.range_end || '今天') + ' · 鼎耀AI教育',
    W / 2,
    1350,
    20,
    C.sub,
    false
  )
}

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null)
      return
    }
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/**
 * 绘制年度趣味海报
 * @param {Object} data 年度总结数据（YearEndSummary）
 * @returns {Promise<string>} PNG dataURL
 */
export default function renderKfYearEndPoster(data) {
  return loadImage(data && data.qrcode_data).then((img) => {
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('浏览器不支持 Canvas 2D')

    drawBackground(ctx)
    drawHeader(ctx, data || {})
    drawStats(ctx, data || {})
    drawMonthly(ctx, data || {})
    drawTags(ctx, data || {})
    drawQrSection(ctx, data || {}, img)
    return canvas.toDataURL('image/png')
  })
}