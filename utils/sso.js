/**
 * 登录态互通（SSO）：学员小程序 <-> 工作台小程序 <-> H5
 *
 * 为什么不用「把 token 拼到 URL 上」：
 *   token 会进入地址栏、Referer、分享卡片和服务器日志，泄露面太大。
 * 后端统一用一次性票据：
 *   源端（已登录）--POST /wxapp/ssoTicket--> code（32 位，60 秒，用后即焚）
 *   目标端      --POST /wxapp/wxLoginTicket--> 完整登录态（member token + admin_token）
 *
 * 兑换接口复用 H5 公众号授权回跳用的同一个接口，所以前端拿到的字段与 /wxapp/miniappLogin 一致。
 */
import { postQuiet } from '@/utils/request'
import {
	getLoginRole,
	setLoginSession,
	normalizeAdminToken,
	currentFullPath,
	setSsoPending,
	isSsoPending
} from '@/utils/auth'

/* ===================== 取票 ===================== */

/**
 * 用当前登录态换一次性票据。
 * 管理员走后台票据接口（票里带 admin_token，可顺带带出学员身份），学员走 member 接口。
 * @param {string} from 来源端标识，仅用于后端日志与消费时的来源域校验
 * @returns {Promise<string>} 票据 code
 */
export function createSsoTicket(from) {
	const role = getLoginRole()
	if (!role) return Promise.reject(new Error('未登录'))
	const url = role === 'admin' ? '/admin/user/ssoTicket' : '/wxapp/ssoTicket'
	return postQuiet(url, { from: from || '' }).then((data) => {
		const code = (data && data.code) || ''
		if (!code) throw new Error('登录票据为空')
		return code
	})
}

/* ===================== 换票登录态 ===================== */

/**
 * 把换票结果落成本地登录会话。
 * 口径与「微信登录」「H5 公众号授权回跳」完全一致：命中管理员优先落管理员会话，
 * 同时保留学员凭证（工作台里的学员页仍可直接用）。
 * @param {object} res /wxapp/wxLoginTicket 返回的 data
 * @returns {boolean} 是否落成功
 */
export function applySsoLogin(res) {
	if (!res || !res.token) return false
	if (res.is_admin && res.admin_token) {
		setLoginSession('admin', normalizeAdminToken(res.admin_token), {
			studentToken: res.token,
			uid: res.uid,
			sessionId: res.openid || res.union_id
		})
	} else {
		setLoginSession('student', res.token, {
			uid: res.uid,
			sessionId: res.openid || res.union_id
		})
	}
	if (res.uid) uni.setStorageSync('uid', res.uid)
	if (res.openid) uni.setStorageSync('openid', res.openid)
	if (res.union_id) uni.setStorageSync('union_id', res.union_id)
	if (res.nickname || res.avatar) {
		uni.setStorageSync('student_profile', {
			nickname: res.nickname || '',
			avatar: res.avatar || ''
		})
	}
	return true
}

/* ===================== H5 落地消费票据 ===================== */

/**
 * 读取 H5 地址上的 sso_code。
 * 兼容两种形态：
 *   1. 普通 query：/index.html?sso_code=xxx
 *   2. hash 路由 query：/index.html#/pagesWeb/portal/index?sso_code=xxx
 */
export function readH5SsoCode() {
	if (typeof window === 'undefined') return ''
	try {
		const search = window.location.search || ''
		if (search) {
			const v = new URLSearchParams(search.replace(/^\?/, '')).get('sso_code')
			if (v) return v
		}
		const hash = window.location.hash || ''
		const qIdx = hash.indexOf('?')
		if (qIdx > -1) {
			const v = new URLSearchParams(hash.substring(qIdx + 1)).get('sso_code')
			if (v) return v
		}
	} catch (e) {}
	return ''
}

/**
 * 从地址上抹掉 sso_code（只改历史记录，不触发路由跳转）。
 * 目的：票据用后即焚，留在地址栏会被用户复制/分享出去，也影响页面刷新后的重复消费。
 */
export function cleanSsoCodeFromUrl() {
	if (typeof window === 'undefined') return
	try {
		const loc = window.location
		if (!window.history || typeof window.history.replaceState !== 'function') return
		const search = removeQueryKey(loc.search || '', 'sso_code')
		const hash = removeQueryKey(loc.hash || '', 'sso_code')
		window.history.replaceState(window.history.state, '', loc.pathname + search + hash)
	} catch (e) {}
}

/** 从 "?a=1&b=2" 或 "#/path?a=1" 这类字符串里删掉指定参数 */
function removeQueryKey(str, key) {
	const qIdx = str.indexOf('?')
	if (qIdx === -1) return str
	const head = str.substring(0, qIdx + 1)
	const kept = str.substring(qIdx + 1).split('&').filter((kv) => {
		if (!kv) return false
		const k = kv.split('=')[0]
		return k !== key
	})
	return kept.length ? head + kept.join('&') : head.substring(0, head.length - 1)
}

/**
 * H5 冷启动消费票据：换登录态 + 清理地址 + 重载当前页。
 *
 * 为什么换完要 reLaunch：
 *   App.onLaunch 是同步返回的，异步换票完成时首屏页已经开始渲染（此时还没有登录态），
 *   页面自己的 onLoad 请求会以未登录身份发出。重载同路径可以让页面在「已登录」状态下
 *   重新走一遍 onLoad / 守卫，行为与正常登录后进入完全一致。
 *
 * @param {string} code 票据
 * @returns {Promise<boolean>} 是否换票成功（失败一律静默降级，不影响原有未登录流程）
 */
