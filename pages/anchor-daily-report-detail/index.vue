<template>
	<page-shell>
	<view class="page gf-page" :style="capsuleSafeStyle">
		<watermark-overlay />
		<view class="gf-topbar">
			<view class="gf-back" @click="goBack">‹</view>
			<view class="gf-topbar-mid">
				<text class="gf-title">{{ detail ? (detail.template_name || '日报') + '详情' : '汇报详情' }}</text>
				<text class="gf-subtitle">{{ periodText }}</text>
			</view>
			<view class="topbar-holder"></view>
		</view>

		<scroll-view scroll-y class="gf-scroll">
			<view class="gf-pad">
				<view v-if="loading" class="gf-state">
					<text class="gf-state-text">加载中…</text>
				</view>
				<view v-else-if="!detail" class="gf-state">
					<text class="gf-state-ico">空</text>
					<text class="gf-state-text">暂无详情</text>
				</view>

				<template v-else>
					<!-- 概览 -->
					<view class="gf-card">
						<view class="d-meta">
							<text class="gf-tag gf-tag-gold">{{ detail.template_name || '主播日报' }}</text>
							<text class="gf-tag" :class="statusInfo.cls">{{ statusInfo.text }}</text>
							<text v-if="periodText" class="d-period">{{ periodText }}</text>
						</view>
						<view class="gf-row">
							<text class="gf-row-k">姓名</text>
							<text class="gf-row-v">{{ detail.name || data.name || '—' }}</text>
						</view>
						<view class="gf-row">
							<text class="gf-row-k">组别</text>
							<text class="gf-row-v">{{ detail.team_name || data.team_name || '未分组' }}</text>
						</view>
						<view v-if="detail.submit_at" class="gf-row">
							<text class="gf-row-k">提交时间</text>
							<text class="gf-row-v">{{ detail.submit_at }}</text>
						</view>
						<view v-if="returnReason" class="gf-notice red d-return">
							<text class="gf-notice-main">退回原因：{{ returnReason }}</text>
						</view>
					</view>

					<!-- ==================== 主播日报 ==================== -->
					<template v-if="isAnchorFull">
						<view class="gf-card">
							<view class="gf-card-title">
								<text>分场数据</text>
								<text class="gf-card-title-sub">{{ sessions.length }} 场</text>
							</view>
							<view v-if="!sessions.length" class="d-empty">未填写</view>
							<view v-for="(s, i) in sessions" :key="i" class="d-sess">
								<view class="d-sess-h">场次 {{ i + 1 }}</view>
								<view class="kv-grid">
									<view class="kv"><text class="kv-k">账号</text><text class="kv-v">{{ showVal(s.account) }}</text></view>
									<view class="kv"><text class="kv-k">场次</text><text class="kv-v">{{ showVal(s.time) }}</text></view>
									<view class="kv"><text class="kv-k">平台</text><text class="kv-v">{{ showVal(s.platform) }}</text></view>
									<view class="kv"><text class="kv-k">是否带货</text><text class="kv-v">{{ showVal(s.sales) }}</text></view>
									<view class="kv"><text class="kv-k">上播场观</text><text class="kv-v">{{ showVal(s.openView) }}</text></view>
									<view class="kv"><text class="kv-k">下播场观</text><text class="kv-v">{{ showVal(s.closeView) }}</text></view>
									<view class="kv"><text class="kv-k">GMV(元)</text><text class="kv-v">{{ showVal(s.gmv) }}</text></view>
									<view class="kv"><text class="kv-k">单量</text><text class="kv-v">{{ showVal(s.orders) }}</text></view>
									<view class="kv"><text class="kv-k">下播在线</text><text class="kv-v">{{ showVal(s.onlineEnd) }}</text></view>
									<view class="kv"><text class="kv-k">转化率</text><text class="kv-v gold">{{ sessionConv(s) || '—' }}</text></view>
								</view>
							</view>
						</view>

						<view class="gf-card">
							<view class="gf-card-title"><text>目标达成</text></view>
							<view class="kv-grid two">
								<view v-for="row in targetRows" :key="row.k" class="kv">
									<text class="kv-k">{{ row.k }}</text>
									<text class="kv-v">{{ row.v }}</text>
								</view>
							</view>
						</view>

						<view class="gf-card">
							<view class="gf-card-title"><text>合规自检</text></view>
							<view class="gf-row">
								<text class="gf-row-k">有无极限词 / 导语 / 违规提醒</text>
								<text class="gf-row-v">{{ showVal(data.compliance) }}</text>
							</view>
							<view class="gf-row">
								<text class="gf-row-k">说明</text>
								<text class="gf-row-v">{{ showVal(data.complianceNote) }}</text>
							</view>
						</view>

						<view class="gf-card">
							<view class="gf-card-title"><text>复盘与计划</text></view>
							<view class="d-sec">
								<text class="d-sec-l">三、今日工作总结</text>
								<text class="d-sec-v">{{ showVal(data.summary) }}</text>
							</view>
							<view class="d-sec">
								<text class="d-sec-l">四、明日工作计划</text>
								<text class="d-sec-v">{{ showVal(data.plan) }}</text>
							</view>
							<view class="d-sec">
								<text class="d-sec-l">五、亮点话术记录</text>
								<text class="d-sec-v">{{ showVal(data.highlights) }}</text>
							</view>
						</view>

						<view class="gf-card">
							<view class="gf-card-title"><text>下播检查</text></view>
							<view class="gf-row">
								<text class="gf-row-k">下播设备检查</text>
								<text class="gf-row-v">{{ showVal(data.deviceCheck) }}</text>
							</view>
							<view class="gf-row">
								<text class="gf-row-k">组长复核</text>
								<text class="gf-row-v">{{ showVal(data.leaderReview) }}</text>
							</view>
						</view>
					</template>

					<!-- ==================== 简洁日报 / 周报 / 月报 ==================== -->
					<template v-else>
						<view class="gf-card">
							<view class="gf-card-title"><text>{{ scopeWord }}工作总结/收获</text></view>
							<text class="d-text">{{ showVal(data.summary) }}</text>
						</view>
						<view v-if="!isDay" class="gf-card">
							<view class="gf-card-title"><text>{{ scopeWord }}目标达成</text></view>
							<text class="d-text">{{ showVal(data.goalAchievement) }}</text>
						</view>
						<view class="gf-card">
							<view class="gf-card-title"><text>{{ nextWord }}工作计划</text></view>
							<text class="d-text">{{ showVal(data.plan) }}</text>
						</view>
						<view v-if="!isDay" class="gf-card">
							<view class="gf-card-title"><text>{{ nextWord }}重点</text></view>
							<text class="d-text">{{ showVal(data.nextFocus) }}</text>
						</view>
						<view class="gf-card">
							<view class="gf-card-title"><text>需要的支持</text></view>
							<text class="d-text">{{ showVal(data.support) }}</text>
						</view>
						<view v-if="isDay" class="gf-card">
							<view class="gf-card-title"><text>其他</text></view>
							<text class="d-text">{{ showVal(data.other) }}</text>
						</view>
					</template>

					<!-- 附件 -->
					<view v-if="attachments.length" class="gf-card">
						<view class="gf-card-title">
							<text>附件</text>
							<text class="gf-card-title-sub">{{ attachments.length }} 个</text>
						</view>
						<view v-for="(a, i) in attachments" :key="i" class="gf-li" @click="openAttachment(a)">
							<view class="gf-li-ico ink">附</view>
							<view class="gf-li-main">
								<text class="gf-li-t">{{ a.name || '附件' }}</text>
								<text class="gf-li-d">{{ formatFileSize(a.size) || '点击查看' }}</text>
							</view>
							<text class="gf-li-go">›</text>
						</view>
					</view>
				</template>
			</view>
		</scroll-view>

		<view v-if="showFooter" class="gf-foot">
			<view v-if="canEditMine" class="gf-btn gf-btn-primary" @click="goEdit">继续编辑</view>
			<view v-if="canReturn" class="gf-btn gf-btn-danger" @click="openReturn">退回</view>
		</view>

		<!-- 退回原因弹层 -->
		<view v-if="returnShow" class="gf-mask" @click="returnShow = false">
			<view class="gf-sheet" @click.stop>
				<view class="gf-sheet-hd">
					退回汇报
					<text class="gf-sheet-x" @click="returnShow = false">×</text>
				</view>
				<view class="gf-sheet-bd">
					<view class="gf-field">
						<text class="gf-label">退回原因（选填）</text>
						<textarea class="gf-textarea" v-model="returnInput" :maxlength="200" placeholder="请填写退回原因，方便提交人修改后重新提交" />
					</view>
				</view>
				<view class="gf-sheet-ft">
					<view class="gf-btn gf-btn-ghost" @click="returnShow = false">取消</view>
					<view class="gf-btn gf-btn-danger" :class="{ disabled: returning }" @click="confirmReturn">{{ returning ? '退回中…' : '确认退回' }}</view>
				</view>
			</view>
		</view>
	</view>
	</page-shell>
