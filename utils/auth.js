/**
 * 全局登录态守卫（uni 端）
 *
 * 设计目标：全端「未登录一律跳转到未登录页」。
 * 登录态口径：本地缓存的会话快照 login_session（含身份/凭证/有效期），
 * 启动与每次进页先校验；旧版单键 token 兼容但按历史管理员口径处理。
 *
 * 实现思路：
 *  1) 全局包装 uni 的路由 API（navigateTo / redirectTo / reLaunch / switchTab），
 *     在跳转前判断目标页是否需要登录，未登录则改跳未登录页；
 *     —— 该方式不依赖页面生命周期，Vue2 / Vue3、任意端均生效。
 *  2) App.vue 的 onLaunch / onShow 调用 guardCurrentPage()，兜底处理
 *     冷启动直达、H5 刷新、后台切回等「不经过路由 API」的场景。
 *
 * 白名单：未登录页自身、主播登录页。二者必须放行，否则会死循环 / 无法登录。
 */
import { aesDecrypt } from '@/utils/aes'

/** 微信登录返回的 admin_token 经过后端 AES 二次加密（与 web 的 setToken(Decrypt(token)) 一致），
 *  必须先解密成原始 token 再落本地；请求头 DynamicToken 会再加密一次，否则后端 DecryptToken 报 decrypt error。 */
export function normalizeAdminToken(token) {
	if (!token) return ''
	try {
		const plain = aesDecrypt(String(token))
		return plain || token
	} catch (e) {
		return token
	}
}

// 未登录落地页
export const LOGIN_GATE_PAGE = '/pages/not-logged/index'
// 登录成功后的首页：功能切换页（主播 / 客服）—— 仅管理员可见
export const ENTRY_PAGE = '/pages/entry/index'
// 兼容旧引用：登录后首页统一指向功能切换页
export const HOME_PAGE = ENTRY_PAGE
// 学员视频上传页（学员登录成功后的落地页）
export const STUDENT_UPLOAD_PAGE = '/pages/student-upload/index'
// 主播工作台
export const ANCHOR_PAGE = '/pages/anchor-home/index'
// 客服工作台（客户会话列表）
export const SERVICE_PAGE = '/pages/wxkf-workbench/index'
// 客服数据看板
export const SERVICE_DASHBOARD_PAGE = '/pages/wxkf-dashboard/index'
// 客服账号与接待人员管理
export const SERVICE_ACCOUNT_PAGE = '/pages/wxkf-account/index'
// 访客消息检索与分析
export const SERVICE_MESSAGE_PAGE = '/pages/wxkf-message/index'
// 扣子答不出 · 触发人工
export const SERVICE_COZE_FALLBACK_PAGE = '/pages/wxkf-coze-fallback/index'
// 客服多维度统计分析
export const SERVICE_ANALYSIS_PAGE = '/pages/wxkf-analysis/index'
// 主播登录页
export const LOGIN_PAGE = '/pages/anchor-login/index'

// 无需登录即可访问的页面（算法按完整路径匹配）
// pagesWeb/portal：H5 混编首页，仅承载入口，不含业务数据，允许未登录访问
// pagesWeb/year-end：年度趣味总结，公开分享落地页（后端接口 noLogin/noAuth）
// pages/profile-center：个人中心，未登录时展示「去登录」，由页面自身处理，故不放守卫拦截
const AUTH_FREE_PAGES = [
	LOGIN_GATE_PAGE,
	LOGIN_PAGE,
	'/pages/contact-teacher/index',
	'/pages/anchor-mine/index',
	'/pagesWeb/portal/index',
	'/pagesWeb/year-end/index',
	'/pages/profile-center/index'
]

/* ===================== 登录态互通放行门闩 =====================
 * H5 落地可能带一次性票据（sso_code），换登录态是异步请求，这段时间本地还没有会话。
 * 若不放行守卫，刚进来的用户会被立刻踢去未登录页，票据白白作废。
 * 换票期间放行；换票结束后由调用方重跑守卫或重载页面（见 utils/sso.js）。
 */
let ssoPending = false

/** 进入 / 退出「登录态互通换票中」状态 */
export function setSsoPending(v) {
	ssoPending = !!v
}

/** 当前是否正在换票（换票期间守卫一律放行） */
export function isSsoPending() {
	return ssoPending
}