export function consumeH5SsoCode(code) {
	if (!code || isSsoPending()) return Promise.resolve(false)
	setSsoPending(true)
	cleanSsoCodeFromUrl()
	return postQuiet('/wxapp/wxLoginTicket', { ticket: code })
		.then((data) => applySsoLogin(data))
		.catch((e) => {
			console.warn('[sso] H5 换票失败，按未登录处理', (e && e.message) || e)
			return false
		})
		.then((ok) => {
			setSsoPending(false)
			const target = currentFullPath()
			if (ok && target) uni.reLaunch({ url: target })
			return ok
		})
}

/* ===================== H5 -> 小程序 ===================== */

/** 当前网页是否运行在小程序的 web-view 里（此时可以用 jweixin 直接回跳小程序） */
export function isInMiniappWebview() {
	if (typeof window === 'undefined') return false
	return window.__wxjs_environment === 'miniprogram'
}

/** 动态加载微信 JS-SDK（web-view 内回跳小程序必须依赖它提供的 wx.miniProgram） */
function loadJweixin() {
	return new Promise((resolve, reject) => {
		if (typeof window === 'undefined' || typeof document === 'undefined') {
			reject(new Error('当前环境不支持'))
			return
		}
		if (window.wx && window.wx.miniProgram) {
			resolve(window.wx)
			return
		}
		const done = () => {
			if (window.wx && window.wx.miniProgram) resolve(window.wx)
			else reject(new Error('微信JS-SDK加载失败'))
		}
		const exist = document.getElementById('jweixin-sdk')
		if (exist) {
			exist.addEventListener('load', done)
			exist.addEventListener('error', () => reject(new Error('微信JS-SDK加载失败')))
			return
		}
		const script = document.createElement('script')
		script.id = 'jweixin-sdk'
		script.src = 'https://res.wx.qq.com/open/js/jweixin-1.6.0.js'
		script.onload = done
		script.onerror = () => reject(new Error('微信JS-SDK加载失败'))
		document.head.appendChild(script)
	})
}

/**
 * 在小程序的 web-view 内回跳到小程序页面（带票据，回跳后自动是登录态）。
 * @param {string} page 小程序页面路径，可带前导斜杠，如 /pages/index/index
 * @param {string} code 票据，空则只做页面跳转不转登录态
 */
export function navigateBackToMiniapp(page, code) {
	const base = '/' + String(page || 'pages/index/index').replace(/^\//, '')
	const url = code ? appendQuery(base, 'sso_code=' + encodeURIComponent(code)) : base
	return loadJweixin().then((wx) => {
		if (!wx || !wx.miniProgram || typeof wx.miniProgram.navigateTo !== 'function') {
			throw new Error('当前环境不支持返回小程序')
		}
		wx.miniProgram.navigateTo({ url })
		return true
	})
}

/**
 * 生成带登录票据的小程序码图片（data:image/png;base64,...）。
 * 用于微信浏览器等「网页无法主动唤起小程序」的场景，让用户长按/扫码进入。
 * @param {object} options { page, app }
 * @returns {Promise<string>} base64 图片，失败抛错
 */
export function requestMiniappCodeImg(options = {}) {
	const role = getLoginRole()
	if (!role) return Promise.reject(new Error('登录态已失效，请重新登录后再试'))
	const url = role === 'admin' ? '/admin/user/miniappCode' : '/wxapp/miniappCode'
	const page = String(options.page || 'pages/index/index').replace(/^\//, '')
	return postQuiet(url, {
		app: options.app || 'student',
		page,
		from: 'h5'
	}).then((data) => {
		const img = (data && data.img) || ''
		if (!img) throw new Error('生成小程序码失败，请稍后重试')
		return img
	})
}

/**
 * H5 侧「打开学员小程序」统一入口：
 *  - 在学员小程序的 web-view 内：jweixin 直接回跳并带上票据（无感）
 *  - 在微信浏览器 / 外部浏览器：网页不能唤起小程序，返回带票据的小程序码给页面展示
 * @param {object} options { page, app }
 * @returns {Promise<{type:'navigated'|'code', img?:string}>}
 */
export async function openStudentMiniAppFromH5(options = {}) {
	const page = options.page || 'pages/index/index'
	// 取票失败（未登录 / 接口异常）不阻断跳转，目标端按未登录自己走登录流程
	let code = ''
	try {
		code = await createSsoTicket('h5')
	} catch (e) {
		console.warn('[sso] 取票失败，降级为不带登录态的跳转', (e && e.message) || e)
	}
	if (isInMiniappWebview()) {
		await navigateBackToMiniapp(page, code)
		return { type: 'navigated' }
	}
	const img = await requestMiniappCodeImg({ page, app: options.app })
	return { type: 'code', img }
}

/** 给 URL 追加 query（已带 ? 则用 & 连接） */
function appendQuery(url, query) {
	if (!query) return url
	return url + (url.indexOf('?') > -1 ? '&' : '?') + query
}

export default {
	createSsoTicket,
	applySsoLogin,
	consumeH5SsoCode,
	readH5SsoCode,
	cleanSsoCodeFromUrl,
	isInMiniappWebview,
	navigateBackToMiniapp,
	requestMiniappCodeImg,
	openStudentMiniAppFromH5
}