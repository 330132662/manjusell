/**
 * utils/article-toc.js 单测 —— 文章大纲解析、标题 id 注入、层级树、滚动联动定位（纯函数）
 */
import { describe, it, expect } from 'vitest'
import { buildArticleToc, buildTocTree, findActiveIndex, headingText } from '../../utils/article-toc.js'

const doc = [
	'<p>前言</p>',
	'<h1>一、开播准备</h1>',
	'<p>正文 &amp; 说明</p>',
	'<h2 style="text-align:center">1.1 检查<strong>设备</strong></h2>',
	'<p>内容</p>',
	'<h2>1.2 网络</h2>',
	'<h3>1.2.1 测速</h3>',
	'<p>内容</p>',
	'<h1>二、下播</h1>',
	'<h2>二点一 复盘</h2>'
].join('')

describe('buildArticleToc · 解析标题并注入 id', () => {
	const r = buildArticleToc(doc)

	it('抽出 h1~h3，顺序与正文一致，带级别与纯文本', () => {
		expect(r.headings).toEqual([
			{ id: 'article-h1-0', level: 1, text: '一、开播准备' },
			{ id: 'article-h2-0', level: 2, text: '1.1 检查设备' },
			{ id: 'article-h2-1', level: 2, text: '1.2 网络' },
			{ id: 'article-h3-0', level: 3, text: '1.2.1 测速' },
			{ id: 'article-h1-1', level: 1, text: '二、下播' },
			{ id: 'article-h2-2', level: 2, text: '二点一 复盘' }
		])
	})

	it('id = 固定前缀 + 级别 + 该级别顺序索引，绝不用标题文本', () => {
		r.headings.forEach((h) => expect(h.id).toMatch(/^article-h[123]-\d+$/))
		expect(r.content).not.toContain('一、开播准备"></h')
	})

	it('注入的 id 写进 HTML，原有 style 等属性保留，正文其余部分不动', () => {
		expect(r.content).toContain('<h1 id="article-h1-0">一、开播准备</h1>')
		expect(r.content).toContain('<h2 id="article-h2-0" style="text-align:center">1.1 检查<strong>设备</strong></h2>')
		expect(r.content).toContain('<h3 id="article-h3-0">1.2.1 测速</h3>')
		expect(r.content).toContain('<p>正文 &amp; 说明</p>')
		// 标签内部内容原样保留（行内标签、实体不被破坏）
		expect(r.content).toContain('1.1 检查<strong>设备</strong>')
	})

	it('每个标题 id 全文唯一', () => {
		const ids = r.headings.map((h) => h.id)
		expect(new Set(ids).size).toBe(ids.length)
	})

	it('h4 及更小级别不进大纲，也不改写', () => {
		const out = buildArticleToc('<h4>小节</h4><h1>标题</h1>')
		expect(out.headings.map((h) => h.level)).toEqual([1])
		expect(out.content).toContain('<h4>小节</h4>')
	})

	it('已有合法 id 直接复用；非法或重复的 id 重新生成', () => {
		const out = buildArticleToc('<h2 id="intro-ok">A</h2><h2 id="中文 id">B</h2><h2 id="intro-ok">C</h2>')
		expect(out.headings[0].id).toBe('intro-ok')
		expect(out.headings[1].id).toBe('article-h2-0')
		expect(out.headings[2].id).toBe('article-h2-1')
		expect(out.content).toContain('<h2 id="intro-ok">A</h2>')
		expect(out.content).not.toContain('中文 id')
	})

	it('空标题不进大纲且原样保留；大小写标签同样识别', () => {
		const out = buildArticleToc('<h2><br></h2><H2>大写</H2>')
		expect(out.headings).toEqual([{ id: 'article-h2-0', level: 2, text: '大写' }])
		expect(out.content).toContain('<h2><br></h2>')
	})

	it('没有标题 / 空输入：大纲为空、不报错', () => {
		expect(buildArticleToc('<p>只有一段</p>')).toEqual({ content: '<p>只有一段</p>', headings: [] })
		expect(buildArticleToc('')).toEqual({ content: '', headings: [] })
		expect(buildArticleToc(null)).toEqual({ content: '', headings: [] })
	})

	it('生成的 id 只含小写字母、数字、连字符，可被选择器稳定匹配', () => {
		buildArticleToc(doc).headings.forEach((h) => expect(h.id).toMatch(/^[a-z][a-z0-9-]*$/))
	})
})

describe('headingText · 标题纯文本', () => {
	it('去标签、解实体、压缩空白', () => {
		expect(headingText(' A &amp; <em>B</em>&nbsp;<span>C</span> ')).toBe('A & B C')
		expect(headingText('&#20013;&#x6587;')).toBe('中文')
	})
})

describe('buildTocTree · 层级树', () => {
	it('h1 → h2 → h3 正常嵌套', () => {
		const tree = buildTocTree(buildArticleToc(doc).headings)
		expect(tree.map((n) => n.text)).toEqual(['一、开播准备', '二、下播'])
		expect(tree[0].children.map((n) => n.text)).toEqual(['1.1 检查设备', '1.2 网络'])
		expect(tree[0].children[1].children.map((n) => n.text)).toEqual(['1.2.1 测速'])
		expect(tree[1].children.map((n) => n.text)).toEqual(['二点一 复盘'])
	})

	it('以 h2 开头（无 h1）时作为顶层节点；h3 没有父级时也能归位', () => {
		const tree = buildTocTree([
			{ id: 'a', level: 2, text: 'A' },
			{ id: 'b', level: 3, text: 'B' },
			{ id: 'c', level: 1, text: 'C' },
			{ id: 'd', level: 3, text: 'D' }
		])
		expect(tree.map((n) => n.text)).toEqual(['A', 'C'])
		expect(tree[0].children.map((n) => n.text)).toEqual(['B'])
		expect(tree[1].children.map((n) => n.text)).toEqual(['D'])
	})

	it('空列表返回空数组', () => {
		expect(buildTocTree([])).toEqual([])
		expect(buildTocTree(undefined)).toEqual([])
	})
})

describe('findActiveIndex · 滚动联动定位', () => {
	const tops = [
		{ id: 'a', top: 120 },
		{ id: 'b', top: 600 },
		{ id: 'c', top: 1500 }
	]

	it('第一个标题之前返回 -1', () => {
		expect(findActiveIndex(tops, 0, 0)).toBe(-1)
		expect(findActiveIndex(tops, 119.9, 0)).toBe(-1)
	})

	it('取最后一个 top <= scrollTop + threshold 的标题', () => {
		expect(findActiveIndex(tops, 120, 0)).toBe(0)
		expect(findActiveIndex(tops, 599, 0)).toBe(0)
		expect(findActiveIndex(tops, 600, 0)).toBe(1)
		expect(findActiveIndex(tops, 99999, 0)).toBe(2)
	})

	it('threshold 用于抵消固定头部：标题到达头部下沿即算激活', () => {
		expect(findActiveIndex(tops, 560, 40)).toBe(1)
		expect(findActiveIndex(tops, 559, 40)).toBe(0)
	})

	it('空缓存返回 -1', () => {
		expect(findActiveIndex([], 100, 40)).toBe(-1)
		expect(findActiveIndex(undefined, 100, 40)).toBe(-1)
	})
})