/* ===================== 双凭证存储（管理员 / 学员分离） =====================
 * - admin_token：后台体系凭证（/admin/user/login 账号密码登录，
 *   或微信登录时后端按角色组识别出管理员签发的 admin_token）
 * - student_token：学员(gf_member)凭证（/wxapp/miniappLogin 等微信登录）
 * - login_role：本次登录身份 'admin' | 'student'
 * - login_session：完整会话快照 { role, token, sessionId, uid, savedAt, expireAt }，
 *   启动/进页时先读它校验身份与有效期；后端 token 真过期仍以 401 为准。
 * 旧版单键 token 做兼容迁移：导入本模块时一次性搬进 admin_token，
 * 且请求封装仍会回退读 token，老逻辑不受影响。
 */
const KEY_ADMIN_TOKEN = 'admin_token'
const KEY_STUDENT_TOKEN = 'student_token'
const KEY_ROLE = 'login_role'
const KEY_SESSION = 'login_session'

// 本地会话有效期（24h）：防止长期闲置后残留陈旧缓存；每次成功请求会滑动续期。
// 后端 JWT 的实际有效期更短时，401 熔断会立即清掉本地会话并要求重新登录，两者不冲突。
export const SESSION_TTL_MS = 24 * 60 * 60 * 1000

// 旧版单键迁移（模块加载时执行一次）：历史上只有管理员登录，迁移进 admin_token
;(() => {
	try {
		const legacy = uni.getStorageSync('token')
		if (legacy && !uni.getStorageSync(KEY_ADMIN_TOKEN) && !uni.getStorageSync(KEY_STUDENT_TOKEN)) {
			uni.setStorageSync(KEY_ADMIN_TOKEN, legacy)
			uni.setStorageSync(KEY_ROLE, 'admin')
		}
	} catch (e) {}
})()

/** 落登录会话：写会话快照（含会话标识/身份/有效期）+ 身份键 + 双凭证 + 兼容旧键 token */
export function setLoginSession(role, token, extra = {}) {
	try {
		const now = Date.now()
		const session = {
			role,
			token,
			sessionId: String(extra.sessionId || String(token || '').slice(0, 24)),
			uid: extra.uid || uni.getStorageSync('uid') || '',
			savedAt: now,
			expireAt: now + SESSION_TTL_MS
		}
		uni.setStorageSync(KEY_SESSION, session)
		uni.setStorageSync(KEY_ROLE, role)
		if (role === 'admin') {
			uni.setStorageSync(KEY_ADMIN_TOKEN, token)
			// 微信登录识别出的管理员可能同时持有学员身份，保留学员凭证
			if (extra.studentToken) uni.setStorageSync(KEY_STUDENT_TOKEN, extra.studentToken)
		} else {
			uni.setStorageSync(KEY_STUDENT_TOKEN, token)
		}
		// 兼容仍直接读 token 的老页面
		uni.setStorageSync('token', token)
	} catch (e) {}
}

/** 清空登录会话（会话快照 + 双凭证 + 身份 + 兼容旧键 + 学员资料） */
export function clearLoginSession() {
	try {
		uni.removeStorageSync(KEY_SESSION)
		uni.removeStorageSync(KEY_ADMIN_TOKEN)
		uni.removeStorageSync(KEY_STUDENT_TOKEN)
		uni.removeStorageSync(KEY_ROLE)
		uni.removeStorageSync('token')
		uni.removeStorageSync('student_profile')
		// 清理功能选择页的入口权限缓存，避免切换账号后沿用上一个账号的入口
		uni.removeStorageSync('entry_permissions_v1')
	} catch (e) {}
}

/**
 * 读取并校验本地会话：身份合法 + 凭证在 + 未过期 + 与持久化凭证一致。
 * 过期/篡改/缺失一律清掉本地缓存并返回 null（引导重新登录）。
 * 历史登录态（无 login_session 快照）按单键 token 兼容，身份默认管理员。
 */
