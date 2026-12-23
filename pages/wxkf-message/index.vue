<template>
	<page-shell>
	<view class="page gf-page" :style="capsuleSafeStyle">
		<watermark-overlay />
		<view class="gf-topbar">
			<view class="gf-back" @click="goBack">‹</view>
			<view class="gf-topbar-mid">
				<text class="gf-title">访客消息</text>
				<text class="gf-subtitle">检索 · 对话还原 · AI 分析</text>
			</view>
			<view class="topbar-holder"></view>
		</view>

		<!-- 筛选区 -->
		<view class="filter-box">
			<view class="filter-row">
				<input class="gf-input" v-model="form.visitor" placeholder="external_userid 或昵称" placeholder-class="ph" @confirm="handleSearch" />
				<input class="gf-input" v-model="form.keyword" placeholder="消息正文包含" placeholder-class="ph" @confirm="handleSearch" />
				<view class="gf-btn gf-btn-primary search-btn" :class="{ disabled: loading }" @click="handleSearch">{{ loading ? '搜' : '搜索' }}</view>
			</view>
			<view class="filter-row">
				<view class="gf-btn gf-btn-ghost small-btn" @click="moreFilter = !moreFilter">{{ moreFilter ? '收起筛选 ▲' : '更多筛选 ▼' }}</view>
				<view class="gf-btn gf-btn-ghost small-btn" @click="reset">重置</view>
				<text class="total-text">共 {{ total }} 条</text>
			</view>
			<view v-if="moreFilter" class="filter-more">
				<view class="gf-field">
					<text class="gf-label">方向</text>
					<picker mode="selector" :range="directionLabels" :value="directionIndex" @change="onDirectionPick">
						<view class="gf-input picker-val">{{ directionLabels[directionIndex] }}</view>
					</picker>
				</view>
				<view class="gf-field">
					<text class="gf-label">撤回</text>
					<picker mode="selector" :range="recalledLabels" :value="recalledIndex" @change="onRecalledPick">
						<view class="gf-input picker-val">{{ recalledLabels[recalledIndex] }}</view>
					</picker>
				</view>
				<view class="gf-field"><text class="gf-label">消息类型</text><input class="gf-input" v-model="form.msg_type" placeholder="如 text / image" placeholder-class="ph" /></view>
				<view class="gf-field"><text class="gf-label">意图/来源</text><input class="gf-input" v-model="form.intent" placeholder="如 admin-send% / coze%" placeholder-class="ph" /></view>
				<view class="gf-field"><text class="gf-label">客服账号</text><input class="gf-input" v-model="form.open_kfid" placeholder="open_kfid，__empty__ 查未识别" placeholder-class="ph" /></view>
				<view class="gf-field"><text class="gf-label">操作人</text><input class="gf-input" v-model="form.admin_name" placeholder="后台登录账号" placeholder-class="ph" /></view>
				<view class="gf-field"><text class="gf-label">开始时间</text><input class="gf-input" v-model="form.start_time" placeholder="YYYY-MM-DD HH:mm:ss" placeholder-class="ph" /></view>
				<view class="gf-field"><text class="gf-label">结束时间</text><input class="gf-input" v-model="form.end_time" placeholder="YYYY-MM-DD HH:mm:ss" placeholder-class="ph" /></view>
			</view>
		</view>

		<scroll-view scroll-y class="gf-scroll">
			<view class="gf-pad">
				<view v-for="w in warnings" :key="w" class="gf-notice"><text class="gf-notice-main">{{ w }}</text></view>
				<view v-if="loadError" class="gf-notice red">
					<text class="gf-notice-main">列表加载失败：{{ loadError }}</text>
					<text class="retry-link" @click="fetchData">重试</text>
				</view>

				<view v-if="loading && !items.length" class="gf-state"><text class="gf-state-text">加载中…</text></view>
				<view v-else-if="!items.length && !loadError" class="gf-state">
					<text class="gf-state-ico">🔍</text>
					<text class="gf-state-text">没有符合条件的消息</text>
					<view class="gf-btn gf-btn-ghost" @click="reset">清空筛选条件</view>
				</view>
				<view v-else>
					<!-- 排序条 -->
					<view class="sort-bar">
						<text class="sort-label">排序</text>
						<view class="sort-btn" :class="{ on: sort_by === 'created_at' }" @click="sortBy('created_at')">消息时间</view>
						<view class="sort-btn" :class="{ on: sort_by === 'id' }" @click="sortBy('id')">消息 ID</view>
						<view class="sort-btn" @click="toggleOrder">{{ sort_order === 'desc' ? '降序 ↓' : '升序 ↑' }}</view>
					</view>
					<view v-for="it in items" :key="it.id" class="gf-card msg-card" :class="{ highlight: highlightId === it.id }" @click="openDetail(it)">
						<view class="msg-top">
							<text class="msg-id">#{{ it.id }}</text>
							<text class="gf-tag" :class="it.direction == 1 ? 'gf-tag-gold' : 'gf-tag-green'">{{ directionLabel(it.direction) }}</text>
							<text v-if="it.recalled == 1" class="gf-tag gf-tag-red">已撤回</text>
							<text class="msg-time">{{ it.created_at }}</text>
						</view>
						<text class="msg-visitor">{{ it.nickname || shortId(it.external_userid) || '未知访客' }}</text>
						<text class="msg-preview">{{ it.preview || '-' }}</text>
						<view class="msg-foot">
							<text v-if="it.msg_type" class="gf-tag gf-tag-gray">{{ it.msg_type }}</text>
							<text v-if="it.intent" class="gf-tag gf-tag-ink">{{ it.intent }}</text>
							<text v-if="it.open_kfid_label" class="gf-tag gf-tag-gray">{{ it.open_kfid_label }}</text>
							<text v-if="it.admin_name" class="msg-admin">{{ it.admin_name }}</text>
						</view>
					</view>
					<!-- 分页 -->
					<view class="pager">
						<view class="pager-btn" :class="{ disabled: page <= 1 }" @click="changePage(page - 1)">上一页</view>
						<text class="pager-text">{{ page }} / {{ totalPages }}</text>
						<view class="pager-btn" :class="{ disabled: page * pageSize >= total }" @click="changePage(page + 1)">下一页</view>
					</view>
					<!-- 全量操作 -->
					<view class="bulk-bar">
						<view class="gf-btn gf-btn-ghost" @click="exportJsonl">导出对话</view>
						<view class="gf-btn gf-btn-primary" @click="handleAnalysis">整体分析</view>
					</view>
				</view>
			</view>
		</scroll-view>

		<!-- 详情弹层 -->
		<view v-if="detailVisible" class="gf-mask" @click="detailVisible = false">
			<view class="gf-sheet sheet-wide" @click.stop>
				<view class="gf-sheet-hd"><text>消息详情</text><text class="gf-sheet-x" @click="detailVisible = false">✕</text></view>
				<scroll-view scroll-y class="gf-sheet-bd">
					<view v-for="row in detailRows" :key="row.label" class="detail-row">
						<text class="detail-label">{{ row.label }}</text>
						<text class="detail-value">{{ row.value || '-' }}</text>
					</view>
					<view class="detail-block">
						<text class="gf-label">消息原文</text>
						<text class="detail-content">{{ current.content || '（无正文）' }}</text>
					</view>
				</scroll-view>
				<view class="gf-sheet-ft detail-ft">
					<view class="gf-btn gf-btn-ghost" @click="copyText(current.content)">复制原文</view>
					<view class="gf-btn gf-btn-ghost" @click="locateMessage(current)">定位</view>
					<view class="gf-btn gf-btn-primary" @click="filterByVisitor(current)">按此访客筛选</view>
				</view>
			</view>
		</view>

		<!-- 整体分析弹层 -->
		<view v-if="analysisVisible" class="gf-mask" @click="analysisVisible = false">
			<view class="gf-sheet sheet-wide" @click.stop>
				<view class="gf-sheet-hd"><text>整体分析</text><text class="gf-sheet-x" @click="analysisVisible = false">✕</text></view>
				<scroll-view scroll-y class="gf-sheet-bd">
					<view class="analysis-meta">
						<text class="gf-tag gf-tag-gold">{{ analysisGroups.length }} 位用户</text>
						<text class="gf-tag gf-tag-green">{{ analysisMessageCount }} 条消息</text>
						<view class="gf-btn gf-btn-ghost tiny-btn" @click="copyText(analysisRawJson)">复制 JSON</view>
						<view class="gf-btn gf-btn-primary tiny-btn" :class="{ disabled: aiAnalyzing || !analysisGroups.length }" @click="handleAiAnalysis">
							{{ aiAnalyzing ? '分析中…' : 'AI 分析' }}
						</view>
					</view>
					<view v-for="w in analysisWarnings" :key="w" class="gf-notice"><text class="gf-notice-main">{{ w }}</text></view>
					<view v-if="aiAnalyzing" class="gf-state"><text class="gf-state-text">AI 分析中，工作流通常需要 10~60 秒，请勿关闭…</text></view>
					<view v-if="aiError" class="gf-notice red"><text class="gf-notice-main">{{ aiError }}</text></view>
					<view v-if="aiResult" class="ai-result">
						<view class="ai-result-hd">
							<text class="gf-label">AI 分析结果</text>
							<text class="ai-meta">{{ aiMeta }}</text>
							<view class="gf-btn gf-btn-ghost tiny-btn" @click="copyText(aiResult)">复制结果</view>
						</view>
						<text class="ai-content">{{ aiResult }}</text>
						<text v-if="aiDebugUrl" class="ai-debug" @click="copyText(aiDebugUrl)">调试页：{{ aiDebugUrl }}（点击复制）</text>
					</view>
					<view v-if="!analysisGroups.length" class="gf-state"><text class="gf-state-text">当前筛选条件下没有对话数据</text></view>
					<view v-for="g in analysisGroups" :key="g.name" class="analysis-group">
						<text class="group-title">{{ g.name }}（{{ g.rounds.length }} 轮对话）</text>
						<view v-for="(r, ix) in g.rounds" :key="ix" class="round">
							<view v-if="r.user" class="bubble left"><text>{{ r.user }}</text></view>
							<view v-if="r.assitant" class="bubble right"><text>{{ r.assitant }}</text></view>
						</view>
					</view>
				</scroll-view>
			</view>
		</view>
	</view>
	</page-shell>
