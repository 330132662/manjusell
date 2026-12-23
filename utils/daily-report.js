/**
 * 工作汇报（日报 / 周报 / 月报）模板注册与数据契约 —— sddy 主播工作台端。
 *
 * 与 dyvue/src/views/liveops/daily-report/templates/{registry,payload}.ts 保持一致：
 *   - 模板 key：anchor_full（主播日报）、simple（简洁日报）、weekly（周报）、monthly（月报）
 *   - data_json 快照结构由这里的纯函数维护，页面只负责渲染与编辑 form
 *   - 周报锚点日期 = 所在周的周日（最迟一天）；月报锚点日期 = 当月最后一天
 *
 * 新增模板时必须同步修改：
 *   1) 本文件 DAILY_REPORT_TEMPLATES / createDefaultForm / buildSnapshot / validateReport
 *   2) 对应页面表单
 *   3) 后端 internal/logic/admin_dailyreport/admin_dailyreport.go 的 dailyReportTemplateNames 白名单
 */

export const DEFAULT_TEMPLATE_KEY = 'anchor_full'

/** 模板元信息（与后端白名单一一对应） */
export const DAILY_REPORT_TEMPLATES = [
	{
		key: 'anchor_full',
		name: '主播日报',
		description: '分场数据、目标达成、合规自检与复盘计划',
		fields: ['分场数据', '目标达成', '合规自检', '复盘计划', '下播检查'],
		category: 'anchor',
		period: 'day'
	},
	{
		key: 'simple',
		name: '简洁日报',
		description: '聚焦每日总结、明日计划与所需支持',
		fields: ['今日总结', '明日计划', '需要的支持'],
		category: 'work',
		period: 'day'
	},
	{
		key: 'weekly',
		name: '周报',
		description: '本周总结与目标达成、下周计划与重点',
		fields: ['本周总结', '目标达成', '下周计划', '下周重点'],
		category: 'work',
		period: 'week'
	},
	{
		key: 'monthly',
		name: '月报',
		description: '本月总结与目标达成、下月计划与重点',
		fields: ['本月总结', '目标达成', '下月计划', '下月重点'],
		category: 'work',
		period: 'month'
	}
]

/** 工作汇报入口分组：日报（主播日报 + 简洁日报）→ 周报 → 月报 */
export function getWorkGroups() {
	const pick = (keys) => DAILY_REPORT_TEMPLATES.filter((t) => keys.indexOf(t.key) >= 0)
	return [
		{ label: '日报', items: pick(['anchor_full', 'simple']) },
		{ label: '周报', items: pick(['weekly']) },
		{ label: '月报', items: pick(['monthly']) }
	]
}

export function isTemplateKey(key) {
	return typeof key === 'string' && DAILY_REPORT_TEMPLATES.some((t) => t.key === key)
}

export function getTemplateMeta(key) {
	return DAILY_REPORT_TEMPLATES.find((t) => t.key === key) || DAILY_REPORT_TEMPLATES[0]
}

/** 模板期间：day | week | month */
export function getTemplatePeriod(key) {
	const meta = DAILY_REPORT_TEMPLATES.find((t) => t.key === key)
	return (meta && meta.period) || 'day'
}

/** 是否为主播日报（历史存量记录 template_key 可能为空，按主播日报处理） */
export function isAnchorTemplate(key) {
	return !key || key === 'anchor_full'
}

// ==================== 日期 / 期间工具 ====================

export function pad2(n) {
	return String(n).padStart(2, '0')
}

export function fmtDate(d) {
	return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate())
}

/** 安全解析 YYYY-MM-DD（不依赖各端 Date 字符串解析差异） */
export function parseDate(s) {
	const m = String(s || '').slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/)
	if (!m) return null
	const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
	return isNaN(d.getTime()) ? null : d
}

export function todayStr() {
	return fmtDate(new Date())
}

/**
 * 把任意日期归一到「本周的周日」（周报锚点 = 周一~周日的最后一天，最迟周日）。
 * 例：2026-12-21（周一）→ 2026-12-27（本周日）；2026-12-27（周日）→ 2026-12-27。
 */
export function toSunday(s) {
	const d = parseDate(s)
	if (!d) return s
	const offset = (7 - d.getDay()) % 7 // 周日(0)→0，周一(1)→6，周六(6)→1
	d.setDate(d.getDate() + offset)
	return fmtDate(d)
}

/** 把 YYYY-MM 或 YYYY-MM-DD 归一为当月最后一天（月末为月报锚点，最迟一天） */
export function toMonthEnd(s) {
	const str = String(s || '')
	const y = Number(str.slice(0, 4))
	const m = Number(str.slice(5, 7))
	if (!y || !m) return str
	const last = new Date(y, m, 0).getDate() // 下月第 0 天 = 本月最后一天
	return str.slice(0, 4) + '-' + pad2(m) + '-' + pad2(last)
}

/** 某个模板默认期间锚点日期：周报=本周日，月报=本月末，其余=今天 */
export function periodDefaultDate(key) {
	if (key === 'weekly') return toSunday(todayStr())
	if (key === 'monthly') return toMonthEnd(todayStr())
	return todayStr()
}

