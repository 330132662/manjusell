/**
 * 文章大纲（TOC）纯函数 —— 不依赖 uni / Vue，可在 Node 下单测。
 *
 * 背景：后台用 WangEditor 编辑文章，正文是 HTML 字符串（gf_article.content）。
 * 小程序端用 mp-html 渲染，mp-html 默认会丢弃标签上的 id（仅 use-anchor 开启时保留），
 * 也不能在渲染后回写 DOM，所以标题 id 统一在「渲染前」注入到 HTML 字符串里：
 *   1) buildArticleToc(html) 返回 { content, headings }
 *        content   注入 id 后的 HTML，直接交给 mp-html 的 content
 *        headings  扁平标题列表 [{ id, level, text }]，顺序与正文一致
 *   2) buildTocTree(headings) 把扁平列表转成 h1 → h2 → h3 的层级树
 *   3) findActiveIndex(tops, scrollTop, threshold) 根据「标题位置缓存」算出当前激活章节
 *
 * id 规则（必须稳定、唯一）：
 *   - 标题已有合法 id（仅小写字母/数字/连字符，字母开头）且全文未重复 → 原样复用；
 *   - 否则生成 article-h{级别}-{序号}，序号是该级别标题在全文中的顺序（从 0 开始）；
 *   - 绝不使用标题文本做 id（中文、空格、重复标题都会导致锚点失效）。
 */

/** 参与大纲的标题级别：h1 ~ h3 */
export const MAX_HEADING_LEVEL = 3

/** 自动生成 id 的前缀 */
export const HEADING_ID_PREFIX = 'article-h'

/** 合法 id：小写字母开头，仅含小写字母、数字、连字符 */
const SAFE_ID_RE = /^[a-z][a-z0-9-]*$/

/** 匹配 h1~h3 开闭标签；attrs 可含 style / class 等；正文允许嵌套行内标签 */
const HEADING_RE = /<h([1-3])((?:\s[^>]*)?)>([\s\S]*?)<\/h\1\s*>/gi

/** 取某个属性的值（支持双引号 / 单引号 / 无引号） */
function getAttr(attrsText, name) {
	const re = new RegExp('(?:^|\\s)' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s"\'>]+))', 'i')
	const m = re.exec(attrsText || '')
	if (!m) return ''
	return m[1] !== undefined ? m[1] : (m[2] !== undefined ? m[2] : (m[3] || ''))
}

/** 删除某个属性，返回剩余属性串 */
function removeAttr(attrsText, name) {
	const re = new RegExp('(?:^|\\s)' + name + '\\s*=\\s*(?:"[^"]*"|\'[^\']*\'|[^\\s"\'>]+)', 'gi')
	return (attrsText || '').replace(re, '')
}

/** HTML 实体转普通字符（标题纯文本展示用） */
function decodeEntities(text) {
	return text
		.replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
			try { return String.fromCodePoint(parseInt(hex, 16)) } catch (e) { return '' }
		})
		.replace(/&#(\d+);/g, (_, dec) => {
			try { return String.fromCodePoint(parseInt(dec, 10)) } catch (e) { return '' }
		})
		.replace(/&nbsp;/gi, ' ')
		.replace(/&lt;/gi, '<')
		.replace(/&gt;/gi, '>')
		.replace(/&quot;/gi, '"')
		.replace(/&#39;/gi, "'")
		.replace(/&apos;/gi, "'")
		.replace(/&amp;/gi, '&')
}

/** 去掉标签，得到标题纯文本并压缩空白 */
export function headingText(innerHTML) {
	const text = decodeEntities(String(innerHTML || '').replace(/<[^>]*>/g, ''))
	return text.replace(/\s+/g, ' ').trim()
}

/**
 * 解析正文：抽取 h1~h3、注入稳定 id，并同步生成大纲。
 * @param {String} html 正文 HTML（WangEditor 输出）
 * @returns {{ content: String, headings: Array<{ id: String, level: Number, text: String }> }}
 */
export function buildArticleToc(html) {
	const source = String(html || '')
	const headings = []
	if (!source) return { content: '', headings }

	// 各级别标题的顺序计数，用于生成 article-h{level}-{index}
	const counters = {}
	// 已占用的 id：复用已有 id 时要保证全文唯一
	const usedIds = new Set()
	const pre = HEADING_ID_PREFIX

	const content = source.replace(HEADING_RE, (whole, levelText, attrsText, innerHTML) => {
		const level = Number(levelText)
		const text = headingText(innerHTML)
		// 没有可见文字的空标题不进大纲，原样保留
		if (!text) return whole

		const existingId = getAttr(attrsText, 'id').trim()
		let id = ''
		if (SAFE_ID_RE.test(existingId) && !usedIds.has(existingId)) {
			// 已有合法且未被占用的 id：原样复用
			id = existingId
		} else {
			counters[level] = (counters[level] || 0)
			id = `${pre}${level}-${counters[level]}`
			counters[level] += 1
		}
		usedIds.add(id)

		// 重写开标签：保留原有属性（style / class 等），id 统一为我们确定的值
		const rest = removeAttr(attrsText, 'id').trim()
		headings.push({ id, level, text })
		return `<h${level} id="${id}"${rest ? ' ' + rest : ''}>${innerHTML}</h${level}>`
	})

	return { content, headings }
}

/**
 * 扁平标题列表 → 层级树。
 * 规则：h2 归到最近的 h1 下，h3 归到最近的 h2（没有 h2 时归到最近的 h1，再没有则与 h1 同级）。
 * @param {Array<{ id: String, level: Number, text: String }>} headings
 * @returns {Array<{ id: String, level: Number, text: String, children: Array }>}
 */
export function buildTocTree(headings) {
	const roots = []
	let h1 = null
	let h2 = null
	;(headings || []).forEach((h) => {
		const node = { id: h.id, level: h.level, text: h.text, children: [] }
		if (h.level === 1) {
			roots.push(node)
			h1 = node
			h2 = null
		} else if (h.level === 2) {
			// 文章以 h2 开头（前面没有 h1）时，直接作为顶层节点
			;(h1 ? h1.children : roots).push(node)
			h2 = node
		} else {
			// h3：优先挂在最近的 h2 下，其次是最近的 h1，都没有则作为顶层节点
			;(h2 ? h2.children : (h1 ? h1.children : roots)).push(node)
		}
	})
	return roots
}

/**
 * 滚动联动：在「标题位置缓存」中找到当前激活章节。
 * 取最后一个 top <= scrollTop + threshold 的标题；第一标题之前返回 -1。
 * @param {Array<{ id: String, top: Number }>} tops 按正文顺序排列的标题位置缓存
 * @param {Number} scrollTop 当前滚动距离
 * @param {Number} threshold 容差（用于抵消固定头部高度）
 * @returns {Number} 激活标题的下标，-1 表示尚未滚动到任何标题
 */
export function findActiveIndex(tops, scrollTop, threshold) {
	if (!tops || !tops.length) return -1
	const line = (Number(scrollTop) || 0) + (Number(threshold) || 0)
	let active = -1
	for (let i = 0; i < tops.length; i++) {
		if (tops[i].top <= line) active = i
		else break
	}
	return active
}
