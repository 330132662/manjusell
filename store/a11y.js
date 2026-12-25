/**
 * 适老化全局状态 — 单例 store
 *
 * 架构：模块级变量（跨组件共享） + 订阅/发布
 *  所有组件（page-shell / 设置页 / 页面）都从同一个 store 读状态
 *  设置页调 setLevel() → 写入 storage + 通知所有订阅者 → 全局响应
 *
 * 持久化 key: gfFontScale（整数 1~5，旧方案 float 等比已兼容迁移）
 * 系统字体 key: gfSysFontBoost（整数 0~3）
 */

// ================= 模块级单例状态 =================
const STORAGE_KEY = 'gfFontScale'
const SYS_FONT_KEY = 'gfSysFontBoost'
const LEVEL_MIN = 1
const LEVEL_MAX = 5
const LEVEL_DEFAULT = 1

const LEVELS = [
	{ level: 1, label: '标准' },
	{ level: 2, label: '稍大' },
	{ level: 3, label: '大' },
	{ level: 4, label: '特大' },
	{ level: 5, label: '超大' }
]

const LEVEL_VARS = {
	1: { fsBody: '13.5px', fsSubtitle: '12px', fsCaption: '10px', fsTitle: '20px', hitMin: '44px' },
	2: { fsBody: '15px', fsSubtitle: '13px', fsCaption: '12px', fsTitle: '22px', hitMin: '46px' },
	3: { fsBody: '17px', fsSubtitle: '15px', fsCaption: '13.5px', fsTitle: '24px', hitMin: '50px' },
	4: { fsBody: '19px', fsSubtitle: '17px', fsCaption: '15px', fsTitle: '28px', hitMin: '54px' },
	5: { fsBody: '22px', fsSubtitle: '20px', fsCaption: '17px', fsTitle: '32px', hitMin: '60px' }
}

// ============ 单例状态（模块级，所有组件共享同一份） ============
let _level = LEVEL_DEFAULT
let _sysBoost = 0
const _listeners = []

// ============ 内部工具 ============
function readRaw() {
	try { return uni.getStorageSync(STORAGE_KEY) } catch (e) { return null }
}
function writeLevel(n) {
	try { uni.setStorageSync(STORAGE_KEY, n) } catch (e) {}
}
function readSysBoost() {
	try {
		const v = Number(uni.getStorageSync(SYS_FONT_KEY))
		if (!isNaN(v) && v >= 0 && v <= 3) return v
	} catch (e) {}
	return 0
}
function writeSysBoost(n) {
	try { uni.setStorageSync(SYS_FONT_KEY, n) } catch (e) {}
}

function detectSysBoost() {
	try {
		const info = uni.getAppBaseInfo ? uni.getAppBaseInfo() : null
		const v = info && info.fontSizeSetting ? Number(info.fontSizeSetting) : 16
		let boost = 0
		if (v >= 28) boost = 3
		else if (v >= 24) boost = 2
		else if (v >= 20) boost = 1
		writeSysBoost(boost)
		return boost
	} catch (e) {
		return readSysBoost()
	}
}

/** 兼容旧版 float 等比方案迁移 */
function migrateOldFloat(raw) {
	if (typeof raw !== 'number' && typeof raw !== 'string') return LEVEL_DEFAULT
	const f = Number(raw)
	if (isNaN(f)) return LEVEL_DEFAULT
	if (f === Math.floor(f) && f >= LEVEL_MIN && f <= LEVEL_MAX) return f
	if (f >= 1 && f <= 2) {
		const idx = Math.round((f - 1) / 0.1875) + 1
		const lv = Math.max(LEVEL_MIN, Math.min(LEVEL_MAX, idx))
		writeLevel(lv)
		return lv
	}
	return LEVEL_DEFAULT
}

function readLevel() {
	const raw = readRaw()
	if (raw === '' || raw === null || raw === undefined) return LEVEL_DEFAULT
	return migrateOldFloat(raw)
}

function emit() {
	_listeners.forEach((fn) => {
		try { fn(_getState()) } catch (e) {}
	})
}

function _getState() {
	return {
		a11yLevel: _level,
		sysFontBoost: _sysBoost,
		effectiveLevel: Math.min(LEVEL_MAX, _level + _sysBoost)
	}
}

// ================= 公开 API =================

/** 初始化（App.vue onLaunch 调一次即可） */
function initA11y() {
	_level = readLevel()
	_sysBoost = detectSysBoost()
	emit()
}

/** 设置档位 + 持久化 + 通知所有订阅者 */
function setLevel(n) {
	const lv = Math.max(LEVEL_MIN, Math.min(LEVEL_MAX, Math.floor(Number(n) || LEVEL_DEFAULT)))
	_level = lv
	writeLevel(lv)
	emit()
}

/** 当前手动档位 */
function getLevel() { return _level }
/** 系统字体 boost */
function getSysBoost() { return _sysBoost }
/** 最终渲染档位 = min(5, level + boost) */
function getEffectiveLevel() { return Math.min(LEVEL_MAX, _level + _sysBoost) }
/** 标签 */
function getLabel() {
	const lv = getEffectiveLevel()
	return (LEVELS.find((x) => x.level === lv) || LEVELS[0]).label
}
/** 5 档位列表 */
function getLevels() { return LEVELS.slice() }
/** 参数表（供设置页预览） */
function getLevelVars(level) {
	const lv = Math.max(LEVEL_MIN, Math.min(LEVEL_MAX, Number(level) || LEVEL_DEFAULT))
	return LEVEL_VARS[lv] || LEVEL_VARS[1]
}

/** 订阅状态变化，返回取消函数 */
function subscribe(fn) {
	_listeners.push(fn)
	return () => {
		const i = _listeners.indexOf(fn)
		if (i >= 0) _listeners.splice(i, 1)
	}
}

// ============ 流程放宽方法（供业务调用） ============
function relaxCountdown(original) {
	if (!original) return original
	const e = getEffectiveLevel()
	if (e >= 4) return Math.round(original * 2)
	if (e >= 3) return Math.round(original * 1.5)
	return original
}
function longPressDelay(original = 500) {
	const e = getEffectiveLevel()
	if (e >= 4) return original + 300
	if (e >= 3) return original + 150
	return original
}
function swipeThreshold(original = 50) {
	const e = getEffectiveLevel()
	if (e >= 4) return original + 30
	if (e >= 3) return original + 150
	return original
}

// ============ 旧方案兼容 ============
const OLD_SCALE_MAP = { 1: 1.0, 2: 1.15, 3: 1.3, 4: 1.5, 5: 1.75 }
function getFontScale() { return OLD_SCALE_MAP[getEffectiveLevel()] || 1.0 }
// uni-app x 不再使用 mixin；组合式入口见 composables/useA11y.js
// 单位统一为 px（x 不支持 rpx），保留 scaleRpx 名称仅作旧调用兼容
function scalePx(base) { return Math.round(base * getFontScale()) + 'px' }
function scaleRpx(base) { return scalePx(base) }

export {
	initA11y, setLevel, getLevel, getSysBoost, getEffectiveLevel, getLabel, getLevels, getLevelVars, subscribe,
	relaxCountdown, longPressDelay, swipeThreshold,
	getFontScale, scalePx, scaleRpx,
	LEVELS, LEVEL_MIN, LEVEL_MAX, LEVEL_DEFAULT, STORAGE_KEY
}

// ========= 模块加载时立即初始化一次 =========
// 确保任何组件（包括 page-shell 子组件）创建时，模块级单例已经持有正确的 storage 值
try {
	_level = readLevel()
	_sysBoost = readSysBoost()
} catch (e) {}
