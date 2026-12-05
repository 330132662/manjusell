/**
 * 全局字体缩放 mixin
 * - 5 档：1.0 (标准) / 1.15 (大) / 1.3 (较大) / 1.5 (大) / 1.75 (超大)
 * - 持久化到 uni storage，key: gfFontScale
 * - 所有页面自动获得 fontScale 数据 + scaleRpx(base) 辅助方法
 */

const STORAGE_KEY = 'gfFontScale'
const LEVELS = [
	{ label: '标准', scale: 1.0 },
	{ label: '大', scale: 1.15 },
	{ label: '较大', scale: 1.3 },
	{ label: '大', scale: 1.5 },
	{ label: '超大', scale: 1.75 }
]

function loadScale() {
	try {
		const v = uni.getStorageSync(STORAGE_KEY)
		const n = Number(v)
		if (n >= 1 && n <= 2) return n
	} catch (e) {}
	return 1.0
}

function saveScale(n) {
	try {
		uni.setStorageSync(STORAGE_KEY, n)
	} catch (e) {}
}

const fontScaleMixin = {
	data() {
		return {
			fontScale: loadScale()
		}
	},
	methods: {
		/**
		 * 把基准 rpx 值按当前档位缩放，返回 "xxrpx" 字符串
		 * 用法：:style="{ fontSize: scaleRpx(27) }"
		 */
		scaleRpx(base) {
			const v = Math.round(base * this.fontScale)
			return v + 'rpx'
		},
		/**
		 * 返回缩放后的 rpx 数值（不带单位，用于需要自己拼单位的场景）
		 */
		scaleRpxNum(base) {
			return Math.round(base * this.fontScale)
		},
		/** 5 档配置（供设置弹窗使用） */
		fontScaleLevels() {
			return LEVELS.slice()
		},
		/** 设置档位（0–4） */
		setFontScaleLevel(idx) {
			if (idx < 0 || idx >= LEVELS.length) return
			const s = LEVELS[idx].scale
			this.fontScale = s
			saveScale(s)
		},
		/** 直接设置数值档位 */
		setFontScale(scale) {
			this.fontScale = Number(scale) || 1
			saveScale(this.fontScale)
		},
		/** 当前档位索引 */
		fontScaleLevelIndex() {
			for (let i = 0; i < LEVELS.length; i++) {
				if (LEVELS[i].scale === this.fontScale) return i
			}
			return 0
		},
		/** 当前档位标签 */
		fontScaleLevelLabel() {
			const i = this.fontScaleLevelIndex()
			return LEVELS[i].label
		}
	}
}

fontScaleMixin.LEVELS = LEVELS

export default fontScaleMixin
