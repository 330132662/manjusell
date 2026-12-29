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

					<!-- 登录态互通：已登录的 H5 可以把登录态带回学员小程序（无需二次登录） -->
					<view class="sso-card">
						<view class="sso-card-t">学员中心小程序</view>
						<view class="sso-card-d">小程序内 web-view 直接返回小程序；微信浏览器内展示小程序码，扫码进入后仍是登录态。</view>
						<view class="sso-btn" @click="openStudentMiniApp">
							<text>{{ opening ? '处理中…' : '打开学员小程序' }}</text>
						</view>
					</view>

				</view>
			</scroll-view>

			<!-- 小程序码弹层：网页无法唤起小程序时让用户扫码 -->
			<view v-if="codeVisible" class="sso-mask" @click="closeCode">
				<view class="sso-dialog" @click.stop>
					<text class="sso-dialog-t">微信扫码进入学员小程序</text>
					<image v-if="codeImg" class="sso-code" :src="codeImg" mode="widthFix" />
					<text class="sso-dialog-d">二维码 60 秒内有效，过期请重新点击「打开学员小程序」。</text>
					<view class="sso-btn" @click="closeCode">
						<text>知道了</text>
					</view>
				</view>
			</view>
		</view>
	</page-shell>
</template>

<script>
	import { goBack as navGoBack } from '@/utils/nav'
	import { STUDENT_MINI_APP_PATH } from '@/utils/config'
	import { openStudentMiniAppFromH5 } from '@/utils/sso'

	export default {
		data() {
			return {
				// 小程序码弹层：仅在微信浏览器等无法唤起小程序的环境下使用
				codeVisible: false,
				codeImg: '',
				opening: false,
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
			/** 打开学员小程序：web-view 内直接回跳（带票据），否则展示带票据的小程序码 */
			async openStudentMiniApp() {
				if (this.opening) return
				this.opening = true
				uni.showLoading({ title: '正在准备' })
				try {
					const res = await openStudentMiniAppFromH5({
						page: STUDENT_MINI_APP_PATH || 'pages/index/index'
					})
					uni.hideLoading()
					if (res && res.type === 'code' && res.img) {
						this.codeImg = res.img
						this.codeVisible = true
					}
				} catch (e) {
					uni.hideLoading()
					uni.showToast({
						title: (e && e.message) || '打开小程序失败，请稍后重试',
						icon: 'none'
					})
				} finally {
					this.opening = false
				}
			},
			closeCode() {
				// 票据 60 秒失效，关闭时一并清掉图片，避免展示过期码
				this.codeVisible = false
				this.codeImg = ''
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

	/* 登录态互通卡片 */
	.sso-card {
		display: flex;
		flex-direction: column;
		padding: 28rpx 24rpx;
		background: #fff;
		border: 1rpx solid rgba(0, 0, 0, 0.06);
		border-radius: 16rpx;
	}

	.sso-card-t {
		font-size: 30rpx;
		font-weight: 600;
		color: #2f2a26;
	}

	.sso-card-d {
		margin-top: 10rpx;
		font-size: 24rpx;
		line-height: 1.7;
		color: #9b8574;
	}

	.sso-btn {
		align-self: flex-start;
		margin-top: 20rpx;
		padding: 14rpx 32rpx;
		font-size: 26rpx;
		color: #fff;
		background: #b23a2e;
		border-radius: 999rpx;
	}

	/* 小程序码弹层 */
	.sso-mask {
		position: fixed;
		top: 0;
		right: 0;
		bottom: 0;
		left: 0;
		z-index: 99;
		display: flex;
		align-items: center;
		justify-content: center;
		background: rgba(0, 0, 0, 0.55);
	}

	.sso-dialog {
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 560rpx;
		padding: 32rpx 28rpx;
		background: #fff;
		border-radius: 20rpx;
	}

	.sso-dialog-t {
		font-size: 30rpx;
		font-weight: 600;
		color: #2f2a26;
	}

	.sso-code {
		width: 360rpx;
		height: 360rpx;
		margin: 20rpx 0;
	}

	.sso-dialog-d {
		font-size: 23rpx;
		line-height: 1.7;
		color: #9b8574;
		text-align: center;
	}
</style>
