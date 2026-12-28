<!--
  个人中心（H5）
  - 入口：page-shell 里的全局浮窗「个人中心」
  - 能力：展示当前登录身份 / 账号 ID，支持退出登录
  - 该页在 AUTH_FREE_PAGES 白名单内，未登录时展示"去登录"而不是被守卫弹走
-->
<template>
	<page-shell>
		<view class="page gf-page" :style="capsuleSafeStyle">
			<watermark-overlay />
			<view class="gf-topbar">
				<view class="gf-back" @click="goBack">‹</view>
				<view class="gf-topbar-mid">
					<text class="gf-title">个人中心</text>
					<text class="gf-subtitle">账号与登录状态</text>
				</view>
				<view class="topbar-holder"></view>
			</view>

			<scroll-view scroll-y class="gf-scroll">
				<view class="gf-pad">
					<view class="gf-card">
						<view class="profile-row">
							<view class="profile-avatar">
								<text class="profile-avatar-text">{{ avatarChar }}</text>
							</view>
							<view class="profile-main">
								<text class="profile-name">{{ displayName }}</text>
								<text class="profile-role">{{ roleText }}</text>
							</view>
						</view>
					</view>

					<view class="gf-card">
						<view class="gf-card-title"><text>账号信息</text></view>
						<view class="kv-row">
							<text class="kv-k">登录状态</text>
							<text class="kv-v">{{ logged ? '已登录' : '未登录' }}</text>
						</view>
						<view class="kv-row">
							<text class="kv-k">账号 ID</text>
							<text class="kv-v">{{ uid || '—' }}</text>
						</view>
						<view class="kv-row">
							<text class="kv-k">当前环境</text>
							<text class="kv-v">H5</text>
						</view>
					</view>

					<view v-if="logged" class="danger-btn" @click="logout">
						<text class="danger-btn-text">退出登录</text>
					</view>
					<view v-else class="primary-btn" @click="goLogin">
						<text class="primary-btn-text">去登录</text>
					</view>

					<text class="gf-hint gf-hint-c">鼎耀工作台 · 个人中心</text>
				</view>
			</scroll-view>
		</view>
	</page-shell>
</template>

<script>
	import { getValidSession, clearLoginSession, LOGIN_GATE_PAGE } from '@/utils/auth'
	import { goBack as navGoBack } from '@/utils/nav'

	export default {
		data() {
			return {
				logged: false,
				role: '',
				uid: '',
				nickname: ''
			}
		},
		computed: {
			roleText() {
				if (!this.logged) return '未登录'
				return this.role === 'admin' ? '员工 · 管理员账号' : '学员账号'
			},
			displayName() {
				if (this.nickname) return this.nickname
				if (!this.logged) return '未登录用户'
				return this.role === 'admin' ? '员工账号' : '学员账号'
			},
			avatarChar() {
				const n = this.nickname || (this.logged ? '我' : '客')
				return n.charAt(0)
			}
		},
		onShow() {
			// 登录态可能在本页之外变化（授权回跳 / 401 熔断），每次显示都重新读
			this.refresh()
		},
		methods: {
			refresh() {
				const s = getValidSession()
				this.logged = !!s
				this.role = s ? s.role : ''
				this.uid = s && s.uid ? String(s.uid) : ''
				let profile = null
				try {
					profile = uni.getStorageSync('student_profile')
				} catch (e) {}
				this.nickname = profile && profile.nickname ? profile.nickname : ''
			},
			goBack() {
				navGoBack(LOGIN_GATE_PAGE)
			},
			goLogin() {
				uni.reLaunch({ url: LOGIN_GATE_PAGE })
			},
			logout() {
				uni.showModal({
					title: '退出登录',
					content: '退出后需重新授权登录',
					success: (r) => {
						if (!r.confirm) return
						clearLoginSession()
						try {
							uni.removeStorageSync('uid')
							uni.removeStorageSync('openid')
							uni.removeStorageSync('union_id')
						} catch (e) {}
						this.refresh()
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

	.profile-row {
		display: flex;
		flex-direction: row;
		align-items: center;
		padding: 8rpx 0;
	}

	.profile-avatar {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 96rpx;
		height: 96rpx;
		border-radius: 50%;
		background: linear-gradient(135deg, #f3a258 0%, #e96a5b 100%);
	}

	.profile-avatar-text {
		color: #ffffff;
		font-size: 36rpx;
		font-weight: 700;
	}

	.profile-main {
		display: flex;
		flex-direction: column;
		margin-left: 20rpx;
	}

	.profile-name {
		color: #4a2e28;
		font-size: 32rpx;
		font-weight: 700;
	}

	.profile-role {
		margin-top: 6rpx;
		color: #8d6a62;
		font-size: 24rpx;
	}

	.kv-row {
		display: flex;
		flex-direction: row;
		align-items: center;
		justify-content: space-between;
		padding: 20rpx 0;
		border-bottom: 1rpx solid #f7e9de;
	}

	.kv-k {
		color: #8d6a62;
		font-size: 26rpx;
	}

	.kv-v {
		color: #4a2e28;
		font-size: 26rpx;
	}

	.danger-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		margin-top: 32rpx;
		padding: 24rpx 0;
		border-radius: 44rpx;
		background: rgba(178, 58, 46, 0.08);
		border: 1rpx solid rgba(178, 58, 46, 0.35);
	}

	.danger-btn-text {
		color: #b23a2e;
		font-size: 28rpx;
		font-weight: 700;
	}

	.primary-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		margin-top: 32rpx;
		padding: 24rpx 0;
		border-radius: 44rpx;
		background: linear-gradient(90deg, #f3a258 0%, #e96a5b 100%);
	}

	.primary-btn-text {
		color: #ffffff;
		font-size: 28rpx;
		font-weight: 700;
	}
</style>