/**
 * 统一返回导航。
 *
 * 背景：本项目 pages.json **没有配置 tabBar**，所以 uni.switchTab 一定失败：
 *   "switchTab:fail can not switch to no-tabBar page"
 * 页面栈只有一层时（分享直达、H5 刷新、从扫码进入）navigateBack 也是空操作，
 * 这里统一收口：
 *   1) 能退栈就退栈；
 *   2) 退不了按当前页面归属自动落到对应工作台首页：
 *        - 主播业务页（anchor-*，除日报/登录外）→ 主播工作台首页
 *        - 客服业务页（wxkf-*）→ 客服工作台
 *        - 通用页（日报、消息中心、通用设置、字体设置等）→ 功能选择页
 *   3) 调用方可显式传 fallback 覆盖。
 */
export function resolveFallbackByRoute(route) {
	const r = String(route || '').split('?')[0]
	// 通用功能：不归属主播/客服模块，栈空时回功能选择页
	if (
		r.indexOf('/pages/anchor-daily-report') === 0 ||
		r.indexOf('/pages/general-settings') === 0 ||
		r.indexOf('/pages/a11y-setting') === 0 ||
		r.indexOf('/pages/message-center') === 0 ||
		r.indexOf('/pages/entry/') === 0
	) {
		return '/pages/entry/index'
	}
	if (r.indexOf('/pages/wxkf-') === 0) return '/pages/wxkf-workbench/index'
	if (r.indexOf('/pages/anchor-') === 0 && r.indexOf('/pages/anchor-login') !== 0) return '/pages/anchor-home/index'
	return '/pages/entry/index'
}

export function goBack(fallback) {
	const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : []
	const cur = pages && pages.length ? pages[pages.length - 1] : null
	const curRoute = cur && cur.route ? '/' + String(cur.route).replace(/^\//, '') : ''
	const target = fallback || resolveFallbackByRoute(curRoute)
	if (pages && pages.length > 1) {
		uni.navigateBack({
			fail: () => uni.reLaunch({ url: target })
		})
		return
	}
	uni.reLaunch({ url: target })
}

export default { goBack, resolveFallbackByRoute }