export function getValidSession() {
	let s = null
	try {
		s = uni.getStorageSync(KEY_SESSION)
	} catch (e) {}
	if (!s || typeof s !== 'object' || !s.token || (s.role !== 'admin' && s.role !== 'student')) {
		return legacySession()
	}
	const expireAt = Number(s.expireAt || 0)
	if (!expireAt || Date.now() > expireAt) {
		clearLoginSession()
		return null
	}
	const flat = s.role === 'admin' ? uni.getStorageSync(KEY_ADMIN_TOKEN) : uni.getStorageSync(KEY_STUDENT_TOKEN)
	// 有会话快照时只认对应的身份凭证；旧键 token 仅用于无快照的历史登录态兼容
	if (s.token !== flat) {
		clearLoginSession() // 会话快照与凭证不一致，视为失效
		return null
	}
	return s
}

/** 兼容历史单键 token 登录态（未写 login_session 快照时） */
function legacySession() {
	const role = uni.getStorageSync(KEY_ROLE) === 'student' ? 'student' : 'admin'
	const token = role === 'admin'
		? (uni.getStorageSync(KEY_ADMIN_TOKEN) || uni.getStorageSync('token'))
		: (uni.getStorageSync(KEY_STUDENT_TOKEN) || uni.getStorageSync('token'))
	if (!token) return null
	return {
		role, token, sessionId: '', uid: uni.getStorageSync('uid') || '',
		savedAt: 0, expireAt: 0, legacy: true
	}
}

/** 成功请求后滑动续期本地会话（无快照的历史登录态不动） */
export function touchLoginSession() {
	const s = getValidSession()
	if (!s || s.legacy) return
	s.expireAt = Date.now() + SESSION_TTL_MS
	try {
		uni.setStorageSync(KEY_SESSION, s)
	} catch (e) {}
}

/** 当前登录身份：'admin' | 'student' | ''（先校验会话有效性） */
export function getLoginRole() {
	const s = getValidSession()
	return s ? s.role : ''
}

/** 是否管理员（以有效会话的角色为准） */
export function isAdmin() {
	return getLoginRole() === 'admin'
}

/** 是否学员身份 */
export function isStudent() {
	return getLoginRole() === 'student'
}

/** 是否已登录（本地会话有效） */
export function isLogged() {
	return !!getValidSession()
}

/** 管理员专属页面判定：功能切换页 + 主播/客服工作台全部页面（按前缀匹配） */
export function isAdminOnlyPath(path) {
	const p = normalizePathSafe(path)
	if (!p) return false
	// 主播登录页不是管理员专属页：人人可进，账号密码登录入口不能被身份守卫改跳
	if (p === LOGIN_PAGE) return false
	if (p === ENTRY_PAGE) return true
	if (p === '/pages/general-settings/index' || p === '/pages/a11y-setting/index') return true
	return p.indexOf('/pages/anchor-') === 0 || p.indexOf('/pages/wxkf-') === 0
}

function normalizePathSafe(url) {
	if (!url || typeof url !== 'string') return ''
	let path = url.split('?')[0].split('#')[0]
	if (path.charAt(0) !== '/') path = '/' + path
	return path
}

/** 统一的路径归一化：去掉 query/hash，补齐前导斜杠 */
function normalizePath(url) {
	if (!url || typeof url !== 'string') return ''
	let path = url.split('?')[0].split('#')[0]
	if (path.charAt(0) !== '/') path = '/' + path
	return path
}

/** 当前页面路径（形如 /pages/xxx/index） */
export function currentPath() {
	const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : []
	const cur = pages && pages[pages.length - 1]
	return cur && cur.route ? normalizePath(cur.route) : ''
}

/**
 * 去掉协议/域名，只保留站内路径（含 query，保留参数才能回到原页面状态）
 */
function normalizeUrlKeepQuery(url) {
	if (!url || typeof url !== 'string') return ''
	let u = url.trim()
	if (!u) return ''
	const protoIdx = u.indexOf('://')
	if (protoIdx > -1) {
		// 绝对地址：只取 hash 路由部分（H5 统一 hash 模式）
		const hashIdx = u.indexOf('#/')
		u = hashIdx > -1 ? u.slice(hashIdx + 1) : ''
	}
	if (!u) return ''
	if (u.charAt(0) !== '/') u = '/' + u
	return u
}

/**
 * 当前页面的完整路径（含 query）。
 * H5 优先从 location.hash 取，能保住 ?admin_id=1 这类参数；
 * 其它端退回 currentPath()。
 */
