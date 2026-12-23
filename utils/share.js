/**
 * 全局分享配置（uni 端）
 *
 * 微信小程序的规则：只有页面声明了 onShareAppMessage，胶囊「… → 转发给好友 / 复制链接」才可用；
 * uni-app 不会自动注入。本项目用全局 mixin 统一声明，默认所有页面都支持：
 *   - 转发给好友（onShareAppMessage）
 *   - 复制当前页面链接（胶囊菜单里的「复制链接」，依赖 onShareAppMessage）
 *   - 分享到朋友圈（onShareTimeline，需在小程序后台开启该能力）
 *
 * 页面级配置（写在页面 export default 的顶层 options 里）：
 *   shareDisabled: true                              禁止分享（隐藏胶囊转发/复制链接入口）
 *   shareConfig: { title, path, query, imageUrl }    自定义分享文案 / 路径 / 封面
 *   页面自己写 onShareAppMessage / onShareTimeline    优先级最高，完全覆盖全局默认
 *
 * 另提供 methods.copyCurrentPageUrl()，可绑到页面按钮主动复制当前页面链接。
 */

const DEFAULT_TITLE = '鼎耀工作台'

/** 当前页面路径：小程序取路由，H5 取当前 URL（均不含敏感 query） */
function currentPath() {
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

function pageShareConfig(vm) {
	return ((vm && vm.$options) || {}).shareConfig || {}
}

function isShareDisabled(vm) {
	return !!((vm && vm.$options) || {}).shareDisabled
}

export const shareMixin = {
	// 用 Vue 标准钩子 mounted 而非 onLoad：onLoad 是 uni-app 自定义选项，
	// Vue 对它是「子覆盖父」，页面自己写了 onLoad 时 mixin 的就不执行；
	// mounted 属于 Vue 生命周期钩子，mixin 与页面的会合并执行，禁用配置才可靠。
	mounted() {
		if (!isShareDisabled(this)) return
		// #ifdef MP-WEIXIN
		// 隐藏胶囊「转发给好友 / 复制链接」入口；页面渲染完成后调用
		try {
			if (typeof wx !== 'undefined' && typeof wx.hideShareMenu === 'function') {
				wx.hideShareMenu()
			}
		} catch (e) {}
		// #endif
	},
	onShareAppMessage() {
		if (isShareDisabled(this)) return null
		const cfg = pageShareConfig(this)
		return {
			title: cfg.title || DEFAULT_TITLE,
			path: cfg.path || currentPath(),
			...(cfg.imageUrl ? { imageUrl: cfg.imageUrl } : {})
		}
	},
	onShareTimeline() {
		if (isShareDisabled(this)) return null
		const cfg = pageShareConfig(this)
		return {
			title: cfg.title || DEFAULT_TITLE,
			query: cfg.query || '',
			...(cfg.imageUrl ? { imageUrl: cfg.imageUrl } : {})
		}
	},
	methods: {
		/** 主动复制当前页面链接（小程序复制的是可转发的页面路径） */
		copyCurrentPageUrl() {
			const cfg = pageShareConfig(this)
			const url = cfg.path || currentPath()
			if (!url) {
				uni.showToast({ title: '当前页面暂无可复制链接', icon: 'none' })
				return
			}
			uni.setClipboardData({
				data: url,
				success: () => uni.showToast({ title: '链接已复制', icon: 'none' }),
				fail: (err) => {
					uni.showToast({
						title: "" + err.errMsg,
						icon: "none"
					})
				}
			})
		}
	}
}

export default shareMixin