/** 列表/详情展示的期间文案：周报「周一 ~ 周日」，月报「YYYY-MM」，其余返回原日期 */
export function formatReportPeriod(key, reportDate) {
	const d = String(reportDate || '')
	if (key === 'weekly') {
		const end = parseDate(d)
		if (!end) return d
		const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 6)
		return fmtDate(start) + ' ~ ' + fmtDate(end)
	}
	if (key === 'monthly') return d.slice(0, 7)
	return d
}

// ==================== 附件 ====================

/** 是否为图片附件（优先 mime，其次按扩展名兜底） */
export function isImageAttachment(a) {
	if (!a) return false
	if (String(a.mime || '').indexOf('image/') === 0) return true
	return /\.(png|jpe?g|gif|webp|ico|bmp)$/i.test(a.name || a.url || '')
}

/** 文件大小格式化 */
export function formatFileSize(size) {
	const n = Number(size)
	if (!n || isNaN(n)) return ''
	if (n < 1024) return n + ' B'
	if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB'
	return (n / 1024 / 1024).toFixed(1) + ' MB'
}

/** 查看/打开附件（图片走预览，H5 新窗口打开，小程序 / App 下载后打开文档） */
export function openAttachment(a) {
	if (!a || !a.url) return
	if (isImageAttachment(a)) {
		uni.previewImage({
			urls: [a.url],
			current: a.url,
			fail: (err) => {
				uni.showToast({
					title: "" + err.errMsg,
					icon: "none"
				})
			}
		})
		return
	}
	// #ifdef H5
	window.open(a.url, '_blank')
	// #endif
	// #ifndef H5
	uni.showLoading({ title: '打开中…' })
	uni.downloadFile({
		url: a.url,
		success: (res) => {
			uni.hideLoading()
			uni.openDocument({
				filePath: res.tempFilePath,
				showMenu: true,
				fail: (err) => {
					uni.showToast({
						title: "" + err.errMsg,
						icon: "none"
					})
				}
			})
		},
		fail: (err) => {
			uni.hideLoading()
			uni.showToast({
				title: "" + err.errMsg,
				icon: "none"
			})
		}
	})
	// #endif
}

// ==================== 表单 / 快照 ====================

export function newSession() {
	return {
		account: '',
		time: '',
		platform: '',
		sales: '',
		openView: '',
		closeView: '',
		gmv: '',
		orders: '',
		onlineEnd: ''
	}
}

/** 达成率 / 转化率：done ÷ target，保留一位小数；无目标返回空串 */
export function achieveRate(done, target) {
	const d = Number(done)
	const t = Number(target)
	if (!t || isNaN(d) || isNaN(t)) return ''
	return ((d / t) * 100).toFixed(1) + '%'
}

/** 分场转化率 = 单量 ÷ 下播场观 */
export function sessionConv(s) {
	return achieveRate(s && s.orders, s && s.closeView)
}

function createAnchorFullForm() {
	return {
		date: todayStr(),
		name: '',
		team: '',
		sessions: [newSession(), newSession(), newSession()],
		dayTargetOrders: '',
		dayDoneOrders: '',
		dayTargetGmv: '',
		dayDoneGmv: '',
		monthTargetOrders: '',
		monthDoneOrders: '',
		monthTargetGmv: '',
		monthDoneGmv: '',
		compliance: '',
		complianceNote: '',
		summary: '',
		plan: '',
		highlights: '',
		deviceCheck: '已完成（已关设备，空调，物料归位）',
		leaderReview: '',
		attachments: []
	}
}

function createSimpleForm() {
	return {
		date: todayStr(),
		name: '',
		team: '',
		summary: '',
		plan: '',
		support: '',
		other: '',
		attachments: []
	}
}

function createPeriodForm(key) {
	return {
		date: periodDefaultDate(key),
		name: '',
		team: '',
		summary: '',
		goalAchievement: '',
		plan: '',
		nextFocus: '',
		support: '',
		attachments: []
	}
}

/** 按模板创建默认表单 */
export function createDefaultForm(key) {
	if (key === 'simple') return createSimpleForm()
	if (key === 'weekly' || key === 'monthly') return createPeriodForm(key)
	return createAnchorFullForm()
}

