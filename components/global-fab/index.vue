<!--
  全局浮窗：个人中心入口
  - 由 page-shell 统一挂载，覆盖绝大多数页面
  - 不走 page-shell 的独立页面（如年度总结海报页）自行引入 <global-fab />
-->
<template>
	<view class="pc-fab" @click="goProfile">
		<text class="pc-fab-ico">我</text>
		<text class="pc-fab-txt">个人中心</text>
	</view>
</template>

<script>
const PROFILE_PAGE = '/pages/profile-center/index'

export default {
	name: 'GlobalFab',
	methods: {
		goProfile() {
			// 已在个人中心则不重复入栈
			const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : []
			const cur = pages && pages[pages.length - 1]
			if (cur && cur.route && '/' + cur.route === PROFILE_PAGE) return
			uni.navigateTo({
				url: PROFILE_PAGE,
				fail: (f) => {
					console.warn('[profile] 跳转失败', f)
				}
			})
		}
	}
}
</script>

<style lang="scss">
.pc-fab {
	position: fixed;
	right: 20rpx;
	bottom: 180rpx;
	z-index: 60;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	width: 96rpx;
	height: 96rpx;
	border-radius: 50%;
	background: rgba(178, 58, 46, 0.92);
	box-shadow: 0 8rpx 20rpx rgba(0, 0, 0, 0.18);
}

.pc-fab-ico {
	color: #ffffff;
	font-size: 28rpx;
	font-weight: 700;
	line-height: 1;
}

.pc-fab-txt {
	margin-top: 4rpx;
	color: rgba(255, 255, 255, 0.92);
	font-size: 16rpx;
	line-height: 1;
}
</style>