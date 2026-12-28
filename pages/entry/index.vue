<template>
	<page-shell>
	<view class="page gf-page" :style="capsuleSafeStyle">
		<watermark-overlay />
		<view class="gf-topbar">
			<view class="topbar-holder"></view>
			<view class="gf-topbar-mid">
				<text class="gf-title">功能选择</text>
				<text class="gf-subtitle">鼎耀工作台</text>
			</view>
			<view class="topbar-holder"></view>
		</view>

		<scroll-view scroll-y class="gf-scroll">
			<view class="gf-pad">
				<view class="entry-lead">
					<text class="entry-lead-mark">选</text>
					<text class="entry-lead-text">登录成功，请选择您要进入的工作台。</text>
				</view>

				<!-- 主播工作台 -->
				<view v-if="entries.anchor" class="entry-card anchor" @click="goAnchor">
					<view class="entry-card-hd">
						<view class="entry-seal anchor">播</view>
						<view class="entry-card-hd-txt">
							<text class="entry-card-title">主播工作台</text>
							<text class="entry-card-en">ANCHOR · 排班开播</text>
						</view>
						<text class="entry-arrow">›</text>
					</view>
					<text class="entry-card-desc">查看排班、扫码开播、录入数据与下播管理</text>
					<view class="entry-card-tags">
						<text class="gf-tag gf-tag-red">排班</text>
						<text class="gf-tag gf-tag-gold">数据</text>
						<text class="gf-tag gf-tag-ink">下播</text>
					</view>
				</view>

				<!-- 客服工作台 -->
				<view v-if="entries.service" class="entry-card service" @click="goService">
					<view class="entry-card-hd">
						<view class="entry-seal service">客</view>
						<view class="entry-card-hd-txt">
							<text class="entry-card-title">客服工作台</text>
							<text class="entry-card-en">SERVICE · 客户会话</text>
						</view>
						<text class="entry-arrow">›</text>
					</view>
					<text class="entry-card-desc">进入客户会话列表，处理消息、查询订单与数据看板</text>
					<view class="entry-card-tags">
						<text class="gf-tag gf-tag-ink">会话</text>
						<text class="gf-tag gf-tag-gold">订单</text>
						<text class="gf-tag gf-tag-gray">看板</text>
					</view>
				</view>

				<!-- 工作汇报（通用功能，不归属任何业务模块） -->
				<view v-if="entries.report" class="entry-card report" @click="goReport">
					<view class="entry-card-hd">
						<view class="entry-seal report">报</view>
						<view class="entry-card-hd-txt">
							<text class="entry-card-title">工作汇报</text>
							<text class="entry-card-en">REPORT · 日报 / 周报 / 月报</text>
						</view>
						<text class="entry-arrow">›</text>
					</view>
					<text class="entry-card-desc">填写与查看日报、周报、月报，支持草稿保存、正式提交与历史记录</text>
					<view class="entry-card-tags">
						<text class="gf-tag gf-tag-gold">日报</text>
						<text class="gf-tag gf-tag-ink">周报</text>
						<text class="gf-tag gf-tag-gray">月报</text>
					</view>
				</view>

				<!-- 消息中心（通用入口：聚合主播消息与客服待办） -->
				<view class="entry-card message" @click="goMessages">
					<view class="entry-card-hd">
						<view class="entry-seal message">信</view>
						<view class="entry-card-hd-txt">
							<text class="entry-card-title">消息中心<text v-if="mcUnread > 0" class="entry-badge">{{ mcUnread > 99 ? '99+' : mcUnread }}</text></text>
							<text class="entry-card-en">MESSAGE · 未读汇总</text>
						</view>
						<text class="entry-arrow">›</text>
					</view>
					<text class="entry-card-desc">集中查看主播消息与客服未读会话，按业务分组展示未读数</text>
					<view class="entry-card-tags">
						<text class="gf-tag gf-tag-red">主播消息</text>
						<text class="gf-tag gf-tag-gold">客服待办</text>
					</view>
				</view>

				<!-- 通用设置 -->
				<view class="entry-card general" @click="goSettings">
					<view class="entry-card-hd">
						<view class="entry-seal general">设</view>
						<view class="entry-card-hd-txt">
							<text class="entry-card-title">通用设置</text>
							<text class="entry-card-en">SETTINGS · 个人偏好</text>
						</view>
						<text class="entry-arrow">›</text>
					</view>
					<text class="entry-card-desc">字体大小、微信绑定与解绑、退出登录等与业务类型无关的设置</text>
					<view class="entry-card-tags">
						<text class="gf-tag gf-tag-gold">字体大小</text>
						<text class="gf-tag gf-tag-ink">微信绑定</text>
						<text class="gf-tag gf-tag-gray">退出登录</text>
					</view>
				</view>

				<text class="gf-hint gf-hint-c">主播排班与客户会话，分别进入对应工作台；工作汇报、通用设置统一在本页进入</text>
			</view>
		</scroll-view>
	</view>
	</page-shell>
