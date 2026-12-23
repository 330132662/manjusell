<template>
	<page-shell>
	<view class="page gf-page" :style="capsuleSafeStyle">
		<watermark-overlay />
		<view class="gf-topbar">
			<view class="gf-back" @click="goBack">‹</view>
			<view class="gf-topbar-mid">
				<text class="gf-title">扣子答不出 · 触发人工</text>
				<text class="gf-subtitle">安抚文案关联 · 可导出对话</text>
			</view>
			<view class="topbar-holder"></view>
		</view>

		<view class="filter-box">
			<view class="filter-row">
				<input class="gf-input" v-model="form.visitor" placeholder="external_userid 或昵称" placeholder-class="ph" @confirm="handleSearch" />
				<input class="gf-input" v-model="form.keyword" placeholder="访客提问包含" placeholder-class="ph" @confirm="handleSearch" />
				<view class="gf-btn gf-btn-primary search-btn" :class="{ disabled: loading }" @click="handleSearch">{{ loading ? '搜' : '搜索' }}</view>
			</view>
			<view class="filter-row">
				<picker mode="selector" :range="accountLabels" :value="accountIndex" @change="onAccountPick">
					<view class="gf-input account-pick">{{ accountLabel || '全部客服账号' }}</view>
				</picker>
				<view class="gf-btn gf-btn-ghost small-btn" @click="reset">重置</view>
			</view>
			<view class="filter-row">
				<input class="gf-input" v-model="form.start_time" placeholder="开始 YYYY-MM-DD" placeholder-class="ph" />
				<input class="gf-input" v-model="form.end_time" placeholder="结束 YYYY-MM-DD" placeholder-class="ph" />
			</view>
		</view>

		<scroll-view scroll-y class="gf-scroll">
			<view class="gf-pad">
				<view v-if="loadError" class="gf-notice red">
					<text class="gf-notice-main">列表加载失败：{{ loadError }}。请确认后端已重新构建部署，或稍后重试。</text>
					<text class="retry-link" @click="fetchData">重试</text>
				</view>

				<view v-if="!loading" class="stat-row">
					<view class="stat-card"><text class="stat-value blue">{{ total }}</text><text class="stat-label">本次查询</text></view>
					<view class="stat-card"><text class="stat-value red">{{ fallbackCount }}</text><text class="stat-label">本页扣子答不出</text></view>
					<view class="stat-card"><text class="stat-value green">{{ repliedCount }}</text><text class="stat-label">本页已关联安抚</text></view>
				</view>

				<view v-if="loading && !items.length" class="gf-state"><text class="gf-state-text">加载中…</text></view>
				<view v-else-if="!items.length && !loadError" class="gf-state">
					<text class="gf-state-ico">🔍</text>
					<text class="gf-state-text">没有符合条件的记录</text>
					<view class="gf-btn gf-btn-ghost" @click="reset">清空筛选条件</view>
				</view>
				<view v-else>
					<view class="sort-bar">
						<text class="sort-label">排序</text>
						<view class="sort-btn" :class="{ on: sort_by === 'created_at' }" @click="sortBy('created_at')">提问时间</view>
						<view class="sort-btn" :class="{ on: sort_by === 'id' }" @click="sortBy('id')">消息 ID</view>
						<view class="sort-btn" @click="toggleOrder">{{ sort_order === 'desc' ? '降序 ↓' : '升序 ↑' }}</view>
					</view>
					<view v-for="it in items" :key="it.id" class="gf-card list-card">
						<view class="card-top">
							<text class="msg-id">#{{ it.id }}</text>
							<text v-if="it.fallback_type === 'coze-fallback'" class="gf-tag gf-tag-red">扣子答不出</text>
							<text v-else-if="it.fallback_type === 'coze-fallback-hint'" class="gf-tag gf-tag-gold">引导签收</text>
							<text v-else-if="it.reply_intent" class="gf-tag gf-tag-ink">{{ it.reply_intent }}</text>
							<text class="card-time">{{ shortTime(it.created_at) }}</text>
						</view>
						<text class="visitor" @click="filterByVisitor(it)">{{ it.nickname || shortId(it.external_userid) || '未知访客' }}</text>
						<text v-if="it.open_kfid_label" class="account-label">{{ it.open_kfid_label }}</text>
						<view class="block">
							<text class="block-label">访客提问</text>
							<text class="block-text">{{ it.question_preview || '-' }}</text>
						</view>
						<view class="block">
							<text class="block-label">AI 安抚文案</text>
							<text v-if="it.has_reply" class="block-text">{{ it.reply_preview || '-' }}</text>
							<text v-else class="no-reply">无安抚文案</text>
						</view>
						<view class="card-acts">
							<view class="mini-btn" @click="openDetail(it)">详情</view>
							<view class="mini-btn" @click="filterByVisitor(it)">按访客筛选</view>
						</view>
					</view>
					<view class="pager">
						<view class="pager-btn" :class="{ disabled: page <= 1 }" @click="changePage(page - 1)">上一页</view>
						<text class="pager-text">{{ page }} / {{ totalPages }}</text>
						<view class="pager-btn" :class="{ disabled: page * pageSize >= total }" @click="changePage(page + 1)">下一页</view>
					</view>
					<view class="gf-btn gf-btn-ghost full-btn" :class="{ disabled: exporting }" @click="exportTxt">
						{{ exporting ? '导出中…' : '导出对话 TXT' }}
					</view>
				</view>
			</view>
		</scroll-view>

		<!-- 详情弹层 -->
		<view v-if="detailVisible" class="gf-mask" @click="detailVisible = false">
			<view class="gf-sheet sheet-wide" @click.stop>
				<view class="gf-sheet-hd"><text>触发人工详情</text><text class="gf-sheet-x" @click="detailVisible = false">✕</text></view>
				<scroll-view scroll-y class="gf-sheet-bd">
					<view v-for="row in detailRows" :key="row.label" class="detail-row">
						<text class="detail-label">{{ row.label }}</text>
						<text class="detail-value">{{ row.value || '-' }}</text>
					</view>
					<view class="detail-block">
						<text class="block-label">访客提问</text>
						<text class="block-text">{{ current.question || '（无正文）' }}</text>
					</view>
					<view class="detail-block reply-block">
						<view class="reply-head">
							<text class="block-label">扣子回复 / 安抚文案</text>
							<text v-if="current.reply_at" class="reply-at">{{ current.reply_at }}</text>
						</view>
						<text v-if="current.has_reply" class="block-text">{{ current.reply_content || '-' }}</text>
						<view v-else class="gf-notice">
							<text class="gf-notice-main">未找到关联的安抚文案回复行。可在「访客消息」列表按 id 进一步排查。</text>
						</view>
					</view>
				</scroll-view>
				<view class="gf-sheet-ft detail-ft">
					<view class="gf-btn gf-btn-ghost" @click="copyText(current.question)">复制提问</view>
					<view v-if="current.reply_content" class="gf-btn gf-btn-ghost" @click="copyText(current.reply_content)">复制安抚文案</view>
					<view class="gf-btn gf-btn-primary" @click="filterByVisitor(current)">按此访客筛选</view>
				</view>
			</view>
		</view>
	</view>
	</page-shell>
