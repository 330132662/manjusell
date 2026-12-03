/**
 * 全局登录态守卫（uni 端）
 *
 * 设计目标：全端「未登录一律跳转到未登录页」。
 * 登录态口径：与现有页面保持一致，以本地缓存 token（主播登录态）为准。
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
const AUTH_FREE_PAGES = [LOGIN_GATE_PAGE, LOGIN_PAGE, '/pages/contact-teacher/index', '/pages/anchor-mine/index']

/* ===================== 双凭证存储（管理员 / 学员分离） =====================
 * - admin_token：后台体系凭证（/admin/user/login 账号密码登录，
 *   或微信登录时后端按角色组识别出管理员签发的 admin_token）
 * - student_token：学员(gf_member)凭证（/wxapp/miniappLogin 等微信登录）
 * - login_role：本次登录身份 'admin' | 'student'
 * 旧版单键 token 做兼容迁移：导入本模块时一次性搬进 admin_token，
 * 且请求封装仍会回退读 token，老逻辑不受影响。
 */
const KEY_ADMIN_TOKEN = 'admin_token'
const KEY_STUDENT_TOKEN = 'student_token'
const KEY_ROLE = 'login_role'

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

/** 落登录会话：写身份键 + 双凭证 + 兼容旧键 token */
export function setLoginSession(role, token, extra = {}) {
	try {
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

/** 清空登录会话（双凭证 + 身份 + 兼容旧键） */
export function clearLoginSession() {
	try {
		uni.removeStorageSync(KEY_ADMIN_TOKEN)
		uni.removeStorageSync(KEY_STUDENT_TOKEN)
		uni.removeStorageSync(KEY_ROLE)
		uni.removeStorageSync('token')
	} catch (e) {}
}

/** 当前登录身份：'admin' | 'student' | '' */
export function getLoginRole() {
	return uni.getStorageSync(KEY_ROLE) || ''
}

/** 是否管理员（角色口径：管理员登录会话 + 持有 admin_token） */
export function isAdmin() {
	const role = getLoginRole()
	if (role === 'admin') return !!(uni.getStorageSync(KEY_ADMIN_TOKEN) || uni.getStorageSync('token'))
	if (role) return false // 显式标记为学员 -> 非管理员
	// 身份未知（历史登录态未写 login_role）：只要持有 admin_token / 旧键 token 即视为管理员。
	// 历史上单键 token 时代只有管理员登录，保持旧口径兼容。
	return !!(uni.getStorageSync(KEY_ADMIN_TOKEN) || uni.getStorageSync('token'))
}

/** 是否学员身份 */
export function isStudent() {
	return getLoginRole() === 'student'
}

/** 是否已登录（任意身份） */
export function isLogged() {
	return !!(uni.getStorageSync('token') || uni.getStorageSync(KEY_ADMIN_TOKEN) || uni.getStorageSync(KEY_STUDENT_TOKEN))
}

/** 管理员专属页面判定：功能切换页 + 主播/客服工作台全部页面（按前缀匹配） */
export function isAdminOnlyPath(path) {
	const p = normalizePathSafe(path)
	if (!p) return false
	if (p === ENTRY_PAGE) return true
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

/** 该路径是否无需登录 */
export function isAuthFree(path) {
	const p = normalizePath(path)
	return AUTH_FREE_PAGES.indexOf(p) !== -1
}

/**
 * 前往主播登录页。登录页在白名单内，不会被守卫拦截。
 */
export function goLoginPage() {
	uni.navigateTo({ url: LOGIN_PAGE })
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
 * 若已登录却停留在未登录落地页，则送回工作台。
 * 供 App.vue onLaunch / onShow 调用。
 */
export function guardCurrentPage() {
	const path = currentPath()
	if (!path) return

	// 已登录停留在落地页/功能切换页 -> 按身份分流：
	// 管理员回功能切换页；学员直接进视频上传页（学员无权使用后台工作台）
	if (isLogged() && (path === LOGIN_GATE_PAGE || path === ENTRY_PAGE)) {
		if (path === ENTRY_PAGE && isAdmin()) return
		uni.reLaunch({ url: isAdmin() ? HOME_PAGE : STUDENT_UPLOAD_PAGE })
		return
	}

	// 未登录且处于需登录页面 -> 去未登录页
	if (!isLogged() && !isAuthFree(path)) {
		uni.reLaunch({ url: LOGIN_GATE_PAGE })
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
				if (shouldBlock(url)) {
					// 已在落地页则忽略，避免重复 reLaunch
					if (currentPath() === LOGIN_GATE_PAGE) return
					return original.call(uni, { url: LOGIN_GATE_PAGE })
				}
				// 已登录学员访问管理员专属页（功能切换页/主播/客服工作台）-> 送回学员上传页
				if (isLogged() && isStudent() && isAdminOnlyPath(url)) {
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
	setLoginSession,
	clearLoginSession,
	isAdminOnlyPath,
	currentPath,
	isAuthFree,
	goLoginPage,
	enterWorkspace,
	switchWorkspace,
	backToEntry,
	shouldBlock,
	guardCurrentPage,
	installAuthGuard
}