</template>

<script>
	import { getMessageList, getMessageAnalysis, analyzeMessagesAI } from '@/api/wxkf'
	import { backToEntry } from '@/utils/auth'

	function emptyForm() {
		return {
			visitor: '', keyword: '', direction: 0, msg_type: '', intent: '',
			open_kfid: '', admin_name: '', start_time: '', end_time: '', recalled: -1
		}
	}
	function pad(n) { return String(n).padStart(2, '0') }
	function fmtTime(d) {
		return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
			' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds())
	}
	function parseTime(s) {
		if (!s) return null
		const d = new Date(String(s).replace(/-/g, '/'))
		return isNaN(d.getTime()) ? null : d
	}

	export default {
		data() {
			return {
				form: emptyForm(),
				moreFilter: false,
				directionLabels: ['全部', '访客发来', '系统/AI 回复'],
				recalledLabels: ['全部', '未撤回', '已撤回'],
				items: [],
				total: 0,
				page: 1,
				pageSize: 20,
				sort_by: 'created_at',
				sort_order: 'desc',
				loading: false,
				loadError: '',
				warnings: [],
				highlightId: 0,
				detailVisible: false,
				current: {},
				analysisVisible: false,
				analysisGroups: [],
				analysisMessageCount: 0,
				analysisRawJson: '',
				analysisWarnings: [],
				aiAnalyzing: false,
				aiResult: '',
				aiMeta: '',
				aiError: '',
				aiDebugUrl: ''
			}
		},
		computed: {
			totalPages() { return Math.max(1, Math.ceil(this.total / this.pageSize)) },
			directionIndex() { return Number(this.form.direction) || 0 },
			recalledIndex() { return Number(this.form.recalled) === 1 ? 2 : Number(this.form.recalled) === 0 ? 1 : 0 },
			detailRows() {
				const c = this.current || {}
				return [
					{ label: '消息 ID', value: c.id },
					{ label: '消息时间', value: c.created_at },
					{ label: '方向', value: this.directionLabel(c.direction) },
					{ label: '访客', value: (c.nickname || '未知访客') + ' / ' + (c.external_userid || '-') },
					{ label: 'union_id', value: c.union_id },
					{ label: '客服账号', value: (c.open_kfid_label || '-') + ' / ' + (c.open_kfid || '-') },
					{ label: '消息类型', value: c.msg_type },
					{ label: '意图/来源', value: c.intent },
					{ label: '操作人', value: (c.admin_name || '-') + (c.admin_id ? ' (ID ' + c.admin_id + ')' : '') },
					{ label: '撤回状态', value: c.recalled == 1 ? '已撤回' : '未撤回' },
					{ label: 'msgid', value: c.msgid },
					{ label: 'reply_to_id', value: c.reply_to_id || 0 },
					{ label: 'trace_id', value: c.trace_id },
					{ label: 'media_path', value: c.media_path }
				]
			}
		},
		onLoad() { this.fetchData() },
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
			directionLabel(d) { return Number(d) === 1 ? '访客发来' : Number(d) === 2 ? '系统/AI 回复' : '未知(' + d + ')' },
			onDirectionPick(e) { this.form.direction = Number(e.detail.value) },
			onRecalledPick(e) { this.form.recalled = [ -1, 0, 1 ][Number(e.detail.value)] },
			/** 三个接口共用的筛选参数；recalled 始终传，其余空值转 undefined */
			filterParams() {
				const f = this.form
				const p = {
					visitor: (f.visitor || '').trim() || undefined,
					keyword: (f.keyword || '').trim() || undefined,
					direction: Number(f.direction) || 0,
					msg_type: (f.msg_type || '').trim() || undefined,
					intent: (f.intent || '').trim() || undefined,
					open_kfid: (f.open_kfid || '').trim() || undefined,
					admin_name: (f.admin_name || '').trim() || undefined,
					start_time: (f.start_time || '').trim() || undefined,
					end_time: (f.end_time || '').trim() || undefined,
					recalled: Number(f.recalled)
				}
				return p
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
				if (f.start_time && f.end_time) {
					const a = parseTime(f.start_time), b = parseTime(f.end_time)
					if (a && b && a.getTime() > b.getTime()) {
						uni.showToast({ title: '开始时间不能晚于结束时间', icon: 'none' })
						return false
					}
				}
				return true
			},
			async fetchData() {
				if (!this.validateRange()) return
				this.loading = true
				this.loadError = ''
				try {
					const d = await getMessageList(Object.assign({}, this.filterParams(), {
						page: this.page, pageSize: this.pageSize,
						sort_by: this.sort_by, sort_order: this.sort_order,
						with_options: 1
					}))
					this.items = (d && d.items) || []
					this.total = Number(d && d.total) || 0
					this.warnings = (d && d.warnings) || []
				} catch (e) {
					this.items = []
					this.total = 0
					this.warnings = []
					this.loadError = (e && e.message) || '接口请求失败'
				} finally {
					this.loading = false
				}
			},
			handleSearch() { this.page = 1; this.highlightId = 0; this.fetchData() },
			reset() {
				this.form = emptyForm()
				this.page = 1
				this.sort_by = 'created_at'
				this.sort_order = 'desc'
				this.highlightId = 0
				this.fetchData()
			},
			sortBy(field) {
				if (this.sort_by === field) { this.sort_order = this.sort_order === 'desc' ? 'asc' : 'desc' }
				else { this.sort_by = field; this.sort_order = 'desc' }
				this.page = 1
				this.fetchData()
			},
			toggleOrder() {
				this.sort_order = this.sort_order === 'desc' ? 'asc' : 'desc'
				this.page = 1
				this.fetchData()
			},
			changePage(p) {
				const max = Math.max(1, Math.ceil(this.total / this.pageSize))
				if (p < 1 || p > max || p === this.page) return
				this.page = p
				this.fetchData()
			},
			// ---- 详情 / 定位 / 按访客筛选 ----
			openDetail(it) { this.current = it; this.detailVisible = true },
			filterByVisitor(it) {
				const ext = it && it.external_userid
				if (!ext) { uni.showToast({ title: '该消息没有 external_userid，无法按访客筛选', icon: 'none' }); return }
				this.form.visitor = ext
				this.detailVisible = false
				this.page = 1
				this.highlightId = 0
				this.fetchData()
				uni.showToast({ title: '已按该访客筛选', icon: 'none' })
			},
			locateMessage(it) {
				const t = parseTime(it && it.created_at)
				if (!t) { this.filterByVisitor(it); return }
				const start = new Date(t.getTime() - 5 * 60 * 1000)
				const end = new Date(t.getTime() + 5 * 60 * 1000)
				this.form.start_time = fmtTime(start)
				this.form.end_time = fmtTime(end)
				this.form.visitor = (it && it.external_userid) || ''
				this.highlightId = it.id
				this.page = 1
				this.detailVisible = false
				this.fetchData()
				uni.showToast({ title: '已按访客 + 时间范围定位', icon: 'none' })
			},
			// ---- 整体分析 ----
			async handleAnalysis() {
				if (!this.validateRange()) return
				try {
					const d = await getMessageAnalysis(this.filterParams())
					const convs = (d && d.conversations) || []
					this.analysisGroups = convs.map((obj) => {
						const name = Object.keys(obj || {})[0] || '未知访客'
						return { name, rounds: obj[name] || [] }
					})
					this.analysisMessageCount = Number(d && d.message_count) || 0
					this.analysisWarnings = (d && d.warnings) || []
					this.analysisRawJson = JSON.stringify(convs, null, 2)
					this.aiResult = ''
					this.aiError = ''
					this.analysisVisible = true
					if (!this.analysisGroups.length) uni.showToast({ title: '当前筛选条件下没有对话数据', icon: 'none' })
				} catch (e) {
					uni.showToast({ title: '整体分析失败：' + ((e && e.message) || '未知错误'), icon: 'none' })
				}
			},
			async handleAiAnalysis() {
				if (this.aiAnalyzing || !this.analysisGroups.length) return
				this.aiAnalyzing = true
				this.aiResult = ''
				this.aiError = ''
				this.aiDebugUrl = ''
				try {
					const d = await analyzeMessagesAI(this.filterParams())
					this.aiResult = String((d && d.analysis) || '')
					this.aiDebugUrl = (d && d.debug_url) || ''
					const meta = ((d && d.round_count) || 0) + ' 轮对话 / ' + ((d && d.message_count) || 0) + ' 条消息'
					this.aiMeta = meta + (d && d.truncated ? '（已截取最近轮次）' : '')
					if (!this.aiResult) this.aiError = 'AI 分析执行完毕但未返回有效内容，请检查工作流结束节点 output 配置'
				} catch (e) {
					this.aiError = 'AI 分析失败：' + ((e && e.message) || '未知错误')
				} finally {
					this.aiAnalyzing = false
				}
			},
			// ---- 导出对话 JSONL（uni 端降级为复制到剪贴板） ----
			async exportJsonl() {
				try {
					const first = await getMessageList(Object.assign({}, this.filterParams(), {
						page: 1, pageSize: 100, sort_by: this.sort_by, sort_order: this.sort_order
					}))
					const total = Number(first && first.total) || 0
					let items = (first && first.items) || []
					for (let p = 2; p <= Math.ceil(total / 100); p++) {
						const d = await getMessageList(Object.assign({}, this.filterParams(), {
							page: p, pageSize: 100, sort_by: this.sort_by, sort_order: this.sort_order
						}))
						items = items.concat((d && d.items) || [])
					}
					if (!items.length) { uni.showToast({ title: '没有可导出的数据，请先调整筛选条件', icon: 'none' }); return }
					// 与后台导出同口径：访客消息 + 每条回复各成一行；无回复的访客消息 assistant 为空；孤儿回复 user 为空
					const byId = {}
					items.forEach((it) => { byId[it.id] = it })
					const repliesByParent = {}
					items.forEach((it) => {
						const pid = Number(it.reply_to_id) || 0
						if (pid && byId[pid] && Number(byId[pid].direction) === 1) {
							if (!repliesByParent[pid]) repliesByParent[pid] = []
							repliesByParent[pid].push(it)
						}
					})
					const lines = []
					items.forEach((it) => {
						if (Number(it.direction) !== 1) return
						const replies = repliesByParent[it.id] || []
						const user = String(it.content || '').trim()
						if (replies.length) {
							replies.forEach((r) => lines.push(JSON.stringify({
								user,
								assistant: String(r.content || '').trim(),
								time: r.created_at || it.created_at || ''
							})))
						} else {
							lines.push(JSON.stringify({ user, assistant: '', time: it.created_at || '' }))
						}
					})
					items.forEach((it) => {
						const pid = Number(it.reply_to_id) || 0
						if (Number(it.direction) !== 1 && (!pid || !byId[pid])) {
							lines.push(JSON.stringify({
								user: '', assistant: String(it.content || '').trim(), time: it.created_at || ''
							}))
						}
					})
					const text = lines.join('\n')
					uni.setClipboardData({
						data: text,
						success: () => uni.showToast({ title: '已复制 ' + items.length + ' 条对话到剪贴板', icon: 'none' }),
						fail: (err) => {
							uni.showToast({
								title: "" + err.errMsg,
								icon: "none"
							})
						}
					})
				} catch (e) {
					uni.showToast({ title: '导出失败：' + ((e && e.message) || '未知错误'), icon: 'none' })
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
	.search-btn { padding: 0 22rpx; height: 72rpx; line-height: 72rpx; font-size: 23rpx; }
	.small-btn { padding: 0 20rpx; height: 60rpx; line-height: 60rpx; font-size: 21rpx; }
	.disabled { opacity: 0.45; }
	.total-text { flex: 1; text-align: right; font-size: 21rpx; color: $gf-ink-3; }

	.filter-box { flex-shrink: 0; padding: 16rpx 24rpx; border-bottom: 1rpx solid $gf-line-soft; background: $gf-card; }
	.filter-row { display: flex; gap: 12rpx; align-items: center; margin-bottom: 12rpx; }
	.filter-row .gf-input { flex: 1; min-width: 0; height: 72rpx; padding: 0 16rpx; font-size: 23rpx; }
	.filter-more .gf-field { padding: 8rpx 0; }
	.filter-more .gf-input { height: 64rpx; padding: 0 16rpx; font-size: 22rpx; }
	.picker-val { line-height: 62rpx; }

	.sort-bar { display: flex; align-items: center; gap: 12rpx; margin-bottom: 16rpx; }
	.sort-label { font-size: 21rpx; color: $gf-ink-3; }
	.sort-btn { padding: 8rpx 16rpx; font-size: 20rpx; color: $gf-ink-2; border: 1rpx solid $gf-line; border-radius: 8rpx; }
	.sort-btn.on { color: #fdf6e6; background: $gf-cinnabar; border-color: $gf-gold; }
	.msg-card { margin-bottom: 14rpx; padding: 18rpx 20rpx; }
	.msg-card.highlight { border-color: $gf-cinnabar; box-shadow: 0 0 0 3rpx rgba(178, 58, 46, 0.2); }
	.msg-top { display: flex; align-items: center; gap: 10rpx; }
	.msg-id { font-size: 22rpx; font-weight: 700; color: $gf-cinnabar; }
	.msg-time { margin-left: auto; font-size: 19rpx; color: $gf-ink-3; }
	.msg-visitor { display: block; margin-top: 10rpx; font-size: 24rpx; color: $gf-ink; }
	.msg-preview { display: block; margin-top: 8rpx; font-size: 22rpx; line-height: 1.6; color: $gf-ink-2; word-break: break-all; }
	.msg-foot { display: flex; flex-wrap: wrap; gap: 10rpx; margin-top: 12rpx; align-items: center; }
	.msg-admin { margin-left: auto; font-size: 19rpx; color: $gf-ink-3; }

	.pager { display: flex; align-items: center; justify-content: center; gap: 20rpx; padding: 20rpx 0; }
	.pager-btn { padding: 12rpx 24rpx; font-size: 22rpx; color: $gf-cinnabar; border: 1rpx solid $gf-line; border-radius: 8rpx; }
	.pager-text { font-size: 22rpx; color: $gf-ink-2; }
	.bulk-bar { display: flex; gap: 16rpx; padding-bottom: 24rpx; }
	.bulk-bar .gf-btn { flex: 1; height: 72rpx; line-height: 72rpx; font-size: 23rpx; }
	.retry-link { color: $gf-cinnabar; font-size: 21rpx; text-decoration: underline; }

	.sheet-wide { width: calc(100% - 40rpx); max-height: 82vh; }	/* .gf-sheet-bd max-height 由 a11y.scss 全局兜底 */
	.detail-row { display: flex; gap: 16rpx; padding: 12rpx 0; border-bottom: 1rpx solid $gf-line-soft; }
	.detail-label { flex-shrink: 0; width: 170rpx; font-size: 21rpx; color: $gf-ink-3; }
	.detail-value { flex: 1; font-size: 22rpx; color: $gf-ink; word-break: break-all; }
	.detail-block { margin-top: 20rpx; }
	.detail-content { display: block; margin-top: 10rpx; padding: 16rpx; font-size: 24rpx; line-height: 1.7; color: $gf-ink; white-space: pre-wrap; word-break: break-all; background: rgba(58, 74, 82, 0.05); border-radius: 8rpx; }
	.detail-ft { flex-wrap: wrap; }
	.detail-ft .gf-btn { flex: 1; min-width: 170rpx; padding: 0 12rpx; font-size: 21rpx; }

	.analysis-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 12rpx; margin-bottom: 16rpx; }
	.tiny-btn { padding: 0 18rpx; height: 56rpx; line-height: 56rpx; font-size: 20rpx; }
	.analysis-group { margin-bottom: 24rpx; }
	.group-title { display: block; margin-bottom: 12rpx; font-size: 24rpx; font-weight: 700; color: $gf-ink; }
	.round { display: flex; flex-direction: column; gap: 8rpx; margin-bottom: 14rpx; }
	.bubble { max-width: 86%; padding: 14rpx 18rpx; font-size: 23rpx; line-height: 1.6; border-radius: 10rpx; white-space: pre-wrap; word-break: break-all; }
	.bubble.left { align-self: flex-start; background: rgba(58, 74, 82, 0.07); color: $gf-ink; }
	.bubble.right { align-self: flex-end; background: rgba(178, 58, 46, 0.09); color: $gf-ink; }
	.ai-result { margin: 16rpx 0; padding: 16rpx; border: 1rpx solid $gf-line; border-radius: 10rpx; }
	.ai-result-hd { display: flex; flex-wrap: wrap; align-items: center; gap: 10rpx; margin-bottom: 12rpx; }
	.ai-meta { flex: 1; font-size: 19rpx; color: $gf-ink-3; }
	.ai-content { display: block; font-size: 23rpx; line-height: 1.7; color: $gf-ink; white-space: pre-wrap; word-break: break-all; }
	.ai-debug { display: block; margin-top: 12rpx; font-size: 19rpx; color: $gf-indigo; word-break: break-all; }
</style>