export function currentFullPath() {
	if (typeof window !== 'undefined') {
		try {
			const hash = window.location.hash || ''
			const i = hash.indexOf('#/')
			if (i >= 0) {
				const p = hash.slice(i + 1)
				if (p.charAt(0) === '/') return p
			}
		} catch (e) {}
	}
	return currentPath()
}

/**
 * 构造带 redirect 的登录门页地址（仅 H5 生效）。
 * 登录成功后可凭 redirect 回到触发登录前所在的页面。
 * 小程序端保持原行为（页面栈由平台托管，不需要手动回跳）。
 * @param {string} target 目标页面，缺省取当前页
 */
export function loginGateUrl(target) {
	if (typeof window === 'undefined') return LOGIN_GATE_PAGE
	const back = normalizeUrlKeepQuery(target || currentFullPath())
	if (!back || back === LOGIN_GATE_PAGE) return LOGIN_GATE_PAGE
	return LOGIN_GATE_PAGE + '?redirect=' + encodeURIComponent(back)
}

/** 该路径是否无需登录 */
export function isAuthFree(path) {
	const p = normalizePath(path)
	return AUTH_FREE_PAGES.indexOf(p) !== -1
}

/**
 * 前往主播登录页。登录页在白名单内，不会被守卫拦截。
 */
export function goLoginPage(target) {
	// H5 下把回跳目标透传给登录页，登录成功后由登录页回到原页面
	const t = typeof window === 'undefined' ? '' : target
	uni.navigateTo({ url: t ? LOGIN_PAGE + '?redirect=' + encodeURIComponent(t) : LOGIN_PAGE })
}

/**
 * 进入工作台：用 navigateTo 保留中转页在栈底。
 * 这样工作台按返回键只会回到中转页，而不会落到其他身份的主页。
 * 注意：本项目未配置原生 tabBar，navigateTo 可正常跳转。
 */
export function enterWorkspace(target) {
	const url = typeof target === 'string' ? target : target && target.url
	if (!url) return
	// 已在目标页则不重复入栈
	if (currentPath() === normalizePath(url)) return
	uni.navigateTo({ url })
}

/**
 * 身份切换：先清栈回中转页，再从中转页进入目标工作台。
 * 通过 next 参数让中转页在 onLoad 自动进入目标，最终栈恒为 [entry, target]，
 * 避免栈内残留其他身份页面导致返回键串台。
 */
export function switchWorkspace(target) {
	const url = typeof target === 'string' ? target : target && target.url
	if (!url) return
	uni.reLaunch({
		url: `${ENTRY_PAGE}?next=${encodeURIComponent(url)}`
	})
}

/**
 * 回到中转页：用于工作台左上角返回与"切换身份"入口。
 * 栈内已有中转页（正常从 entry navigateTo 进入）则回退到它，保留栈底；
 * 否则（H5 刷新直达、栈被 tabbar reLaunch 清空）重建栈到中转页。
 */
export function backToEntry() {
	const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : []
	const list = pages || []
	const idx = list.findIndex((p) => '/' + ((p && p.route) || '') === ENTRY_PAGE)
	if (idx >= 0 && idx < list.length - 1) {
		uni.navigateBack({ delta: list.length - 1 - idx })
		return
	}
	// 空栈时 idx === -1 且 length-1 === -1，必须排除，否则会误判为"已在中转页"而不重建
	if (idx >= 0 && idx === list.length - 1) return
	uni.reLaunch({ url: ENTRY_PAGE })
}

/**
 * 判断一次跳转是否应被拦截：未登录 且 目标页需登录
 * @param {string} url 目标地址
 * @returns {boolean}
 */
export function shouldBlock(url) {
	const path = normalizePath(url)
	if (!path) return false
	if (isAuthFree(path)) return false
	return !isLogged()
}

/**
 * 拦截兜底：检查「当前页面」是否处于未登录越权状态，是则跳未登录页；
 * 管理员停留在公共落地页则送回工作台。
 * 供 App.vue onLaunch / onShow 调用。
 *
 * 学员策略：允许停留/返回公共页（看视频、分享、重新登录），
 * 不再因「会话有效」被强制弹回视频上传页；仅禁止进入管理员专属页。
 */