/** 将后端 data_json 回填进 form（只回填模板已有字段，避免多余键污染） */
export function applyRemoteData(key, form, data) {
	if (!data || typeof data !== 'object') return
	const defaults = createDefaultForm(key)
	Object.keys(defaults).forEach((k) => {
		const val = data[k]
		if (val !== undefined && val !== null) form[k] = val
	})
	if (key === 'anchor_full' && !Array.isArray(form.sessions)) {
		form.sessions = [newSession(), newSession(), newSession()]
	}
	if (key === 'anchor_full' && Array.isArray(form.sessions) && !form.sessions.length) {
		form.sessions = [newSession()]
	}
	if (key === 'anchor_full' && Array.isArray(form.sessions)) {
		// 数字字段统一转字符串，避免 uni-app input 回显异常
		form.sessions = form.sessions.map((s) => {
			const row = Object.assign(newSession(), s || {})
			;['openView', 'closeView', 'gmv', 'orders', 'onlineEnd'].forEach((k) => {
				if (row[k] !== undefined && row[k] !== null) row[k] = String(row[k])
			})
			return row
		})
	}
	;['dayTargetOrders', 'dayDoneOrders', 'dayTargetGmv', 'dayDoneGmv', 'monthTargetOrders', 'monthDoneOrders', 'monthTargetGmv', 'monthDoneGmv'].forEach((k) => {
		if (form[k] !== undefined && form[k] !== null) form[k] = String(form[k])
	})
	if (!Array.isArray(form.attachments)) {
		form.attachments = []
	}
	if (!form.date) form.date = periodDefaultDate(key)
}

const SESSION_NUM_KEYS = ['openView', 'closeView', 'gmv', 'orders', 'onlineEnd']
const TARGET_NUM_KEYS = ['dayTargetOrders', 'dayDoneOrders', 'dayTargetGmv', 'dayDoneGmv', 'monthTargetOrders', 'monthDoneOrders', 'monthTargetGmv', 'monthDoneGmv']

function toNumOrUndef(v) {
	if (v === '' || v === null || v === undefined) return undefined
	const n = Number(v)
	return isNaN(n) ? undefined : n
}

/** 组装写入 data_json 的整份快照（与 dyvue / 后端约定保持一致） */
export function buildSnapshot(key, form) {
	const f = form || {}
	const attachments = Array.isArray(f.attachments) ? f.attachments : []
	if (key === 'simple') {
		return {
			date: f.date || '',
			name: f.name || '',
			team: f.team || '',
			summary: f.summary || '',
			plan: f.plan || '',
			support: f.support || '',
			other: f.other || '',
			attachments: attachments
		}
	}
	if (key === 'weekly' || key === 'monthly') {
		return {
			date: f.date || '',
			name: f.name || '',
			team: f.team || '',
			summary: f.summary || '',
			goalAchievement: f.goalAchievement || '',
			plan: f.plan || '',
			nextFocus: f.nextFocus || '',
			support: f.support || '',
			attachments: attachments
		}
	}
	const sessions = Array.isArray(f.sessions) ? f.sessions : []
	const totalGmv = sessions.reduce((a, s) => a + (Number(s && s.gmv) || 0), 0)
	const totalOrders = sessions.reduce((a, s) => a + (Number(s && s.orders) || 0), 0)
	const totalCloseView = sessions.reduce((a, s) => a + (Number(s && s.closeView) || 0), 0)
	const snapshot = JSON.parse(JSON.stringify(f))
	snapshot.sessions = sessions.map((s) => {
		const out = Object.assign({}, s)
		SESSION_NUM_KEYS.forEach((k) => {
			out[k] = toNumOrUndef(out[k])
		})
		return out
	})
	TARGET_NUM_KEYS.forEach((k) => {
		snapshot[k] = toNumOrUndef(snapshot[k])
	})
	snapshot.totalGmv = Number(totalGmv) || 0
	snapshot.totalOrders = Number(totalOrders) || 0
	snapshot.avgConv = achieveRate(totalOrders, totalCloseView) || ''
	snapshot.attachments = attachments
	return snapshot
}

/** 提交前必填校验（与 dyvue 表单上的 * 标记保持一致）；返回空串表示通过 */
export function validateReport(key, form) {
	const f = form || {}
	if (!f.date) {
		if (key === 'weekly') return '请选择周期（周）'
		if (key === 'monthly') return '请选择周期（月）'
		return '请选择日期'
	}
	if (key === 'simple') {
		if (!String(f.summary || '').trim()) return '请填写今日工作总结/收获'
		if (!String(f.plan || '').trim()) return '请填写明日工作计划'
	} else if (key === 'weekly' || key === 'monthly') {
		const scope = key === 'weekly' ? '本周' : '本月'
		const next = key === 'weekly' ? '下周' : '下月'
		if (!String(f.summary || '').trim()) return '请填写' + scope + '工作总结/收获'
		if (!String(f.plan || '').trim()) return '请填写' + next + '工作计划'
	}
	return ''
}

/** 记录状态展示：已提交 / 已退回（草稿带退回原因） / 草稿 */
export function reportStatusView(record) {
	const r = record || {}
	if (Number(r.status) === 2) return { text: '已提交', cls: 'gf-tag-ink' }
	if (r.return_reason) return { text: '已退回', cls: 'gf-tag-red' }
	return { text: '草稿', cls: 'gf-tag-gray' }
}

export default {
	DAILY_REPORT_TEMPLATES,
	getWorkGroups,
	isTemplateKey,
	getTemplateMeta,
	getTemplatePeriod,
	isAnchorTemplate,
	periodDefaultDate,
	formatReportPeriod,
	toSunday,
	toMonthEnd,
	createDefaultForm,
	applyRemoteData,
	buildSnapshot,
	validateReport
}