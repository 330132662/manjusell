<template>
	<page-shell>
	<view class="page gf-page" :style="capsuleSafeStyle">
		<watermark-overlay />
		<view class="gf-topbar">
			<view class="gf-back" @click="goBack">‹</view>
			<view class="gf-topbar-mid">
				<text class="gf-title">微信绑定</text>
				<text class="gf-subtitle">绑定后可用微信一键登录工作台</text>
			</view>
			<view class="topbar-holder"></view>
		</view>

		<scroll-view scroll-y class="gf-scroll">
			<view class="gf-pad">
				<view class="gf-card">
					<view class="gf-card-title">
						<text>绑定状态</text>
						<text class="gf-tag" :class="bound ? 'gf-tag-ink' : 'gf-tag-gray'">
							{{ loading ? '查询中…' : (bound ? '已绑定' : '未绑定') }}
						</text>
					</view>

					<view v-if="errorMsg" class="gf-state small">
						<text class="gf-state-text">{{ errorMsg }}</text>
						<view class="retry-btn gf-btn gf-btn-ghost gf-btn-sm" @click="load">重试</view>
					</view>

					<template v-else>
						<view class="bind-state">
							<view class="bind-ico" :class="{ on: bound }">微</view>
							<view class="bind-main">
								<text class="bind-t">{{ bound ? '当前微信已绑定账号' : '当前微信未绑定账号' }}</text>
								<text class="bind-d">
									{{ bound
										? '后续在登录页使用微信登录时，会自动识别为当前管理员账号。'
										: '绑定后可在微信登录时自动识别为当前管理员账号，无需每次输入账号密码。' }}
								</text>
							</view>
						</view>

						<!-- #ifdef MP-WEIXIN -->
						<view class="bind-actions">
							<view
								v-if="!bound"
								class="gf-btn gf-btn-primary gf-btn-block"
								:class="{ disabled: busy || loading }"
								@click="doBind"
							>
								{{ busy ? '绑定中…' : '绑定微信' }}
							</view>
							<view
								v-else
								class="gf-btn gf-btn-danger gf-btn-block"
								:class="{ disabled: busy || loading }"
								@click="doUnbind"
							>
								{{ busy ? '解绑中…' : '解绑微信' }}
							</view>
						</view>
						<!-- #endif -->
						<!-- #ifndef MP-WEIXIN -->
						<view class="platform-tip">请在微信小程序内操作绑定/解绑</view>
						<!-- #endif -->
					</template>
				</view>

				<view class="gf-card">
					<view class="gf-card-title"><text>说明</text></view>
					<view class="rule-item"><text class="rule-dot">·</text><text class="rule-text">一个微信只能绑定一个管理员账号；若提示已被其他账号绑定，请先在原账号解绑。</text></view>
					<view class="rule-item"><text class="rule-dot">·</text><text class="rule-text">已绑定时再次绑定会换绑为当前微信。</text></view>
					<view class="rule-item"><text class="rule-dot">·</text><text class="rule-text">解绑后微信登录将无法自动识别该账号，仍可使用账号密码登录。</text></view>
				</view>
			</view>
		</scroll-view>
	</view>
	</page-shell>
</template>

