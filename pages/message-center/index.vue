<template>
	<page-shell>
		<view class="page gf-page" :style="capsuleSafeStyle">
			<watermark-overlay />
			<view class="gf-topbar">
				<view class="gf-back" @click="goBack">‹</view>
				<view class="gf-topbar-mid">
					<text class="gf-title">消息中心</text>
					<text class="gf-subtitle">按业务分组 · 未读汇总</text>
				</view>
				<view class="topbar-holder"></view>
			</view>

			<scroll-view scroll-y class="gf-scroll" refresher-enabled :refresher-triggered="refreshing" @refresherrefresh="onRefresh">
				<view class="gf-pad">
					<view v-if="loading && !loaded" class="gf-card">
						<status-view type="loading" :rows="4" title="正在汇总消息…" />
					</view>
					<view v-else-if="loadError && !loaded" class="gf-card">
						<status-view
							type="error"
							title="消息加载失败"
							:desc="loadError"
							action-text="重新加载"
							@action="retryLoad"
						/>
					</view>

					<template v-else>
						<view class="mc-summary">
							<text class="mc-summary-num">{{ totalUnread }}</text>
							<text class="mc-summary-label">{{ totalUnread ? '条未读消息待处理' : '全部消息已读' }}</text>
						</view>

						<view v-for="g in groups" :key="g.key" class="gf-card mc-group">
							<view class="gf-card-title">
								<text>{{ g.title }}</text>
								<text class="mc-group-count" :class="{ hot: g.unread > 0 }">{{ g.unread > 0 ? g.unread + ' 条未读' : '无未读' }}</text>
							</view>

							<view v-if="g.items.length">
								<view v-for="it in g.items" :key="it.key" class="mc-item" @click="openItem(it)">
									<view class="mc-dot" :class="{ on: it.unread }"></view>
									<view class="mc-main">
										<text class="mc-title">{{ it.title }}</text>
										<text class="mc-desc">{{ it.desc }}</text>
									</view>
									<text v-if="it.time" class="mc-time">{{ it.time }}</text>
									<text class="mc-go">›</text>
								</view>
							</view>
							<view v-else class="mc-empty">
								<text>{{ g.emptyText }}</text>
							</view>

							<view v-if="g.entryText" class="mc-entry" @click="openGroup(g)">
								<text>{{ g.entryText }} ›</text>
							</view>
						</view>

						<text class="gf-hint gf-hint-c">下拉可刷新未读数；点击分组查看完整内容</text>
					</template>
				</view>
			</scroll-view>
		</view>
	</page-shell>
</template>

