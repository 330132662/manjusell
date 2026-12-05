<template>
	<view class="a11y" :class="'a11y-lv' + Math.max(1, Math.min(5, effectiveLevel || a11yLevel || 1))">
		<slot />
	</view>
</template>

<script>
/**
 * page-shell —— 页面根容器统一组件
 *
 * 作用：
 *  1. 给所有页面挂上 .a11y + .a11y-lvN 类，继承 a11y.scss 定义的 CSS 变量
 *  2. 使用 effectiveLevel = a11yLevel + sysFontBoost（系统字体跟随），上限 5
 *  3. a11yLevel / effectiveLevel / sysFontBoost 均来自全局 mixin（store/a11y.js）
 *
 * 用法：
 *  <page-shell>
 *    <view class="page gf-page" :style="capsuleSafeStyle"> ... </view>
 *  </page-shell>
 */
export default {
	name: 'PageShell'
}
</script>

<style lang="scss">
/* page-shell 自身无业务样式，只负责挂载 .a11y + .a11y-lvN 类 */
</style>