<script>
	import { getWxBindStatus, bindWxByCode, unbindWx } from '@/api/index'
	import { goBack } from '@/utils/nav'

	export default {
		data() {
			return {
				loading: false,
				busy: false,
				bound: false,
				errorMsg: ''
			}
		},
		onLoad() {
			this.load()
		},
		onShow() {
			// 从后台返回时刷新状态（首次 onLoad 后 onShow 会紧随触发，避免重复请求）
			if (this._loadedOnce) this.load()
			this._loadedOnce = true
		},
		methods: {
			async load() {
				if (this.loading) return
				this.loading = true
				this.errorMsg = ''
				try {
					const d = await getWxBindStatus()
					this.bound = !!(d && d.bound)
				} catch (e) {
					this.errorMsg = (e && e.message) || '查询绑定状态失败'
				} finally {
					this.loading = false
				}
			},
			goBack() {
				goBack('/pages/anchor-mine/index')
			},
			// 调 uni.login 拿微信 code
			getWxCode() {
				return new Promise((resolve, reject) => {
					uni.login({
						provider: 'weixin',
						success: (res) => {
							const code = res && res.code
							if (code) resolve(code)
							else reject(new Error('未获取到微信授权code'))
						},
						fail: (err) => {
							const msg = (err && err.errMsg) || ''
							// 用户取消授权时也给出明确提示
							reject(new Error(msg && msg.indexOf('cancel') > -1 ? '已取消微信授权' : '微信授权失败，请重试'))
						}
					})
				})
			},
			doBind() {
				if (this.busy || this.loading) return
				uni.showModal({
					title: '绑定微信',
					content: '将把当前微信绑定到当前登录账号，一个微信只能绑定一个账号，确认绑定？',
					confirmText: '确认绑定',
					cancelText: '取消',
					success: async (r) => {
						if (!r.confirm) return
						this.busy = true
						try {
							const code = await this.getWxCode()
							await bindWxByCode(code)
							this.bound = true
							uni.showToast({ title: '绑定成功', icon: 'success' })
						} catch (e) {
							uni.showToast({ title: (e && e.message) || '绑定失败，请重试', icon: 'none' })
						} finally {
							this.busy = false
							this.load()
						}
					}
				})
			},
			doUnbind() {
				if (this.busy || this.loading) return
				uni.showModal({
					title: '解绑微信',
					content: '解绑后微信登录将无法自动识别该账号，需用账号密码登录，确认解绑？',
					confirmText: '确认解绑',
					confirmColor: '#b23a2e',
					cancelText: '取消',
					success: async (r) => {
						if (!r.confirm) return
						this.busy = true
						try {
							await unbindWx()
							this.bound = false
							uni.showToast({ title: '已解绑', icon: 'success' })
						} catch (e) {
							uni.showToast({ title: (e && e.message) || '解绑失败，请重试', icon: 'none' })
						} finally {
							this.busy = false
							this.load()
						}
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

	.bind-state {
		display: flex;
		align-items: flex-start;
		gap: 18rpx;
		padding: 8rpx 0 6rpx;
	}

	.bind-ico {
		flex-shrink: 0;
		width: 76rpx;
		height: 76rpx;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 34rpx;
		font-weight: 700;
		color: $gf-ink-3;
		background: rgba(140, 130, 116, 0.14);
		border: 2rpx solid $gf-line-soft;

		&.on {
			color: #fdf6e6;
			background: linear-gradient(180deg, #c0463a 0%, $gf-cinnabar 100%);
			border-color: $gf-gold;
		}
	}

	.bind-main {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 8rpx;
	}

	.bind-t {
		font-size: 30rpx;
		font-weight: 700;
		color: $gf-ink;
	}

	.bind-d {
		font-size: 24rpx;
		line-height: 1.65;
		color: $gf-ink-2;
	}

	.bind-actions {
		margin-top: 26rpx;
	}

	.retry-btn {
		margin-top: 16rpx;
		display: inline-flex;
		align-self: flex-start;
	}

	.platform-tip {
		margin-top: 22rpx;
		padding: 16rpx 20rpx;
		font-size: 24rpx;
		color: $gf-ink-2;
		background: rgba(201, 162, 75, 0.1);
		border: 1rpx solid $gf-line-soft;
		border-radius: 10rpx;
	}

	.rule-item {
		display: flex;
		align-items: flex-start;
		gap: 10rpx;
		padding: 10rpx 0;
	}

	.rule-dot {
		flex-shrink: 0;
		font-size: 26rpx;
		font-weight: 700;
		color: $gf-cinnabar;
		line-height: 1.6;
	}

	.rule-text {
		flex: 1;
		font-size: 24rpx;
		line-height: 1.65;
		color: $gf-ink-2;
	}
</style>