/**
 * 适老化组合式状态（uni-app x 蒸汽模式）
 * 取代老 main.js 的 a11yMixin：单例状态仍在 store/a11y.js，
 * 这里把订阅结果映射为响应式 ref，供 <script setup> 页面/组件直接使用。
 */
import { ref, computed, onUnmounted } from 'vue'
import {
	getLevel, getSysBoost, getEffectiveLevel, getLabel, getLevels, getLevelVars,
	getFontScale, scaleRpx, subscribe, initA11y, setLevel,
	relaxCountdown, longPressDelay, swipeThreshold
} from '@/store/a11y'

export function useA11y() {
	const a11yLevel = ref(getLevel())
	const sysFontBoost = ref(getSysBoost())
	const effectiveLevel = ref(getEffectiveLevel())
	const fontScale = computed(() => getFontScale())

	const unsubscribe = subscribe((s) => {
		a11yLevel.value = s.a11yLevel
		sysFontBoost.value = s.sysFontBoost
		effectiveLevel.value = s.effectiveLevel
	})
	onUnmounted(() => unsubscribe())

	initA11y()

	return {
		a11yLevel,
		sysFontBoost,
		effectiveLevel,
		fontScale,
		isA11yBig: computed(() => effectiveLevel.value >= 3),
		isA11yHuge: computed(() => effectiveLevel.value >= 4),
		a11yInit: initA11y,
		a11ySetLevel: setLevel,
		a11yLabel: getLabel,
		a11yLevels: getLevels,
		getLevelVars,
		relaxCountdown,
		longPressDelay,
		swipeThreshold,
		fontScaleLevels: getLevels,
		fontScaleLevelLabel: getLabel,
		fontScaleLevelIndex: () => getEffectiveLevel() - 1,
		setFontScaleLevel: (idx) => setLevel(Number(idx) + 1),
		scaleRpx,
		scaleRpxNum: (base) => Math.round(base * getFontScale())
	}
}

export default useA11y