</template>

<script>
	import { getCozeFallbackList, getMessageList } from '@/api/wxkf'
	import { backToEntry } from '@/utils/auth'

	function emptyForm() {
		return { visitor: '', open_kfid: '', keyword: '', start_time: '', end_time: '' }
	}

	export default {
		data() {
			return {
				form: emptyForm(),
				accountOptions: [{ value: '', label: '全部客服账号' }],
				items: [],
				total: 0,
				page: 1,
				pageSize: 20,
				sort_by: 'created_at',
				sort_order: 'desc',
				loading: false,
				loadError: '',
				exporting: false,
				detailVisible: false,
				current: {}
			}
		},
		computed: {
			totalPages() { return Math.max(1, Math.ceil(this.total / this.pageSize)) },
			accountLabels() { return this.accountOptions.map((o) => o.label) },
			accountIndex() {
				const i = this.accountOptions.findIndex((o) => o.value === this.form.open_kfid)
				return i < 0 ? 0 : i
			},
			accountLabel() {
				const o = this.accountOptions.find((x) => x.value === this.form.open_kfid)
				return o ? o.label : ''
			},
			fallbackCount() { return this.items.filter((it) => it.fallback_type === 'coze-fallback').length },
			repliedCount() { return this.items.filter((it) => !!it.has_reply).length },
			detailRows() {
				const c = this.current || {}
				return [
					{ label: '消息 ID', value: c.id },
					{ label: '提问时间', value: c.created_at },
					{ label: '访客', value: (c.nickname || '未建档访客') + ' / ' + (c.external_userid || '-') },
					{ label: 'union_id', value: c.union_id },
					{ label: '客服账号', value: (c.open_kfid_label || '-') + ' / ' + (c.open_kfid || '-') },
					{ label: 'trace_id', value: c.trace_id }
				]
			}
		},
		onLoad() {
			this.loadOptions()
			this.fetchData()
		},
		methods: {
			goBack() { backToEntry() },
			copyText(text) {
				if (!text) return
				uni.setClipboardData({
					data: String(text),
					success: () => uni.showToast({ title: '已复制', icon: 'none' }),
					fail: (err) => {
						uni.showToast({
							title: "" + err.errMsg,
							icon: "none"
						})
					}
				})
			},
			shortId(id) {
				const s = String(id || '')
				return s.length > 18 ? s.slice(0, 10) + '…' + s.slice(-6) : s
			},
			shortTime(t) { return t ? String(t).slice(5, 16) : '' },
			onAccountPick(e) {
				const o = this.accountOptions[Number(e.detail.value)]
				this.form.open_kfid = o ? o.value : ''
			},
			/** 筛选项与后台一致，来自 message/list 的 with_options=1（库内 DISTINCT） */
			async loadOptions() {
				try {
					const d = await getMessageList({ page: 1, pageSize: 1, with_options: 1 })
					const opts = (d && d.options && d.options.open_kfids) || []
					this.accountOptions = [{ value: '', label: '全部客服账号' }].concat(
						opts.map((o) => ({ value: String(o.value), label: String(o.label) }))
					)
				} catch (e) {
					// 筛选项加载失败不阻塞主列表
				}
			},
			params() {
				const f = this.form
				return {
					visitor: (f.visitor || '').trim() || undefined,
					open_kfid: (f.open_kfid || '').trim() || undefined,
					keyword: (f.keyword || '').trim() || undefined,
					start_time: (f.start_time || '').trim() || undefined,
					end_time: (f.end_time || '').trim() || undefined
				}
			},
			validateRange() {
				const f = this.form
				const re = /^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2})?)?$/
				for (const k of ['start_time', 'end_time']) {
					const v = (f[k] || '').trim()
					if (v && !re.test(v)) {
						uni.showToast({ title: k === 'start_time' ? '开始时间格式不正确' : '结束时间格式不正确', icon: 'none' })
						return false
					}
				}
				if (f.start_time && f.end_time && String(f.start_time) > String(f.end_time)) {
					uni.showToast({ title: '开始时间不能晚于结束时间', icon: 'none' })
					return false
				}
				return true
			},
			async fetchData() {
				if (!this.validateRange()) return
				this.loading = true
				this.loadError = ''
				try {
					const d = await getCozeFallbackList(Object.assign({}, this.params(), {
						page: this.page, pageSize: this.pageSize,
						sort_by: this.sort_by, sort_order: this.sort_order
					}))
					this.items = (d && d.items) || []
					this.total = Number(d && d.total) || 0
					this.page = Number(d && d.page) || this.page
				} catch (e) {
					this.items = []
					this.total = 0
					this.loadError = (e && e.message) || '接口请求失败'
				} finally {
					this.loading = false
				}
			},
			handleSearch() { this.page = 1; this.fetchData() },
			reset() { this.form = emptyForm(); this.page = 1; this.sort_by = 'created_at'; this.sort_order = 'desc'; this.fetchData() },
			sortBy(field) {
				if (this.sort_by === field) this.sort_order = this.sort_order === 'desc' ? 'asc' : 'desc'
				else { this.sort_by = field; this.sort_order = 'desc' }
				this.page = 1
				this.fetchData()
			},
			toggleOrder() { this.sort_order = this.sort_order === 'desc' ? 'asc' : 'desc'; this.page = 1; this.fetchData() },
			changePage(p) {
				if (p < 1 || p > this.totalPages || p === this.page) return
				this.page = p
				this.fetchData()
			},
			openDetail(it) { this.current = it; this.detailVisible = true },
			filterByVisitor(it) {
				const ext = it && it.external_userid
				if (!ext) { uni.showToast({ title: '该记录没有 external_userid，无法按访客筛选', icon: 'none' }); return }
				this.form.visitor = ext
				this.detailVisible = false
				this.page = 1
				this.fetchData()
				uni.showToast({ title: '已按该访客筛选', icon: 'none' })
			},
			/** 与后台一致：按当前筛选从头以 pageSize=100 拉全量，导出 JSONL 到剪贴板 */
			async exportTxt() {
				if (this.exporting) return
				this.exporting = true
				try {
					const first = await getCozeFallbackList(Object.assign({}, this.params(), {
						page: 1, pageSize: 100, sort_by: this.sort_by, sort_order: this.sort_order
					}))
					const total = Number(first && first.total) || 0
					let all = (first && first.items) || []
					for (let p = 2; p <= Math.ceil(total / 100); p++) {
						const d = await getCozeFallbackList(Object.assign({}, this.params(), {
							page: p, pageSize: 100, sort_by: this.sort_by, sort_order: this.sort_order
						}))
						all = all.concat((d && d.items) || [])
					}
					if (!all.length) { uni.showToast({ title: '没有可导出的数据，请先调整筛选条件', icon: 'none' }); return }
					const text = all.map((it) => JSON.stringify({
						user: String(it.question || '').trim(),
						assistant: String(it.reply_content || '').trim(),
						time: it.created_at || ''
					})).join('\n')
					uni.setClipboardData({
						data: text,
						success: () => uni.showToast({ title: '已复制 ' + all.length + ' 条对话到剪贴板', icon: 'none' }),
						fail: (err) => {
							uni.showToast({
								title: "" + err.errMsg,
								icon: "none"
							})
						}
					})
				} catch (e) {
					uni.showToast({ title: '导出失败：' + ((e && e.message) || '未知错误'), icon: 'none' })
				} finally {
					this.exporting = false
				}
			}
		}
	}