</template>

<script>
	import { getDailyReportDetail, returnDailyReport } from '@/api/dailyReport'
	import { getAnchorUserinfo } from '@/api/index'
	import {
		isAnchorTemplate,
		getTemplatePeriod,
		formatReportPeriod,
		achieveRate,
		sessionConv,
		reportStatusView,
		formatFileSize,
		openAttachment
	} from '@/utils/daily-report'
	import { goBack } from '@/utils/nav'

	export default {
		data() {
			return {
				id: 0,
				loading: false,
				detail: null,
				myUid: 0,
				returnShow: false,
				returnInput: '',
				returning: false
			}
		},
		computed: {
			data() {
				const d = this.detail
				if (!d) return {}
				let raw = d.data
				if (typeof raw === 'string') {
					try {
						raw = JSON.parse(raw)
					} catch (e) {
						raw = null
					}
				}
				return raw && typeof raw === 'object' ? raw : {}
			},
			tplKey() {
				return (this.detail && this.detail.template_key) || 'anchor_full'
			},
			isAnchorFull() {
				return isAnchorTemplate(this.tplKey)
			},
			periodKind() {
				return getTemplatePeriod(this.tplKey)
			},
			isDay() {
				return this.periodKind === 'day'
			},
			isWeek() {
				return this.periodKind === 'week'
			},
			scopeWord() {
				if (this.isWeek) return '本周'
				if (this.periodKind === 'month') return '本月'
				return '今日'
			},
			nextWord() {
				if (this.isWeek) return '下周'
				if (this.periodKind === 'month') return '下月'
				return '明日'
			},
			periodText() {
				if (!this.detail) return ''
				return formatReportPeriod(this.tplKey, this.detail.report_date)
			},
			statusInfo() {
				return reportStatusView(this.detail || {})
			},
			returnReason() {
				const d = this.detail
				if (!d) return ''
				if (Number(d.status) === 2) return ''
				return d.return_reason || ''
			},
			sessions() {
				const rows = this.data.sessions
				if (!Array.isArray(rows)) return []
				return rows.filter((s) => {
					if (!s || typeof s !== 'object') return false
					return Object.keys(s).some((k) => s[k] !== '' && s[k] !== null && s[k] !== undefined)
				})
			},
			targetRows() {
				const d = this.data
				return [
					{ k: '当日目标单数', v: this.showVal(d.dayTargetOrders) },
					{ k: '当日完成单数', v: this.showVal(d.dayDoneOrders) },
					{ k: '当日单数达成率', v: achieveRate(d.dayDoneOrders, d.dayTargetOrders) || '—' },
					{ k: '当日目标GMV', v: this.showVal(d.dayTargetGmv) },
					{ k: '当日累计完成GMV', v: this.showVal(d.dayDoneGmv) },
					{ k: '当日GMV达成率', v: achieveRate(d.dayDoneGmv, d.dayTargetGmv) || '—' },
					{ k: '月度目标单数', v: this.showVal(d.monthTargetOrders) },
					{ k: '月度完成单数', v: this.showVal(d.monthDoneOrders) },
					{ k: '月度单数达成率', v: achieveRate(d.monthDoneOrders, d.monthTargetOrders) || '—' },
					{ k: '月度GMV目标(万)', v: this.showVal(d.monthTargetGmv) },
					{ k: '累计完成GMV', v: this.showVal(d.monthDoneGmv) },
					{ k: '月度GMV达成率', v: achieveRate(d.monthDoneGmv, d.monthTargetGmv) || '—' }
				]
			},
			attachments() {
				return Array.isArray(this.data.attachments) ? this.data.attachments : []
			},
			isMine() {
				return !!this.detail && this.myUid > 0 && Number(this.detail.uid) === this.myUid
			},
			canEditMine() {
				// 后端只允许本人查看自己的草稿，因此能查到草稿即本人的
				return !!this.detail && Number(this.detail.status) === 1
			},
			canReturn() {
				return !!this.detail && Number(this.detail.status) === 2 && this.myUid > 0 && !this.isMine
			},
			showFooter() {
				return this.canEditMine || this.canReturn
			}
		},
		onLoad(q) {
			this.id = Number((q && q.id) || 0)
			if (!this.id) {
				uni.showToast({ title: '缺少汇报 ID', icon: 'none' })
				setTimeout(() => this.goBack(), 500)
				return
			}
			this.loadMyUid()
			this.load()
		},
		methods: {
			sessionConv,
			formatFileSize,
			openAttachment,
			showVal(v) {
				if (v === null || v === undefined) return '—'
				const s = String(v)
				return s.trim() === '' ? '—' : s
			},
			goBack() {
				goBack('/pages/anchor-daily-report/index')
			},
			async loadMyUid() {
				try {
					const info = await getAnchorUserinfo()
					if (info && info.id) this.myUid = Number(info.id)
				} catch (e) {}
			},
			async load() {
				this.loading = true
				try {
					const d = await getDailyReportDetail(this.id)
					this.detail = d || null
					if (d && d.template_key) {
						uni.setNavigationBarTitle({ title: (d.template_name || '日报') + '详情' })
					}
				} catch (e) {
					this.detail = null
				} finally {
					this.loading = false
				}
			},
			goEdit() {
				if (!this.detail) return
				uni.redirectTo({
					url: '/pages/anchor-daily-report-edit/index?template=' + this.tplKey + '&date=' + (this.detail.report_date || '')
				})
			},
			openReturn() {
				this.returnInput = ''
				this.returnShow = true
			},
			async confirmReturn() {
				if (this.returning || !this.detail) return
				this.returning = true
				try {
					await returnDailyReport(this.detail.id, String(this.returnInput || '').trim())
					this.returnShow = false
					uni.showToast({ title: '已退回', icon: 'success' })
					// 退回后记录变为草稿（他人草稿不可查看），稍后返回上一页
					setTimeout(() => this.goBack(), 600)
				} catch (e) {
					/* 失败提示已由 request 层统一 toast */
				} finally {
					this.returning = false
				}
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

	.d-meta {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 12rpx;
		margin-bottom: 14rpx;
	}

	.d-period {
		font-size: 23rpx;
		font-weight: 600;
		color: $gf-ink;
		letter-spacing: 1rpx;
	}

	.d-return {
		margin: 16rpx 0 0;
	}

	.d-empty {
		padding: 24rpx 0;
		text-align: center;
		font-size: 23rpx;
		color: $gf-ink-3;
	}

	/* 分场数据 */
	.d-sess {
		padding: 16rpx 14rpx;
		margin-bottom: 16rpx;
		border-radius: 12rpx;
		border: 1rpx solid $gf-line-soft;
		background: rgba(255, 253, 247, 0.7);
	}

	.d-sess:last-child {
		margin-bottom: 0;
	}

	.d-sess-h {
		font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', serif;
		font-size: 26rpx;
		font-weight: 700;
		color: $gf-ink;
		letter-spacing: 1rpx;
		margin-bottom: 12rpx;
	}

	.kv-grid {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: 14rpx 16rpx;
	}

	.kv-grid.two {
		grid-template-columns: repeat(2, 1fr);
	}

	.kv {
		display: flex;
		flex-direction: column;
		gap: 4rpx;
		min-width: 0;
	}

	.kv-k {
		font-size: 20rpx;
		color: $gf-ink-3;
	}

	.kv-v {
		font-size: 25rpx;
		font-weight: 600;
		color: $gf-ink;
		line-height: 1.4;
		word-break: break-all;
	}

	.kv-v.gold {
		color: #8a6a1f;
	}

	/* 文本段落 */
	.d-sec {
		margin-bottom: 18rpx;
	}

	.d-sec:last-child {
		margin-bottom: 0;
	}

	.d-sec-l {
		display: block;
		font-size: 21rpx;
		color: $gf-ink-3;
		margin-bottom: 6rpx;
	}

	.d-sec-v {
		display: block;
		font-size: 25rpx;
		line-height: 1.7;
		color: $gf-ink;
		white-space: pre-wrap;
		word-break: break-word;
	}

	.d-text {
		display: block;
		font-size: 25rpx;
		line-height: 1.75;
		color: $gf-ink;
		white-space: pre-wrap;
		word-break: break-word;
	}
</style>