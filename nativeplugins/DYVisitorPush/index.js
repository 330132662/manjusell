/**
 * 访客消息推送原生插件 JS 封装层
 *
 * 仅 App 端可用；H5 / 小程序等平台会自动降级为 no-op，避免编译或运行报错。
 * 原生插件未打入当前基座时（例如使用标准基座），所有方法返回
 * { success: false, error: 'native_plugin_unavailable' }，不会抛出异常。
 */

const PLUGIN_NAME = 'DYVisitorPush'

const DEFAULT_OPTIONS = {
	roleField: 'senderRole',
	visitorValue: 'visitor',
	showInForeground: false
}

let nativePlugin = null
try {
	if (typeof uni !== 'undefined' && typeof uni.requireNativePlugin === 'function') {
		nativePlugin = uni.requireNativePlugin(PLUGIN_NAME)
	}
} catch (e) {
	console.warn('[DYVisitorPush] 原生插件加载失败，请确认使用包含该插件的自定义调试基座', e)
}

function callNative(method, ...args) {
	if (!nativePlugin || typeof nativePlugin[method] !== 'function') {
		return Promise.resolve({ success: false, error: 'native_plugin_unavailable' })
	}
	return new Promise((resolve, reject) => {
		try {
			nativePlugin[method](...args, (result) => {
				if (result && result.success === false) {
					reject(new Error(result.error || 'native_plugin_error'))
				} else {
					resolve(result || {})
				}
			})
		} catch (e) {
			reject(e)
		}
	})
}

let clickHandler = null

/**
 * 初始化插件。
 * @param {Object} options
 * @param {String} options.roleField        payload 中表示发送者角色的字段名，默认 senderRole
 * @param {String} options.visitorValue     表示「访客」的值，支持逗号分隔多个值，默认 visitor
 * @param {Boolean} options.showInForeground 前台是否也弹通知，默认 false
 * @param {Boolean} options.enabled         通知开关初始值，默认 true
 * @param {Object} options.firebase         手动初始化 Firebase 所需参数
 *        { applicationId, apiKey, projectId, senderId }
 * @returns {Promise<Object>}
 */
function init(options = {}) {
	return callNative('init', Object.assign({}, DEFAULT_OPTIONS, options))
}

/** 动态开启 / 关闭通知（关闭时会清理本插件渠道已展示的通知） */
function setEnabled(enable) {
	return callNative('setEnabled', !!enable)
}

/** Android 13+ 运行时申请通知权限；低版本直接返回 granted=true */
function requestNotificationPermission() {
	return callNative('requestNotificationPermission')
}

/** 查询通知权限与通知开关状态 */
function isNotificationEnabled() {
	return callNative('isNotificationEnabled')
}

/** 获取当前设备 FCM token（用于业务后端登记推送目标） */
function getToken() {
	return callNative('getToken')
}

/**
 * 注册通知点击回调（常驻）。
 * 应用冷启动场景下点击事件会由原生层暂存，注册后自动补发。
 * @param {(payload: Object) => void} handler
 */
function onNotificationClick(handler) {
	clickHandler = typeof handler === 'function' ? handler : null
	if (!nativePlugin || typeof nativePlugin.onNotificationClick !== 'function') return
	nativePlugin.onNotificationClick((payload) => {
		if (typeof clickHandler === 'function') clickHandler(payload)
	})
}

export default {
	init,
	setEnabled,
	requestNotificationPermission,
	isNotificationEnabled,
	getToken,
	onNotificationClick,
	get isSupported() {
		return !!nativePlugin
	}
}