export function guardCurrentPage() {
	const path = currentPath()
	if (!path) return
	// 登录态互通换票中：先放行，等换票结束由调用方重载页面/重跑守卫
	if (ssoPending) return
	const session = getValidSession()

	// 主播账号登录页：无论微信 unionid 是否绑定管理员、本地是否已有有效会话，
	// 一律停留在账号密码登录页，不做任何自动跳转（用户可随时重新登录/切换账号）
	if (path === LOGIN_PAGE) return

	// 公共落地页：管理员回功能切换页；学员放行（允许停留公共页，不强制进上传页）
	if (session && path === LOGIN_GATE_PAGE) {
		if (session.role === 'admin') uni.reLaunch({ url: HOME_PAGE })
		return
	}

	// 功能切换页（管理员专属）：学员送回上传页；管理员放行
	if (session && path === ENTRY_PAGE) {
		if (session.role === 'student') uni.reLaunch({ url: STUDENT_UPLOAD_PAGE })
		return
	}

	// 会话缺失/过期/失效且处于需登录页面 -> 去未登录页（带 redirect，登录后可回原页）
	if (!session && !isAuthFree(path)) {
		uni.reLaunch({ url: loginGateUrl(currentFullPath()) })
	}
}

/**
 * 安装全局路由守卫：包装 uni 路由 API。
 * 幂等设计，重复调用不会重复包装。
 */
export function installAuthGuard() {
	const methods = ['navigateTo', 'redirectTo', 'reLaunch', 'switchTab']
	methods.forEach((name) => {
		try {
			const original = uni[name]
			if (typeof original !== 'function' || original.__authGuarded) return

			const guarded = function (options = {}) {
				const url = typeof options === 'string' ? options : options && options.url
				// 登录态互通换票中：放行本次跳转（换票完成后调用方会重载页面并重跑守卫）
				if (ssoPending) return original.call(uni, options)
				// 目标就是主播登录页：无论当前会话/unionid 绑定状态，直接放行，不改写目标
				if (normalizePath(url) === LOGIN_PAGE) {
					return original.call(uni, options)
				}
				const session = getValidSession()
				if (!session && !isAuthFree(url)) {
					// 已在登录门页：只更新 redirect，避免静默丢弃本次目标
					if (currentPath() === LOGIN_GATE_PAGE) {
						const next = loginGateUrl(url)
						if (next !== LOGIN_GATE_PAGE) return original.call(uni, { url: next })
						return
					}
					// 未登录：带 redirect 去登录门页，登录成功后可回原页
					return original.call(uni, { url: loginGateUrl(url) })
				}
				// 已登录学员访问管理员专属页（功能切换页/主播/客服工作台）-> 送回学员上传页
				if (session && session.role === 'student' && isAdminOnlyPath(url)) {
					if (currentPath() === STUDENT_UPLOAD_PAGE) return
					return original.call(uni, { url: STUDENT_UPLOAD_PAGE })
				}
				return original.call(uni, options)
			}
			guarded.__authGuarded = true
			uni[name] = guarded
		} catch (e) {
			// 个别端/运行时不允许改写 uni 方法时静默降级：
			// 页面级 onLoad 守卫（App.vue + 各业务页）仍是主防线，不影响启动
		}
	})
}

export default {
	LOGIN_GATE_PAGE,
	ENTRY_PAGE,
	HOME_PAGE,
	STUDENT_UPLOAD_PAGE,
	ANCHOR_PAGE,
	SERVICE_PAGE,
	SERVICE_DASHBOARD_PAGE,
	SERVICE_ACCOUNT_PAGE,
	SERVICE_MESSAGE_PAGE,
	SERVICE_COZE_FALLBACK_PAGE,
	SERVICE_ANALYSIS_PAGE,
	LOGIN_PAGE,
	isLogged,
	isAdmin,
	isStudent,
	getLoginRole,
	getValidSession,
	touchLoginSession,
	SESSION_TTL_MS,
	setLoginSession,
	clearLoginSession,
	isAdminOnlyPath,
	currentPath,
	currentFullPath,
	loginGateUrl,
	isAuthFree,
	goLoginPage,
	enterWorkspace,
	switchWorkspace,
	backToEntry,
	shouldBlock,
	guardCurrentPage,
	installAuthGuard,
	setSsoPending,
	isSsoPending
}
