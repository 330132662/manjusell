<template>
	<page-shell>
	<view class="page gf-page" :style="capsuleSafeStyle">
		<watermark-overlay />
		<view class="gf-topbar">
			<view class="gf-back" @click="goBack">‹</view>
			<view class="gf-topbar-mid">
				<text class="gf-title">工作汇报</text>
				<text class="gf-subtitle">日报 · 周报 · 月报</text>
			</view>
			<view class="topbar-holder"></view>
		</view>

		<scroll-view scroll-y class="gf-scroll" @scrolltolower="loadMore">
			<view class="gf-pad">
				<!-- 模板选择：日报（主播日报 + 简洁日报）→ 周报 → 月报 -->
				<view class="gf-card">
					<view class="gf-card-title">
						<text>选择汇报类型</text>
						<text class="gf-card-title-sub">点击去填写</text>
					</view>
					<view v-for="g in workGroups" :key="g.label" class="tpl-group">
						<text class="tpl-group-t">{{ g.label }}</text>
						<view class="tpl-grid">
							<view v-for="t in g.items" :key="t.key" class="tpl-card" @click="goWrite(t.key)">
								<view class="tpl-head">
									<text class="tpl-name">{{ t.name }}</text>
									<text class="tpl-enter">去填写 ›</text>
								</view>
								<text class="tpl-desc">{{ t.description }}</text>
								<view class="tpl-fields">
									<text v-for="f in t.fields" :key="f" class="tpl-field">{{ f }}</text>
								</view>
							</view>
						</view>
					</view>
				</view>

				<!-- 我的汇报记录 -->
				<view class="gf-card">
					<view class="gf-card-title">
						<text>我的汇报</text>
						<text class="gf-card-title-sub">{{ scopeLabel }}</text>
					</view>
					<view class="gf-chips rec-filters">
						<view
							v-for="f in statusFilters"
							:key="f.value"
							class="gf-chip"
							:class="{ on: status === f.value }"
							@click="setStatus(f.value)"
						>{{ f.label }}</view>
					</view>

					<view v-if="loading && !list.length" class="gf-card"><status-view type="loading" :rows="3" title="正在加载汇报记录…" /></view>
					<view v-else-if="loadError && !list.length" class="gf-card">
						<status-view type="error" title="汇报记录加载失败" :desc="loadError" action-text="重新加载" @action="retryLoad" />
					</view>
					<view v-else-if="!list.length" class="gf-card"><status-view type="empty" title="还没有汇报记录" desc="点击上方模板开始填写，提交后会展示在这里" /></view>
					<view v-else>
						<view v-for="r in list" :key="r.id" class="rec" @click="goDetail(r)">
							<view class="rec-head">
								<text class="gf-tag gf-tag-gold">{{ r.template_name || '主播日报' }}</text>
								<text class="rec-date">{{ periodOf(r) }}</text>
								<text class="gf-tag" :class="statusView(r).cls">{{ statusView(r).text }}</text>
							</view>
							<view class="rec-sub">
								<text class="rec-sub-l">{{ r.name || '—' }} · {{ r.team_name || '未分组' }}</text>
								<text v-if="r.submit_at" class="rec-sub-r">提交 {{ r.submit_at }}</text>
							</view>
							<view v-if="returnReasonOf(r)" class="rec-return">退回原因：{{ returnReasonOf(r) }}</view>
							<view class="rec-foot">
								<text class="rec-more">查看详情 ›</text>
								<text v-if="canReturn(r)" class="rec-btn-return" @click.stop="askReturn(r)">退回</text>
							</view>
						</view>
						<view v-if="loading" class="rec-end">加载中…</view>
						<view v-else-if="list.length >= total" class="rec-end">没有更多了</view>
						<view v-else class="rec-end">上拉加载更多</view>
					</view>
				</view>

				<text class="gf-hint gf-hint-c">正式提交后将锁定不可修改；如需修改可联系主管退回。</text>
			</view>
		</scroll-view>
	</view>
	</page-shell>
