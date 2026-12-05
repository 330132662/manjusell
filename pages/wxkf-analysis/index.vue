<template>
	<page-shell>
	<view class="page gf-page" :style="capsuleSafeStyle">
		<watermark-overlay />
		<view class="gf-topbar">
			<view class="gf-back" @click="goBack">‹</view>
			<view class="gf-topbar-mid">
				<text class="gf-title">客服多维分析</text>
				<text class="gf-subtitle">{{ rangeText }}</text>
			</view>
			<view class="topbar-holder"></view>
		</view>

		<view class="filter-bar">
			<view v-for="opt in dayOptions" :key="opt.value" class="day-tab" :class="{ on: days === opt.value }" @click="switchDays(opt.value)">
				{{ opt.label }}
			</view>
			<view class="refresh-btn" :class="{ disabled: loading }" @click="fetchData">{{ loading ? '…' : '刷新' }}</view>
		</view>

		<scroll-view scroll-y class="gf-scroll">
			<view class="gf-pad">
				<view v-if="loadError" class="gf-notice red">
					<text class="gf-notice-main">分析数据加载失败：{{ loadError }}</text>
					<text class="retry-link" @click="fetchData">重试</text>
				</view>
				<view v-if="loading && !data" class="gf-state"><text class="gf-state-text">加载中…</text></view>
				<view v-else-if="!data" class="gf-state"><text class="gf-state-text">{{ loadError || '暂无分析数据' }}</text></view>
				<template v-else>
					<view v-for="sec in sections" :key="sec.title" class="gf-card section-card">
						<text class="section-title">{{ sec.title }}</text>
						<view v-for="row in sec.rows" :key="row.label" class="s-row">
							<text class="s-label">{{ row.label }}</text>
							<text class="s-value">{{ row.value }}</text>
						</view>
					</view>

					<!-- 洞察建议 -->
					<view v-if="insights.length" class="gf-card section-card">
						<text class="section-title">运营洞察</text>
						<view v-for="(tip, i) in insights" :key="i" class="insight">
							<text class="insight-no">{{ i + 1 }}</text>
							<text class="insight-text">{{ tip }}</text>
						</view>
					</view>

					<!-- 高频问题 / AI 答不出 -->
					<view v-for="grp in questionGroups" :key="grp.title" class="gf-card section-card">
						<text class="section-title">{{ grp.title }}</text>
						<text v-if="grp.note" class="section-note">{{ grp.note }}</text>
						<view v-if="!grp.items.length" class="gf-state small"><text class="gf-state-text">暂无数据</text></view>
						<view v-for="q in grp.items" :key="q.rank" class="q-row">
							<text class="q-rank" :class="{ top: q.rank <= 3 }">{{ q.rank }}</text>
							<view class="q-main">
								<text class="q-content">{{ q.content }}</text>
								<text class="q-meta">{{ q.total_count }} 次 · 人工 {{ q.human_count }} 次（{{ q.human_rate }}%）</text>
							</view>
						</view>
					</view>

					<!-- 管理员效率 TOP10 -->
					<view class="gf-card section-card">
						<text class="section-title">管理员处理效率 TOP 10</text>
						<view v-if="!admins.length" class="gf-state small"><text class="gf-state-text">暂无数据</text></view>
						<view v-for="a in admins" :key="a.admin_id" class="q-row">
							<text class="q-rank" :class="{ top: a.efficiency_rank <= 3 }">{{ a.efficiency_rank }}</text>
							<view class="q-main">
								<text class="q-content">{{ a.admin_name }} · {{ a.score }} 分</text>
								<text class="q-meta">{{ a.reply_count }} 条回复 / {{ a.session_count }} 个会话 · {{ a.active_days }} 天活跃</text>
							</view>
						</view>
					</view>

					<!-- 时段活跃度 TOP（移动端降级为文本行） -->
					<view v-if="topHours.length" class="gf-card section-card">
						<text class="section-title">24 小时时段活跃度（TOP 8）</text>
						<view v-for="h in topHours" :key="h.hour" class="s-row">
							<text class="s-label">{{ h.hour }} 时</text>
							<text class="s-value">消息 {{ h.incoming }} · 访客 {{ h.visitors }} · 人工 {{ h.admin_reply }} · AI {{ h.ai_reply }}</text>
						</view>
					</view>
				</template>
			</view>
		</scroll-view>
	</view>
	</page-shell>
