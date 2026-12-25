/**
 * 胶囊安全区（uni-app x 蒸汽模式组合式）
 * 取代老 main.js 的 capsuleMixin：页面 setup 中调用 const { capsuleSafeStyle } = useCapsuleSafe()
 * 根节点绑定 :style="capsuleSafeStyle" 即可让顶部交互区下移到微信胶囊下方。
 */
import { getCapsuleSafeStyle } from '@/utils/mp-capsule'

export function useCapsuleSafe() {
	return {
		capsuleSafeStyle: getCapsuleSafeStyle()
	}
}

export default useCapsuleSafe
