import App from './App'
import { getCapsuleSafeStyle } from './utils/mp-capsule'
import { installAuthGuard } from './utils/auth'
// 全局分享：默认所有页面支持转发/复制链接/朋友圈，个别页面用 shareDisabled 关闭
import shareMixin from './utils/share'
import a11yMixin from './store/a11y'
// 全屏: 全局注册, 各页面根节点用 <watermark-overlay /> 挂载(登录后组件内自判)
import WatermarkOverlay from './components/watermark-overlay/index.vue'
import PageShell from './components/page-shell/index.vue'

// 全局登录守卫：包装 uni 路由 API，未登录访问需登录页面时统一跳未登录页。
// 幂等，重复调用不会重复包装。
installAuthGuard()

// 全局注入胶囊安全区变量：所有页面根节点用 :style="capsuleSafeStyle" 承接
const capsuleMixin = {
	data() {
		return {
			capsuleSafeStyle: getCapsuleSafeStyle()
		}
	}
}

// #ifndef VUE3
import Vue from 'vue'
import './uni.promisify.adaptor'
Vue.config.productionTip = false
Vue.mixin(capsuleMixin)
Vue.mixin(shareMixin)
Vue.mixin(a11yMixin)
Vue.component('WatermarkOverlay', WatermarkOverlay)
Vue.component('PageShell', PageShell)
App.mpType = 'app'
const app = new Vue({
	...App
})
app.$mount()
// #endif

// #ifdef VUE3
import {
	createSSRApp
} from 'vue'
export function createApp() {
	const app = createSSRApp(App)
	app.mixin(capsuleMixin)
	app.mixin(shareMixin)
	app.mixin(a11yMixin)
	app.component('WatermarkOverlay', WatermarkOverlay)
	app.component('PageShell', PageShell)
	return {
		app
	}
}
// #endif