</template>

<script>
	import { getDashboardAnalysis } from '@/api/wxkf'
	import { backToEntry } from '@/utils/auth'

	export default {
		data() {
			return {
				days: 7,
				dayOptions: [
					{ label: '7天', value: 7 },
					{ label: '30天', value: 30 },
					{ label: '90天', value: 90 },
					{ label: '全部', value: 3650 }
				],
				data: null,
				loading: false,
				loadError: ''
			}
		},
		computed: {
			rangeText() {
				const r = this.data && this.data.range
				if (!r) return '统计区间 · 加载中'
				// analysis 接口 range 无 all 字段（那是 dashboard/stat 的字段），按 days 判断
				return this.days >= 3650 ? '全部时间' : (r.start + ' ~ ' + r.end)
			},
			insights() {
				return (this.data && this.data.insights) || []
			},
			admins() {
				const e = (this.data && this.data.admin_efficiency) || {}
				return (e.admins || []).slice(0, 10)
			},
			topHours() {
				const list = ((this.data && this.data.hour_heatmap) || []).slice()
				list.sort((a, b) => (Number(b.incoming) || 0) - (Number(a.incoming) || 0))
				return list.slice(0, 8)
			},
			questionGroups() {
				const d = this.data || {}
				const t = d.top_questions || {}
				return [
					{ title: '高频问题 TOP20', note: t.note || '', items: t.top_questions || [] },
					{ title: 'AI 答不出 TOP20（人工触发率 > 30%）', note: '', items: t.ai_fallback_questions || [] }
				]
			},
			sections() {
				const d = this.data || {}
				const rs = d.response_speed || {}
				const cp = d.concurrency_peak || {}
				const ha = d.handoff_analysis || {}
				const nv = d.new_vs_returning || {}
				const ww = d.weekend_vs_weekday || {}
				const ai = d.ai_knowledge_hit || {}
				const si = d.silent_analysis || {}
				const cd = d.cross_day_sessions || {}
				const sc = d.session_complexity || {}
				const dc = d.duty_coverage || {}
				const vp = d.visitor_pareto || {}
				const pc = (d.period_compare && d.period_compare.day_over_day) || {}
				const ah = d.admin_heatmap || {}
				const val = (v) => (v == null || v === '' ? '-' : String(v))
				const pct = (v) => (v == null ? '-' : String(v) + '%')
				const delta = (o) => (o ? val(o.delta_percent) + '%（' + val(o.trend) + '）' : '-')
				return [
					{ title: '响应时效', rows: [
						{ label: '平均响应', value: val(rs.avg_response_label) },
						{ label: '首次响应', value: val(rs.avg_first_label) },
						{ label: '超时轮次', value: val(rs.timeout_count) + ' / ' + val(rs.total_rounds) + '（' + pct(rs.timeout_rate_percent) + '）' },
						{ label: '响应阈值', value: val(rs.timeout_threshold_sec) + ' 秒' },
						{ label: 'AI / 人工平均', value: val(rs.ai_avg_response_sec) + 's / ' + val(rs.human_avg_response_sec) + 's' }
					] },
					{ title: '会话并发峰值', rows: [
						{ label: '峰值并发', value: val(cp.peak_concurrent) + ' 个会话' },
						{ label: '出现时段', value: val(cp.peak_time) },
						{ label: '建议人手', value: val(cp.recommended_staff) + ' 人' }
					] },
					{ title: '转人工分析', rows: [
						{ label: '转人工访客', value: val(ha.handoff_visitors) + ' / ' + val(ha.total_visitors) + '（' + pct(ha.handoff_rate_percent) + '）' },
						{ label: 'AI 答不出', value: val(ha.coze_fallback_count) + ' 次' },
						{ label: '人工接管', value: val(ha.human_takeover_visitors) + ' 人' },
						{ label: '转人工消息', value: val(ha.handoff_incoming_msgs) + ' 条' }
					] },
					{ title: '新老访客', rows: [
						{ label: '新访客', value: val(nv.new_visitors) + ' 人（' + pct(nv.new_rate_percent) + '）' },
						{ label: '回访客', value: val(nv.returning_visitors) + ' 人' },
						{ label: '有历史访客', value: val(nv.total_with_history) + ' 人' }
					] },
					{ title: '工作日 vs 周末', rows: [
						{ label: '更忙', value: ww.weekend_busier ? '周末' : '工作日' },
						{ label: '工作日', value: val(ww.weekday && ww.weekday.incoming) + ' 条消息 / ' + val(ww.weekday && ww.weekday.visitors) + ' 人' },
						{ label: '周末', value: val(ww.weekend && ww.weekend.incoming) + ' 条消息 / ' + val(ww.weekend && ww.weekend.visitors) + ' 人' },
						{ label: '说明', value: val(ww.note) }
					] },
					{ title: 'AI 知识库命中', rows: [
						{ label: '命中率', value: pct(ai.ai_hit_rate_percent) },
						{ label: '答不出率', value: pct(ai.ai_miss_rate_percent) },
						{ label: '命中 / 兜底', value: val(ai.ai_hit_count) + ' / ' + val(ai.ai_miss_fallback) },
						{ label: '人工请求', value: val(ai.human_request_count) + ' 次' },
						{ label: '管理员回复', value: val(ai.admin_reply_count) + ' 条' }
					] },
					{ title: '静默 / 流失', rows: [
						{ label: '静默消息', value: val(si.silent_incoming_msgs) + ' 条（' + pct(si.silent_rate_percent) + '）' },
						{ label: '判定阈值', value: val(si.threshold_minutes) + ' 分钟' },
						{ label: '说明', value: val(si.note) }
					] },
					{ title: '跨天会话', rows: [
						{ label: '跨天会话', value: val(cd.cross_day_sessions) + ' / ' + val(cd.total_sessions) + '（' + pct(cd.cross_day_rate_percent) + '）' },
						{ label: '平均 / 最长', value: val(cd.avg_over_days) + ' 天 / ' + val(cd.max_over_days) + ' 天' }
					] },
					{ title: '会话复杂度', rows: [
						{ label: '会话总数', value: val(sc.total_sessions) + ' 个' },
						{ label: '平均消息 / 轮次', value: val(sc.avg_msgs_per_session) + ' / ' + val(sc.avg_rounds) },
						{ label: '平均时长', value: val(sc.avg_duration_label) + '（最长 ' + val(sc.max_duration_label) + '）' },
						{ label: '深度会话率', value: pct(sc.deep_session_rate_percent) }
					] },
					{ title: '访客集中度 / 值班覆盖', rows: [
						{ label: '访客总数', value: val(vp.total_visitors) + ' 人 / ' + val(vp.total_messages) + ' 条消息' },
						{ label: '80% 消息来自', value: val(vp.visitors_at_80_percent) + ' 人（' + pct(vp.concentration_percent) + '）' },
						{ label: '裸奔时段', value: val(dc.naked_hours) + ' 个' },
						{ label: '高峰覆盖', value: dc.peak_hours_covered === false ? '有缺口' : '已覆盖' },
						{ label: '最忙时段', value: val(ah.busiest_hour_label) + ' · ' + val(ah.admin_count) + ' 位管理员' }
					] },
					{ title: '日环比（昨天 vs 前天）', rows: [
						{ label: pc.label || '对比', value: val(pc.desc) },
						{ label: '访客消息', value: delta(pc.incoming) },
						{ label: '咨询访客', value: delta(pc.visitors) },
						{ label: '管理员回复', value: delta(pc.admin_replies) },
						{ label: 'AI 回复', value: delta(pc.ai_replies) }
					] }
				]
			}
		},
		onLoad() { this.fetchData() },
		methods: {
			goBack() { backToEntry() },
			switchDays(v) { if (v !== this.days && !this.loading) { this.days = v; this.fetchData() } },
			async fetchData() {
				this.loading = true
				this.loadError = ''
				try {
					this.data = (await getDashboardAnalysis({ days: this.days })) || null
				} catch (e) {
					this.loadError = (e && e.message) || '接口请求失败'
				} finally {
					this.loading = false
				}
			}
		}
	}