</template>

<script>
	import {
		isLogged,
		isAdmin,
		enterWorkspace,
		ANCHOR_PAGE,
		SERVICE_PAGE,
		LOGIN_GATE_PAGE,
		loginGateUrl,
		STUDENT_UPLOAD_PAGE
	} from '@/utils/auth'
	import { getAdminEntries } from '@/api/index'

	const ENTRIES_CACHE_KEY = 'entry_permissions_v1'
	const DEFAULT_ENTRIES = { anchor: true, service: true, report: true }

	export default {
		onLoad(options) {
			// 本页为管理员专属功能切换页（主播/客服均为后台角色体系）
			if (!isLogged()) {
				uni.reLaunch({ url: loginGateUrl('/pages/entry/index') })
				return
			}
			// 学员（微信登录、无后台角色组）无权进入，直接送学员上传页
			if (!isAdmin()) {
				uni.reLaunch({ url: STUDENT_UPLOAD_PAGE })
				return
			}
			// 身份切换：由 switchWorkspace 经本页中转，携带 next 自动进入目标，
			// 保证页面栈恒为 [中转页, 目标页]，返回键只回到本页
			if (options && options.next) {
				try {
					enterWorkspace(decodeURIComponent(options.next))
				} catch (e) {
					// next 非法则停留在本页，由用户手动选择
				}
			}
		},
		data() {
			return {
				// 入口按当前账号的接口权限动态展示；接口异常时保留上次缓存/默认全展示，由后端权限中间件兜底
				entries: { ...DEFAULT_ENTRIES },
				mcUnread: 0
			}
		},
		onShow() {
			this.applyCachedEntries()
			this.loadEntries()
			try {
				this.mcUnread = Number(uni.getStorageSync('message_center_unread_v1')) || 0
			} catch (e) {
				this.mcUnread = 0
			}
		},
		methods: {
			applyCachedEntries() {
				try {
					const c = uni.getStorageSync(ENTRIES_CACHE_KEY)
					if (c && typeof c === 'object') {
						this.entries = { ...DEFAULT_ENTRIES, ...c }
					}
				} catch (e) {}
			},
			async loadEntries() {
				try {
					const d = await getAdminEntries()
					if (!d || !Array.isArray(d.entries)) return
					const next = { anchor: false, service: false, report: false }
					d.entries.forEach((item) => {
						if (item && item.key && Object.prototype.hasOwnProperty.call(next, item.key)) {
							next[item.key] = !!item.enabled
						}
					})
					this.entries = next
					uni.setStorageSync(ENTRIES_CACHE_KEY, next)
				} catch (e) {
					// 静默降级：保留缓存 / 默认值，不打断入口页展示
				}
			},
			goAnchor() {
				enterWorkspace(ANCHOR_PAGE)
			},
			goService() {
				enterWorkspace(SERVICE_PAGE)
			},
			goReport() {
				uni.navigateTo({
					url: '/pages/anchor-daily-report/index',
					fail: () => uni.reLaunch({ url: '/pages/anchor-daily-report/index' })
				})
			},
			goSettings() {
				uni.navigateTo({
					url: '/pages/general-settings/index',
					fail: () => uni.reLaunch({ url: '/pages/general-settings/index' })
				})
			},
			goMessages() {
				uni.navigateTo({
					url: '/pages/message-center/index',
					fail: () => uni.reLaunch({ url: '/pages/message-center/index' })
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

	/* 顶部引导 */
	.entry-lead {
		display: flex;
		align-items: flex-start;
		gap: 14rpx;
		padding: 18rpx 20rpx;
		margin-bottom: 24rpx;
		background: rgba(201, 162, 75, 0.1);
		border: 1rpx solid $gf-line-soft;
		border-radius: 10rpx;
	}

	.entry-lead-mark {
		flex-shrink: 0;
		width: 44rpx;
		height: 44rpx;
		line-height: 44rpx;
		text-align: center;
		font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', serif;
		font-size: 24rpx;
		font-weight: 700;
		color: $gf-cinnabar;
		border: 2rpx solid $gf-cinnabar;
		border-radius: 6rpx;
		background: rgba(178, 58, 46, 0.06);
	}

	.entry-lead-text {
		flex: 1;
		font-size: 24rpx;
		line-height: 1.6;
		color: $gf-ink-2;
	}

	/* 功能卡片 */
	.entry-card {
		position: relative;
		background: $gf-card;
		border: 1rpx solid $gf-line;
		border-radius: 18rpx;
		padding: 32rpx 28rpx 26rpx;
		margin-bottom: 26rpx;
		box-shadow: 0 8rpx 24rpx rgba(26, 24, 21, 0.07);
		overflow: hidden;
		transition: transform 0.15s ease, box-shadow 0.15s ease;

		&::before {
			content: '';
			position: absolute;
			left: 0;
			top: 0;
			width: 100%;
			height: 6rpx;
		}

		&.anchor::before {
			background: linear-gradient(90deg, $gf-cinnabar 0%, $gf-gold 60%, rgba(201, 162, 75, 0.2) 100%);
		}

		&.service::before {
			background: linear-gradient(90deg, $gf-indigo 0%, $gf-gold 60%, rgba(201, 162, 75, 0.2) 100%);
		}

		&.report::before {
			background: linear-gradient(90deg, #3f6e54 0%, $gf-gold-soft 60%, rgba(201, 162, 75, 0.2) 100%);
		}

		&.general::before {
			background: linear-gradient(90deg, $gf-gold 0%, $gf-gold-soft 60%, rgba(201, 162, 75, 0.2) 100%);
		}

		&:active {
			transform: translateY(2rpx);
			box-shadow: 0 4rpx 12rpx rgba(26, 24, 21, 0.1);
		}
	}

	.entry-card-hd {
		display: flex;
		align-items: center;
		gap: 16rpx;
	}

	.entry-seal {
		flex-shrink: 0;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 64rpx;
		height: 64rpx;
		border-radius: 10rpx;
		font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', serif;
		font-size: 34rpx;
		font-weight: 700;
		line-height: 1;

		&.anchor {
			color: $gf-cinnabar;
			border: 2rpx solid $gf-cinnabar;
			background: rgba(178, 58, 46, 0.06);
		}

		&.service {
			color: $gf-indigo;
			border: 2rpx solid $gf-indigo;
			background: rgba(58, 74, 82, 0.06);
		}

		&.report {
			color: #3f6e54;
			border: 2rpx solid #3f6e54;
			background: rgba(63, 110, 84, 0.08);
		}

		&.general {
			color: #8a6a1f;
			border: 2rpx solid $gf-gold;
			background: rgba(201, 162, 75, 0.1);
		}

		&.message {
			color: $gf-cinnabar;
			border: 2rpx solid $gf-cinnabar;
			background: rgba(178, 58, 46, 0.06);
		}
	}

	.entry-badge {
		display: inline-block;
		margin-left: 10rpx;
		padding: 2rpx 12rpx;
		border-radius: 999rpx;
		background: $gf-cinnabar;
		color: #fffdf7;
		font-family: system-ui, -apple-system, sans-serif;
		font-size: 20rpx;
		font-weight: 600;
		line-height: 1.5;
		vertical-align: middle;
	}

	.entry-card-hd-txt {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 8rpx;
	}

	.entry-card-title {
		font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', serif;
		font-size: 38rpx;
		font-weight: 700;
		color: $gf-ink;
		letter-spacing: 2rpx;
		line-height: 1.2;
	}

	.entry-card-en {
		font-size: 20rpx;
		color: $gf-ink-3;
		letter-spacing: 1rpx;
	}

	.entry-arrow {
		flex-shrink: 0;
		width: 48rpx;
		height: 48rpx;
		line-height: 44rpx;
		text-align: center;
		font-size: 44rpx;
		color: $gf-ink-3;
	}

	.entry-card-desc {
		display: block;
		margin: 24rpx 0 20rpx;
		font-size: 24rpx;
		line-height: 1.6;
		color: $gf-ink-2;
	}

	.entry-card-tags {
		display: flex;
		flex-wrap: wrap;
		gap: 12rpx;
	}
</style>