</script>

<style lang="scss" scoped>
	@import '../../styles/guofeng-vars.scss';

	.page { height: 100vh; display: flex; flex-direction: column; overflow: hidden; }
	.topbar-holder { width: 64rpx; }
	.ph { color: $gf-ink-3; }
	.disabled { opacity: 0.45; }
	.retry-link { color: $gf-cinnabar; font-size: 21rpx; text-decoration: underline; }
	.search-btn { padding: 0 22rpx; height: 72rpx; line-height: 72rpx; font-size: 23rpx; }
	.small-btn { padding: 0 20rpx; height: 64rpx; line-height: 64rpx; font-size: 21rpx; }

	.filter-box { flex-shrink: 0; padding: 16rpx 24rpx; border-bottom: 1rpx solid $gf-line-soft; background: $gf-card; }
	.filter-row { display: flex; gap: 12rpx; align-items: center; margin-bottom: 12rpx; }
	.filter-row .gf-input { flex: 1; min-width: 0; height: 72rpx; padding: 0 16rpx; font-size: 23rpx; }
	.account-pick { line-height: 70rpx; }

	.stat-row { display: flex; gap: 12rpx; margin-bottom: 20rpx; }
	.stat-card {
		flex: 1; padding: 18rpx 10rpx; text-align: center;
		background: $gf-card; border: 1rpx solid $gf-line; border-radius: 12rpx;
	}
	.stat-value { display: block; font-size: 38rpx; font-weight: 700; line-height: 1.2; }
	.stat-value.blue { color: #165DFF; }
	.stat-value.red { color: $gf-cinnabar; }
	.stat-value.green { color: #00B42A; }
	.stat-label { display: block; margin-top: 8rpx; font-size: 20rpx; color: $gf-ink-3; }

	.sort-bar { display: flex; align-items: center; gap: 12rpx; margin-bottom: 16rpx; }
	.sort-label { font-size: 21rpx; color: $gf-ink-3; }
	.sort-btn { padding: 8rpx 16rpx; font-size: 20rpx; color: $gf-ink-2; border: 1rpx solid $gf-line; border-radius: 8rpx; }
	.sort-btn.on { color: #fdf6e6; background: $gf-cinnabar; border-color: $gf-gold; }

	.list-card { margin-bottom: 16rpx; padding: 20rpx; }
	.card-top { display: flex; align-items: center; gap: 10rpx; }
	.msg-id { font-size: 22rpx; font-weight: 700; color: $gf-cinnabar; }
	.card-time { margin-left: auto; font-size: 19rpx; color: $gf-ink-3; }
	.visitor { display: block; margin-top: 12rpx; font-size: 25rpx; font-weight: 600; color: $gf-ink; }
	.account-label { display: block; margin-top: 6rpx; font-size: 20rpx; color: $gf-ink-3; }
	.block { margin-top: 14rpx; padding: 12rpx 14rpx; background: rgba(58, 74, 82, 0.04); border-radius: 8rpx; }
	.block-label { display: block; margin-bottom: 6rpx; font-size: 20rpx; color: $gf-ink-3; }
	.block-text { display: block; font-size: 22rpx; line-height: 1.6; color: $gf-ink; word-break: break-all; }
	.no-reply { font-size: 21rpx; color: $gf-ink-3; }
	.card-acts { display: flex; gap: 12rpx; margin-top: 16rpx; }
	.mini-btn { padding: 8rpx 18rpx; font-size: 21rpx; color: $gf-ink-2; border: 1rpx solid $gf-line; border-radius: 8rpx; }

	.pager { display: flex; align-items: center; justify-content: center; gap: 20rpx; padding: 20rpx 0; }
	.pager-btn { padding: 12rpx 24rpx; font-size: 22rpx; color: $gf-cinnabar; border: 1rpx solid $gf-line; border-radius: 8rpx; }
	.pager-text { font-size: 22rpx; color: $gf-ink-2; }
	.full-btn { width: 100%; height: 72rpx; line-height: 72rpx; font-size: 23rpx; margin-bottom: 24rpx; }

	.sheet-wide { width: calc(100% - 40rpx); max-height: 82vh; }	/* .gf-sheet-bd max-height 由 a11y.scss 全局兜底 */
	.detail-row { display: flex; gap: 16rpx; padding: 12rpx 0; border-bottom: 1rpx solid $gf-line-soft; }
	.detail-label { flex-shrink: 0; width: 170rpx; font-size: 21rpx; color: $gf-ink-3; }
	.detail-value { flex: 1; font-size: 22rpx; color: $gf-ink; word-break: break-all; }
	.detail-block { margin-top: 20rpx; }
	.reply-block { border-left: 6rpx solid $gf-cinnabar; padding-left: 14rpx; }
	.reply-head { display: flex; justify-content: space-between; align-items: center; }
	.reply-at { font-size: 19rpx; color: $gf-ink-3; }
	.detail-ft { flex-wrap: wrap; }
	.detail-ft .gf-btn { flex: 1; min-width: 170rpx; padding: 0 12rpx; font-size: 21rpx; }
</style>