</script>

<style lang="scss" scoped>
	@import '../../styles/guofeng-vars.scss';

	.page { height: 100vh; display: flex; flex-direction: column; overflow: hidden; }
	.topbar-holder { width: 64rpx; }
	.retry-link { color: $gf-cinnabar; font-size: 21rpx; text-decoration: underline; }
	.filter-bar {
		flex-shrink: 0; display: flex; align-items: center; gap: 8rpx;
		padding: 16rpx 20rpx; border-bottom: 1rpx solid $gf-line-soft;
	}
	.day-tab { padding: 10rpx 16rpx; font-size: 21rpx; color: $gf-ink-2; border: 1rpx solid $gf-line; border-radius: 8rpx; }
	.day-tab.on { color: #fdf6e6; background: $gf-cinnabar; border-color: $gf-gold; }
	.refresh-btn { margin-left: auto; padding: 10rpx 18rpx; font-size: 21rpx; color: $gf-cinnabar; border: 1rpx solid $gf-cinnabar; border-radius: 8rpx; }
	.refresh-btn.disabled { opacity: 0.5; }

	.section-card { margin-bottom: 18rpx; padding: 20rpx; }
	.section-title {
		display: block; margin-bottom: 14rpx; padding-bottom: 12rpx;
		font-size: 26rpx; font-weight: 700; color: $gf-ink; border-bottom: 1rpx solid $gf-line-soft;
	}
	.section-note { display: block; margin-bottom: 12rpx; font-size: 20rpx; line-height: 1.6; color: $gf-ink-3; }
	.s-row { display: flex; gap: 16rpx; padding: 10rpx 0; border-bottom: 1rpx solid rgba(140, 130, 116, 0.08); }
	.s-label { flex-shrink: 0; width: 190rpx; font-size: 21rpx; color: $gf-ink-3; }
	.s-value { flex: 1; font-size: 22rpx; line-height: 1.6; color: $gf-ink; word-break: break-all; }
	.insight { display: flex; gap: 12rpx; padding: 12rpx 0; }
	.insight-no {
		flex-shrink: 0; width: 36rpx; height: 36rpx; line-height: 36rpx; text-align: center;
		font-size: 20rpx; color: #fdf6e6; background: $gf-cinnabar; border-radius: 50%;
	}
	.insight-text { flex: 1; font-size: 23rpx; line-height: 1.7; color: $gf-ink; }
	.q-row { display: flex; gap: 14rpx; padding: 14rpx 0; border-bottom: 1rpx solid $gf-line-soft; }
	.q-rank {
		flex-shrink: 0; width: 40rpx; height: 40rpx; line-height: 40rpx; text-align: center;
		font-size: 20rpx; color: $gf-ink-2; background: rgba(140, 130, 116, 0.12); border-radius: 6rpx;
	}
	.q-rank.top { color: #fdf6e6; background: $gf-cinnabar; }
	.q-main { flex: 1; min-width: 0; }
	.q-content { display: block; font-size: 23rpx; line-height: 1.6; color: $gf-ink; word-break: break-all; }
	.q-meta { display: block; margin-top: 6rpx; font-size: 19rpx; color: $gf-ink-3; }
</style>
