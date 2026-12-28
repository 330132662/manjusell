<template>
	<page-shell>
		<view class="page gf-page" :style="capsuleSafeStyle">
			<watermark-overlay />
			<view class="gf-topbar">
				<view class="gf-back" @click="goBack">‹</view>
				<view class="gf-topbar-mid">
					<text class="gf-title">鼎耀AI教育公众站点</text>
					<!-- <text class="gf-subtitle">混编页面入口 · 仅 H5 端打包</text> -->
				</view>
				<view class="topbar-holder"></view>
			</view>

			<scroll-view scroll-y class="gf-scroll">
				<view class="gf-pad">

				</view>
			</scroll-view>
		</view>
	</page-shell>
</template>

<script>
	import { goBack as navGoBack } from '@/utils/nav'

	export default {
		data() {
			return {
				entries: [
					{ key: 'staff', seal: '员', tone: 'ink', title: '员工端入口', desc: '考勤 / 排班 / 业绩（待接入）' },
					{ key: 'client', seal: '客', tone: 'red', title: '客户端入口', desc: '课程 / 订单 / 服务（待接入）' },
					{ key: 'content', seal: '文', tone: 'ink', title: '内容页入口', desc: '公告 / 文章 / 常见问题（待接入）' },
					{ key: 'yearend', seal: '年', tone: 'red', title: '年度趣味总结', desc: '客服年度回顾 · 生成海报分享', url: '/pagesWeb/year-end/index' }
				]
			}
		},
		methods: {
			goBack() {
				navGoBack('/pages/entry/index')
			},
			onTap(item) {
				if (item.url) {
					uni.navigateTo({ url: item.url })
					return
				}
				uni.showToast({
					title: item.title + ' 待接入',
					icon: 'none'
				})
			}
		}
	}
</script>

<style lang="scss" scoped>
	@import '../../styles/guofeng-vars.scss';

	.page {
		height: 100vh;
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}

	.topbar-holder {
		width: 64rpx;
	}

	.web-note {
		display: flex;
		flex-direction: column;
		padding: 20rpx 24rpx 24rpx;
	}

	.web-note-t {
		font-size: 26rpx;
		color: #7a5b46;
		margin-bottom: 10rpx;
	}

	.web-note-d {
		font-size: 24rpx;
		line-height: 1.7;
		color: #9b8574;
	}
</style>
