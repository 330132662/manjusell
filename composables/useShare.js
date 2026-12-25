/**
 * 全局分享（uni-app x 蒸汽模式组合式）
 *
 * 微信小程序规则：页面声明 onShareAppMessage 后胶囊「转发给好友 / 复制链接」才可用。
 * 蒸汽模式不再支持全局 mixin，故由每个页面的 <script setup> 调用：
 *   const { copyCurrentPageUrl } = useShare({ disabled: false, title: '...' })
 * 页面自身已定义 onShareAppMessage / onShareTimeline 时传 registerHooks: false，避免重复注册。
 */
import { onMounted } from 'vue'
import {
	buildShareAppMessage, buildShareTimeline, hideShareMenuIfDisabled, copyCurrentPageUrl
} from '@/utils/share'

export function useShare(options = {}) {
	const config = {
		disabled: !!options.disabled,
		title: options.title || '',
		path: options.path || '',
		query: options.query || '',
		imageUrl: options.imageUrl || ''
	}

	onMounted(() => hideShareMenuIfDisabled(config.disabled))

	if (options.registerHooks !== false) {
		onShareAppMessage(() => buildShareAppMessage(config))
		onShareTimeline(() => buildShareTimeline(config))
	}

	return {
		copyCurrentPageUrl: () => copyCurrentPageUrl(config)
	}
}

export default useShare