<script>
	import StatusView from '@/components/status-view/index.vue'
	import { goBack } from '@/utils/nav'
	import { formatErrorDiagnostic } from '@/utils/request'
	import { getAdminEntries } from '@/api/index'
	import { getMessages, readMessage } from '@/api/mp'
	import { getKfTransferPending, getSessionList } from '@/api/wxkf'

	const UNREAD_CACHE_KEY = 'message_center_unread_v1'
	const ENTRIES_CACHE_KEY = 'entry_permissions_v1'

	function fmtTime(ts) {
		if (!ts) return ''
		const d = new Date(Number(ts))
		if (isNaN(d.getTime())) return ''
		const now = new Date()
		const p = (n) => (n < 10 ? '0' + n : '' + n)
		if (d.toDateString() === now.toDateString()) return p(d.getHours()) + ':' + p(d.getMinutes())
		return p(d.getMonth() + 1) + '-' + p(d.getDate())
	}

	function readEntriesCache() {
		try {
			const c = uni.getStorageSync(ENTRIES_CACHE_KEY)
			if (c && typeof c === 'object') return c
		} catch (e) {}
		return { anchor: true, service: true }
	}

	export default {
		components: { StatusView },
		data() {
			return {
				loading: false,
				refreshing: false,
				loaded: false,
				loadError: '',
				groups: []
			}
		},
		computed: {
			totalUnread() {
				return this.groups.reduce((n, g) => n + (Number(g.unread) || 0), 0)
			}
		},
		onLoad() {
			this.load()
		},
		onShow() {
			if (this.loaded) this.load(true)
		},
		methods: {
			goBack() {
				goBack('/pages/entry/index')
			},
			onRefresh() {
				if (this.refreshing) return
				this.refreshing = true
				this.load(true).finally(() => {
					this.refreshing = false
				})
			},
			retryLoad() {
				this.loadError = ''
				this.load()
			},
			async load(silent = false) {
				if (this.loading) return
				if (!silent) this.loadError = ''
				this.loading = true
				try {
					// 先按入口权限决定只汇总有权限的业务，避免无权限用户弹权限提示
					let entries = readEntriesCache()
					try {
						const d = await getAdminEntries()
						if (d && Array.isArray(d.entries)) {
							const next = { anchor: false, service: false }
							d.entries.forEach((it) => {
								if (it && (it.key === 'anchor' || it.key === 'service')) next[it.key] = !!it.enabled
							})
							entries = next
						}
					} catch (e) {}

					const groups = []

					// ===== 主播消息 =====
					if (entries.anchor) {
						try {
							const res = await getMessages('')
							const list = (res && res.list) || []
							const unreadList = list.filter((m) => !m.read)
							groups.push({
								key: 'anchor',
								title: '主播消息',
								unread: unreadList.length,
								emptyText: '暂无主播消息',
								entryText: '查看全部主播消息',
								url: '/pages/anchor-messages/index',
								items: unreadList.slice(0, 3).map((m) => ({
									key: 'm_' + m.id,
									title: m.title || '消息通知',
									desc: m.content || m.desc || '',
									time: fmtTime(m.at),
									unread: true,
									msgId: m.id,
									url: '/pages/anchor-messages/index'
								}))
							})
						} catch (e) {
							groups.push({ key: 'anchor', title: '主播消息', unread: 0, emptyText: '主播消息暂不可用', entryText: '查看主播消息', url: '/pages/anchor-messages/index', items: [] })
						}
					}

					// ===== 客服工作台 =====
					if (entries.service) {
						const items = []
						let unread = 0
						try {
							const tp = await getKfTransferPending()
							const arr = Array.isArray(tp) ? tp : (tp && (tp.items || tp.list)) || []
							if (arr.length) {
								unread += arr.length
								items.push({
									key: 'transfer',
									title: '待处理会话转接',
									desc: '有 ' + arr.length + ' 个会话等待接手处理',
									unread: true,
									url: '/pages/wxkf-workbench/index'
								})
							}
						} catch (e) {}
						try {
							const res = await getSessionList({ page: 1, page_size: 20 })
							const rows = (res && res.items) || []
							const hot = rows.filter((r) => Number(r.unread) > 0)
							const sum = hot.reduce((n, r) => n + Number(r.unread || 0), 0)
							if (sum > 0) {
								unread += sum
								items.push({
									key: 'sessions',
									title: hot.length + ' 个会话有未读消息',
									desc: '共 ' + sum + ' 条未读，进入客服工作台查看',
									unread: true,
									url: '/pages/wxkf-workbench/index'
								})
							}
						} catch (e) {}
						groups.push({
							key: 'service',
							title: '客服消息',
							unread,
							emptyText: '暂无待处理的客服会话',
							entryText: '进入客服工作台',
							url: '/pages/wxkf-workbench/index',
							items
						})
					}

					this.groups = groups
					this.loaded = true
					this.loadError = ''
					try {
						uni.setStorageSync(UNREAD_CACHE_KEY, this.totalUnread)
					} catch (e) {}
				} catch (e) {
					if (!this.loaded) this.loadError = formatErrorDiagnostic(e)
				} finally {
					this.loading = false
				}
			},
			async openItem(it) {
				if (it.msgId) {
					try {
						await readMessage(it.msgId)
					} catch (e) {}
				}
				if (it.url) {
					uni.navigateTo({
						url: it.url,
						fail: () => uni.reLaunch({ url: it.url })
					})
				}
			},
			openGroup(g) {
				if (!g.url) return
				uni.navigateTo({
					url: g.url,
					fail: () => uni.reLaunch({ url: g.url })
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

	.mc-summary {
		display: flex;
		align-items: baseline;
		gap: 12rpx;
		margin-bottom: 20rpx;
		padding: 4rpx 6rpx;
	}

	.mc-summary-num {
		font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', serif;
		font-size: 56rpx;
		font-weight: 700;
		color: $gf-cinnabar;
		line-height: 1;
	}

	.mc-summary-label {
		font-size: 24rpx;
		color: $gf-ink-2;
	}

	.mc-group-count {
		font-size: 22rpx;
		color: $gf-ink-3;

		&.hot {
			color: $gf-cinnabar;
			font-weight: 600;
		}
	}

	.mc-item {
		display: flex;
		align-items: center;
		gap: 16rpx;
		padding: 20rpx 0;
		border-bottom: 1rpx solid $gf-line-soft;

		&:last-child {
			border-bottom: none;
		}
	}

	.mc-dot {
		flex-shrink: 0;
		width: 14rpx;
		height: 14rpx;
		border-radius: 50%;
		background: rgba(140, 130, 116, 0.28);

		&.on {
			background: $gf-cinnabar;
		}
	}

	.mc-main {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 6rpx;
	}

	.mc-title {
		font-size: 27rpx;
		color: $gf-ink;
		font-weight: 600;
	}

	.mc-desc {
		font-size: 23rpx;
		color: $gf-ink-3;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.mc-time {
		flex-shrink: 0;
		font-size: 21rpx;
		color: $gf-ink-3;
	}

	.mc-go {
		flex-shrink: 0;
		font-size: 30rpx;
		color: $gf-ink-3;
	}

	.mc-empty {
		padding: 28rpx 0;
		text-align: center;
		font-size: 24rpx;
		color: $gf-ink-3;
	}

	.mc-entry {
		margin-top: 14rpx;
		padding-top: 18rpx;
		border-top: 1rpx solid $gf-line-soft;
		text-align: right;
		font-size: 24rpx;
		color: $gf-cinnabar;
	}
</style>