</template>

<script>
	import { getDailyReportList, returnDailyReport } from '@/api/dailyReport'
	import { getAnchorUserinfo } from '@/api/index'
	import { getWorkGroups, formatReportPeriod, reportStatusView } from '@/utils/daily-report'
	import { goBack } from '@/utils/nav'

	import StatusView from '@/components/status-view/index.vue'
	import { formatErrorDiagnostic } from '@/utils/request'

	export default {
		components: { StatusView },
		data() {
			return {
				loadError: '',
				workGroups: getWorkGroups(),
				statusFilters: [
					{ label: '全部', value: 0 },
					{ label: '草稿', value: 1 },
					{ label: '已提交', value: 2 }
				],
				status: 0,
				page: 1,
				pageSize: 10,
				total: 0,
				list: [],
				loading: false,
				reqSeq: 0,
				scope: 'self',
				myUid: 0,
				returningId: 0
			}
		},
		computed: {
			scopeLabel() {
				if (this.scope === 'all') return '全部成员'
				if (this.scope === 'sub') return '我及下属'
				return '仅自己'
			}
		},
		onLoad() {
			this.loadMyUid()
		},
		onShow() {
			this.load(true)
		},
		methods: {
			goBack() {
				goBack('/pages/entry/index')
			},
			retryLoad() {
				this.loadError = ''
				this.load(true)
			},
			async loadMyUid() {
				try {
					const info = await getAnchorUserinfo()
					if (info && info.id) this.myUid = Number(info.id)
				} catch (e) {
					/* 拿不到自身 uid 时仅隐藏「退回」入口，不影响其他功能 */
				}
			},
			goWrite(key) {
				uni.navigateTo({ url: '/pages/anchor-daily-report-edit/index?template=' + key })
			},
			goDetail(r) {
				uni.navigateTo({ url: '/pages/anchor-daily-report-detail/index?id=' + r.id })
			},
			setStatus(v) {
				if (this.status === v) return
				this.status = v
				this.load(true)
			},
			periodOf(r) {
				return formatReportPeriod(r.template_key, r.report_date)
			},
			statusView(r) {
				return reportStatusView(r)
			},
			returnReasonOf(r) {
				// 草稿带退回原因 = 被主管退回；已提交记录不再展示历史退回原因
				if (Number(r.status) === 2) return ''
				return r.return_reason || ''
			},
			canReturn(r) {
				return Number(r.status) === 2 && this.myUid > 0 && Number(r.uid) !== this.myUid
			},
			askReturn(r) {
				if (this.returningId) return
				uni.showModal({
					title: '确认退回该汇报？',
					content: '退回后变为草稿，提交人可修改后重新提交。',
					confirmText: '确认退回',
					cancelText: '取消',
					success: (res) => {
						if (res.confirm) this.doReturn(r)
					}
				})
			},
			async doReturn(r) {
				if (this.returningId) return
				this.returningId = r.id
				try {
					await returnDailyReport(r.id, '主管退回修改')
					uni.showToast({ title: '已退回', icon: 'success' })
					this.load(true)
				} catch (e) {
					/* 失败提示已由 request 层统一 toast */
				} finally {
					this.returningId = 0
				}
			},
			async load(reset) {
				if (!reset && this.loading) return
				if (reset) {
					this.page = 1
					this.list = []
					this.total = 0
				}
				const seq = ++this.reqSeq
				this.loading = true
				this.loadError = ''
				try {
					const params = { page: this.page, size: this.pageSize }
					if (this.status) params.status = this.status
					const res = await getDailyReportList(params)
					if (seq !== this.reqSeq) return
					const rows = (res && res.list) || []
					this.list = reset ? rows : this.list.concat(rows)
					this.total = Number(res && res.total) || 0
					this.scope = (res && res.scope) || 'self'
				} catch (e) {
					if (seq === this.reqSeq && !this.list.length) this.loadError = formatErrorDiagnostic(e)
				} finally {
					if (seq === this.reqSeq) this.loading = false
				}
			},
			loadMore() {
				if (this.loading || this.list.length >= this.total) return
				this.page += 1
				this.load(false)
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

	/* 模板选择 */
	.tpl-group {
		margin-bottom: 20rpx;
	}

	.tpl-group:last-child {
		margin-bottom: 0;
	}

	.tpl-group-t {
		display: block;
		font-size: 22rpx;
		color: $gf-ink-3;
		letter-spacing: 2rpx;
		margin-bottom: 12rpx;
	}

	.tpl-grid {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: 14rpx;
	}

	.tpl-card {
		position: relative;
		padding: 18rpx 18rpx 16rpx;
		border-radius: 14rpx;
		border: 1rpx solid $gf-line-soft;
		background: #fffdf7;
		box-shadow: 0 4rpx 12rpx rgba(26, 24, 21, 0.04);
	}

	.tpl-card:active {
		opacity: 0.85;
	}

	.tpl-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 8rpx;
	}

	.tpl-name {
		font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', serif;
		font-size: 29rpx;
		font-weight: 700;
		color: $gf-ink;
		letter-spacing: 1rpx;
	}

	.tpl-enter {
		flex-shrink: 0;
		font-size: 20rpx;
		color: $gf-cinnabar;
	}

	.tpl-desc {
		display: block;
		margin-top: 8rpx;
		font-size: 20rpx;
		line-height: 1.55;
		color: $gf-ink-3;
	}

	.tpl-fields {
		display: flex;
		flex-wrap: wrap;
		gap: 8rpx;
		margin-top: 12rpx;
	}

	.tpl-field {
		font-size: 18rpx;
		line-height: 1;
		padding: 6rpx 10rpx;
		border-radius: 6rpx;
		color: $gf-ink-2;
		background: rgba(140, 130, 116, 0.1);
	}

	/* 记录列表 */
	.rec-filters {
		margin-bottom: 18rpx;
	}

	.rec-empty {
		padding: 40rpx 0;
		text-align: center;
		font-size: 24rpx;
		color: $gf-ink-3;
	}

	.rec {
		padding: 20rpx 0 16rpx;
		border-bottom: 1rpx dashed $gf-line-soft;
	}

	.rec:first-child {
		padding-top: 4rpx;
	}

	.rec:last-child {
		border-bottom: none;
	}

	.rec-head {
		display: flex;
		align-items: center;
		gap: 12rpx;
	}

	.rec-date {
		flex: 1;
		min-width: 0;
		font-size: 25rpx;
		font-weight: 600;
		color: $gf-ink;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.rec-sub {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12rpx;
		margin-top: 10rpx;
		font-size: 21rpx;
		color: $gf-ink-3;
	}

	.rec-sub-l {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.rec-sub-r {
		flex-shrink: 0;
	}

	.rec-return {
		margin-top: 10rpx;
		padding: 10rpx 14rpx;
		border-radius: 8rpx;
		font-size: 21rpx;
		line-height: 1.55;
		color: #8f2d24;
		background: rgba(178, 58, 46, 0.07);
		border: 1rpx solid rgba(178, 58, 46, 0.2);
	}

	.rec-foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-top: 12rpx;
	}

	.rec-more {
		font-size: 22rpx;
		color: $gf-ink-3;
	}

	.rec-btn-return {
		font-size: 22rpx;
		font-weight: 600;
		color: $gf-cinnabar;
		padding: 8rpx 22rpx;
		border-radius: 28rpx;
		border: 1rpx solid rgba(178, 58, 46, 0.4);
		background: rgba(255, 253, 247, 0.9);
	}

	.rec-end {
		padding: 22rpx 0 4rpx;
		text-align: center;
		font-size: 20rpx;
		color: $gf-ink-3;
		letter-spacing: 1rpx;
	}
</style>