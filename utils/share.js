/**
 * 全局分享工具（uni-app x 蒸汽模式）
 * 老版通过 Vue.mixin 注入 onShareAppMessage/onShareTimeline/copyCurrentPageUrl；
 * 蒸汽模式不支持 mixin，改由 composables/useShare.js 在每个页面 setup 中调用。
 * 本文件仅保留与框架无关的路径与文案工具函数。
 */

const DEFAULT_TITLE = '鼎耀工作台'

/** 当前页面路径：小程序取路由，H5 取当前 URL（均不含敏感 query） */
export function currentSharePath() {
	// #ifdef MP-WEIXIN
	try {
		const pages = getCurrentPages()
		const cur = pages[pages.length - 1]
		if (cur && cur.route) return '/' + cur.route
	} catch (e) {}
	// #endif
	// #ifdef H5
	if (typeof window !== 'undefined' && window.location) {
		return window.location.href.split('#')[0]
	}
	// #endif
	return ''
}

export function buildShareAppMessage(config = {}) {
	if (config.disabled) return null
	return {
		title: config.title || DEFAULT_TITLE,
		path: config.path || currentSharePath(),
		...(config.imageUrl ? { imageUrl: config.imageUrl } : {})
	}
}

export function buildShareTimeline(config = {}) {
	if (config.disabled) return null
	return {
		title: config.title || DEFAULT_TITLE,
		query: config.query || '',
		...(config.imageUrl ? { imageUrl: config.imageUrl } : {})
	}
}

export function hideShareMenuIfDisabled(disabled) {
	if (!disabled) return
	// #ifdef MP-WEIXIN
	try {
		if (typeof wx !== 'undefined' && typeof wx.hideShareMenu === 'function') {
			wx.hideShareMenu()
		}
	} catch (e) {}
	// #endif
}

export function copyCurrentPageUrl(config = {}) {
	const url = config.path || currentSharePath()
	if (!url) {
		uni.showToast({ title: '当前页面暂无可复制链接', icon: 'none' })
		return
	}
	uni.setClipboardData({
		data: url,
		success: () => uni.showToast({ title: '链接已复制', icon: 'none' }),
		fail: (err) => {
			uni.showToast({ title: '' + err.errMsg, icon: 'none' })
		}
	})
}
