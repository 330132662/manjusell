<template>
	<page-shell>
		<view class="page gf-page" :style="capsuleSafeStyle">
			<watermark-overlay />
			<view class="gf-topbar">
				<view class="gf-back" @click="goBack">‹</view>
				<view class="gf-topbar-mid">
					<text class="gf-title">通用设置</text>
					<text class="gf-subtitle">与业务类型无关的个人设置</text>
				</view>
				<view class="topbar-holder"></view>
			</view>

			<scroll-view scroll-y class="gf-scroll">
				<view class="gf-pad">
					<!-- 显示与阅读 -->
					<view class="gf-card">
						<view class="gf-card-title"><text>显示与阅读</text></view>
						<view class="gf-li" @click="go('/pages/a11y-setting/index')">
							<view class="gf-li-ico gold">字</view>
							<view class="gf-li-main">
								<text class="gf-li-t">字体大小</text>
								<text class="gf-li-d">当前档位 · {{ a11yLabel() }}，设置后全局生效</text>
							</view>
							<text class="gf-li-go">›</text>
						</view>
					</view>

					<!-- 账号与安全 -->
					<view class="gf-card">
						<view class="gf-card-title"><text>账号与登录</text></view>
						<view class="gf-li" @click="go('/pages/anchor-wx-bind/index')">
							<view class="gf-li-ico ink">微</view>
							<view class="gf-li-main">
								<text class="gf-li-t">微信绑定</text>
								<text class="gf-li-d">{{ wxBindTip }}</text>
							</view>
							<text class="gf-tag" :class="wxBound ? 'gf-tag-ink' : 'gf-tag-gray'">{{ wxBound ? '已绑定' : '未绑定' }}</text>
							<text class="gf-li-go">›</text>
						</view>
					</view>

					<view class="logout" @click="logout">退出登录</view>
					<text class="gf-hint gf-hint-c">鼎耀工作台 · 通用设置</text>
				</view>
			</scroll-view>
		</view>
	</page-shell>
</template>

<script>
	import { getWxBindStatus } from '@/api/index'
	import { clearLoginSession, LOGIN_GATE_PAGE } from '@/utils/auth'
	import { goBack as navGoBack } from '@/utils/nav'

	export default {
		data() {
			return {
				wxBound: false,
				wxBindKnown: false
			}
		},
		computed: {
			wxBindTip() {
				if (!this.wxBindKnown) return '点击绑定/解绑微信'
				return this.wxBound ? '已绑定微信，可微信一键登录' : '未绑定，点击绑定微信'
			}
		},
		onShow() {
			this.loadWxBind()
		},
		methods: {
			async loadWxBind() {
				try {
					const d = await getWxBindStatus()
					this.wxBound = !!(d && d.bound)
					this.wxBindKnown = true
				} catch (e) {
					// 静默失败：保留默认文案，不打断设置页其他内容
					this.wxBindKnown = false
				}
			},
			go(url) {
				uni.navigateTo({
					url,
					fail: () => uni.reLaunch({ url })
				})
			},
			goBack() {
				navGoBack('/pages/entry/index')
			},
			logout() {
				uni.showModal({
					title: '退出登录',
					content: '退出后需重新登录工作台',
					success: (r) => {
						if (!r.confirm) return
						try {
							clearLoginSession()
							uni.removeStorageSync('mp_session_ctx')
						} catch (e) {}
						uni.reLaunch({ url: LOGIN_GATE_PAGE })
					}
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

	.logout {
		margin-top: 28rpx;
		height: 86rpx;
		line-height: 86rpx;
		text-align: center;
		font-size: 25rpx;
		color: #8f2d24;
		background: rgba(255, 253, 247, 0.92);
		border: 1rpx solid rgba(178, 58, 46, 0.28);
		border-radius: 12rpx;
		letter-spacing: 2rpx;
	}
</style>