<!--
  客服人员年度趣味总结（每年 10 月 1 日至实时）· 海报落地页

  来源：xueyuan-uni/pages/year-end/index.uvue，本页仅 H5 场景可用（pages.json 中 #ifdef H5 注册）。

  URL 参数：
    ?admin_id=1&year=2026        指定客服与起始年份（工作台嵌入推荐）
    ?admin_id=0&year=2026        展示客服名单供选择
    ?name=张三                   按姓名快照匹配（admin_id=0 时）
    ?auto=1                      跳过开场封面，直接展示总结
  海报：纯 Canvas 2D 绘制（utils/kf-year-end-poster.js），含小程序码，可下载发朋友圈。
-->
<template>
	<view class="page-root">
		<!-- 开场封面 -->
		<view v-if="showCover" class="cover-mask">
			<view class="cover-inner">
				<text class="cover-spark">✦</text>
				<text class="cover-brand">鼎耀AI教育</text>
				<text class="cover-year">{{ year }} · 10月至今趣味回忆</text>
				<text class="cover-title">这一段日子</text>
				<text class="cover-title">都藏在对话框里</text>
				<text class="cover-desc">有深夜的守候，有反复的答疑</text>
				<text class="cover-desc">也有一句句「懂了，谢谢」</text>
				<view class="cover-btn" @click="openSummary">
					<text class="cover-btn-text">开启我的趣味回顾 →</text>
				</view>
				<text class="cover-foot">生成专属海报 · 分享给朋友</text>
			</view>
		</view>

		<!-- 主体内容 -->
		<view class="container">
			<view class="top-bar">
				<text class="top-brand">鼎耀AI教育</text>
				<text class="top-year">{{ s.year }} · 10月至今</text>
			</view>

			<view v-if="loading" class="state-box">
				<text class="state-text">正在翻开这段时间的对话记录…</text>
			</view>

			<view v-else-if="loadError.length > 0" class="state-box">
				<text class="state-text">{{ loadError }}</text>
				<view class="retry-btn" @click="load">
					<text class="retry-text">重新加载</text>
				</view>
			</view>

			<view v-else>
				<!-- 1. 年度称号 -->
				<view class="hero-card">
					<text class="hero-deco">✦</text>
					<text class="hero-eyebrow">{{ s.admin_name }} 的 {{ s.range_start }} - {{ s.range_end }} 关键词</text>
					<view class="hero-title-pill">
						<text class="hero-title-text">{{ s.hero_title }}</text>
					</view>
					<text class="hero-subtitle">{{ s.hero_subtitle }}</text>
					<view class="hero-quote">
						<text class="hero-quote-text">“ {{ s.quote }} ”</text>
					</view>
				</view>

				<!-- 2. 三个核心数字 -->
				<view class="stat-row">
					<view class="stat-card">
						<text class="stat-num">{{ formatNum(s.stats.replies) }}</text>
						<text class="stat-unit">条</text>
						<text class="stat-label">发出去的回复</text>
					</view>
					<view class="stat-card">
						<text class="stat-num">{{ formatNum(s.stats.visitors) }}</text>
						<text class="stat-unit">位</text>
						<text class="stat-label">接住过的伙伴</text>
					</view>
					<view class="stat-card">
						<text class="stat-num">{{ formatNum(s.stats.active_days) }}</text>
						<text class="stat-unit">天</text>
						<text class="stat-label">陪伴在线</text>
					</view>
				</view>

				<!-- 3. 月度节奏（10 月至今） -->
				<view class="card">
					<text class="card-title">这段时间的节奏</text>
					<text class="card-sub">每个月都在认真接话</text>
					<view class="bar-chart">
						<view v-for="(val, idx) in s.monthly" :key="idx" class="bar-col">
							<view class="bar-track">
								<view class="bar-fill" :style="'height:' + barHeight(val) + 'px'"></view>
							</view>
							<text class="bar-label">{{ s.month_labels[idx] }}</text>
						</view>
					</view>
				</view>

				<!-- 4. 趣味标签 -->
				<view class="tag-row">
					<view v-for="(tag, idx) in s.tags" :key="idx" class="tag-pill">
						<text class="tag-text"># {{ tag }}</text>
					</view>
				</view>

				<!-- 5. 趣味小彩蛋（不含考核指标） -->
				<view class="card">
					<text class="card-title">这段时间的小彩蛋</text>
					<view class="fun-list">
						<view class="fun-item">
							<text class="fun-emoji">📅</text>
							<view class="fun-body">
								<text class="fun-name">最忙的一天</text>
								<text class="fun-val">{{ s.stats.busiest_day || '—' }} · {{ s.stats.busiest_day_count }} 条回复</text>
							</view>
						</view>
						<view class="fun-item">
							<text class="fun-emoji">🕗</text>
							<view class="fun-body">
								<text class="fun-name">最有存在感的时刻</text>
								<text class="fun-val">{{ hourText(s.stats.busiest_hour) }} · {{ s.stats.busiest_hour_count }} 条回复</text>
							</view>
						</view>
						<view class="fun-item">
							<text class="fun-emoji">🌙</text>
							<view class="fun-body">
								<text class="fun-name">夜色里的消息</text>
								<text class="fun-val">{{ s.stats.night_replies }} 条 · 22:00 - 06:00</text>
							</view>
						</view>
						<view class="fun-item">
							<text class="fun-emoji">🤝</text>
							<view class="fun-body">
								<text class="fun-name">协作接力</text>
								<text class="fun-val">接棒 {{ s.stats.relay_in }} 次 · 交棒 {{ s.stats.relay_out }} 次</text>
							</view>
						</view>
					</view>
				</view>

				<!-- 6. 消息形式构成 -->
				<view v-if="s.msg_types.length > 0" class="card">
					<text class="card-title">我的表达DNA</text>
					<text class="card-sub">这段时间，你是这样和大家聊天的</text>
					<view v-for="(item, idx) in s.msg_types" :key="idx" class="mix-row">
						<text class="mix-name">{{ item.name }}</text>
						<view class="mix-track">
							<view class="mix-fill" :style="'width:' + pct(item.percent) + '%'"></view>
						</view>
						<text class="mix-pct">{{ pctText(item.percent) }}%</text>
					</view>
				</view>

				<!-- 7. 团队背景 -->
				<view v-if="s.stats.rank > 0" class="rank-card">
					<text class="rank-label">在伙伴们中间</text>
					<text class="rank-main">全队第 {{ s.stats.rank }} 位</text>
					<text class="rank-sub">和 {{ teamCount }} 位客服一起，这段时间共发出 {{ formatNum(s.stats.team_total) }} 条回复</text>
				</view>

				<!-- 8. 导流小程序 -->
				<view class="qr-card">
					<view class="qr-box">
						<image v-if="s.qrcode_data.length > 0" class="qr-img" :src="s.qrcode_data" mode="aspectFit"></image>
						<text v-else class="qr-placeholder">小程序码</text>
					</view>
					<view class="qr-info">
						<text class="qr-title">{{ s.qrcode_tip }}</text>
						<text class="qr-desc">看课程 · 领资料 · 找陪跑老师</text>
						<text class="qr-hint">微信扫一扫 / 长按识别</text>
					</view>
				</view>

				<text class="footnote">数据来自 {{ s.range_start }} 至 {{ s.range_end }} 客服对话 · 仅供趣味回顾</text>
			</view>

			<!-- 底部操作栏 -->
			<view class="bottom-bar">
				<view class="switch-btn" @click="openPicker">
					<text class="switch-text">换个客服</text>
				</view>
				<view class="poster-btn" @click="makePoster">
					<text class="poster-btn-text">{{ posterBusy ? '海报生成中…' : '生成海报 · 发朋友圈' }}</text>
				</view>
			</view>
		</view>

		<!-- 海报预览弹窗 -->
		<view v-if="showPoster" class="modal-mask" @click="showPoster = false"></view>
		<view v-if="showPoster" class="poster-modal">
			<text class="modal-title">专属趣味海报已生成</text>
			<text class="modal-tip">长按海报保存到相册，发朋友圈邀请朋友扫码进小程序</text>
			<image v-if="posterUrl.length > 0" class="poster-img" :src="posterUrl" mode="widthFix"></image>
			<view class="modal-actions">
				<view class="download-btn" @click="downloadPoster">
					<text class="download-text">保存海报图片</text>
				</view>
				<view class="close-btn" @click="showPoster = false">
					<text class="close-text">关闭</text>
				</view>
			</view>
		</view>

		<!-- 客服切换弹窗 -->
		<view v-if="showPicker" class="modal-mask" @click="showPicker = false"></view>
		<view v-if="showPicker" class="picker-modal">
			<text class="modal-title">看看伙伴的年度回忆</text>
			<view class="picker-list">
				<view v-for="(a, idx) in s.admins" :key="idx" class="picker-item" @click="pickAdmin(a.admin_id)">
					<text class="picker-name">{{ a.admin_name || ('客服 #' + a.admin_id) }}</text>
					<text class="picker-meta">{{ formatNum(a.replies) }} 条回复</text>
				</view>
			</view>
			<view class="close-btn" @click="showPicker = false">
				<text class="close-text">关闭</text>
			</view>
		</view>
	</view>
</template>

<script>
	import { getKfYearEndSummary } from '@/api/yearEnd'
	import { loginGateUrl } from '@/utils/auth'
	import renderKfYearEndPoster from '@/utils/kf-year-end-poster'

	function emptyStats() {
		return {
			replies: 0,
			visitors: 0,
			active_days: 0,
			night_replies: 0,
			first_day: '',
			last_day: '',
			busiest_day: '',
			busiest_day_count: 0,
			busiest_hour: 0,
			busiest_hour_count: 0,
			relay_in: 0,
			relay_out: 0,
			rank: 0,
			team_total: 0
		}
	}

	function emptySummary() {
		const y = new Date().getFullYear()
		return {
			year: y,
			range_start: y + '-10-01',
			range_end: '',
			month_labels: [],
			admin_id: 0,
			admin_name: '',
			has_data: false,
			hero_title: '',
			hero_subtitle: '',
			quote: '',
			tags: [],
			stats: emptyStats(),
			monthly: [],
			weekday_labels: [],
			weekday: [],
			msg_types: [],
			admins: [],
			qrcode_data: '',
			qrcode_tip: '长按识别小程序码 · 来 AI 短剧研习社'
		}
	}

	export default {
		data() {
			return {
				s: emptySummary(),
				loading: true,
				loadError: '',
				showCover: true,
				showPoster: false,
				showPicker: false,
				posterBusy: false,
				posterUrl: '',
				year: new Date().getFullYear(),
				reqAdminId: 0,
				reqName: ''
			}
		},
		computed: {
			teamCount() {
				return (this.s.admins || []).length
			},
			maxMonth() {
				let m = 1
				const list = this.s.monthly || []
				for (let i = 0; i < list.length; i++) {
					if (list[i] > m) m = list[i]
				}
				return m
			}
		},
		onLoad(options) {
			const opts = options || {}
			let aid = opts.admin_id || ''
			let yr = opts.year || ''
			let autoFlag = opts.auto || ''
			this.reqName = opts.name || ''

			// #ifdef H5
			// 兼容参数写在 hash 之前的写法：/?admin_id=1&year=2026#/pagesWeb/year-end/index
			const search = (typeof window !== 'undefined' && window.location && window.location.search) || ''
			if (search.length > 1) {
				const params = new URLSearchParams(search.substring(1))
				if (!aid) aid = params.get('admin_id') || ''
				if (!yr) yr = params.get('year') || ''
				if (!this.reqName) this.reqName = params.get('name') || ''
				if (!autoFlag) autoFlag = params.get('auto') || ''
			}
			// #endif

			this.reqAdminId = aid ? parseInt(aid, 10) : 0
			const parsedYear = yr ? parseInt(yr, 10) : 0
			if (parsedYear >= 2000 && parsedYear <= 2100) {
				this.year = parsedYear
			}
			if (autoFlag === '1') {
				this.showCover = false
			}
			this.load()
		},
		methods: {
			async load() {
				this.loading = true
				this.loadError = ''
				try {
					const data = await getKfYearEndSummary(this.reqAdminId, this.year, this.reqName)
					// 后端字段做空值兜底，避免模板里 .length / .xxx 取到 null
					if (!data.stats) data.stats = emptyStats()
					data.tags = data.tags || []
					data.monthly = data.monthly || []
					data.month_labels = data.month_labels || []
					data.msg_types = data.msg_types || []
					data.admins = data.admins || []
					data.qrcode_data = data.qrcode_data || ''
					this.s = data
					this.loading = false
					// 未指定客服时，默认展示名单第一位
					const first = (data.admins || [])[0]
					if (this.reqAdminId <= 0 && first && first.admin_id > 0 && data.admin_id <= 0) {
						this.reqAdminId = first.admin_id
						this.load()
					}
				} catch (e) {
					this.loading = false
					// 接口已要求登录：401 带 redirect 回登录门页，登录成功后自动回到本页
					if (e && e.code === 401) {
						uni.reLaunch({ url: loginGateUrl('/pagesWeb/year-end/index') })
						return
					}
					this.loadError = (e && e.message) || '总结加载失败'
				}
			},
			openSummary() {
				this.showCover = false
			},
			openPicker() {
				this.showPicker = true
			},
			pickAdmin(id) {
				this.showPicker = false
				this.reqAdminId = id
				this.reqName = ''
				this.showCover = false
				this.load()
			},
			formatNum(n) {
				const v = Number(n) || 0
				if (v >= 10000) {
					const w = Math.round(v / 1000) / 10
					return w + '万'
				}
				return String(v)
			},
			barHeight(val) {
				const v = Number(val) || 0
				const h = v > 0 ? Math.max(6, Math.round((v * 96) / this.maxMonth)) : 3
				return String(h)
			},
			pct(v) {
				const n = Number(v) || 0
				return String(n > 100 ? 100 : n)
			},
			pctText(v) {
				const n = Number(v) || 0
				return String(Math.round(n))
			},
			hourText(h) {
				const hr = Number(h) || 0
				const a = hr < 10 ? '0' + hr : String(hr)
				const b = hr + 1 < 10 ? '0' + (hr + 1) : String(hr + 1)
				return a + ':00 - ' + b + ':00'
			},
			makePoster() {
				if (this.posterBusy) return
				// #ifdef H5
				this.posterBusy = true
				renderKfYearEndPoster(this.s)
					.then((url) => {
						this.posterUrl = url
						this.posterBusy = false
						this.showPoster = true
					})
					.catch(() => {
						this.posterBusy = false
						uni.showToast({ title: '海报生成失败，请重试', icon: 'none' })
					})
				// #endif
				// #ifndef H5
				uni.showToast({ title: '请在浏览器端打开生成海报', icon: 'none' })
				// #endif
			},
			downloadPoster() {
				if (!this.posterUrl) return
				// #ifdef H5
				const a = document.createElement('a')
				a.href = this.posterUrl
				a.download =
					'鼎耀AI教育_' + (this.s.admin_name || '客服') + '_' + this.s.range_start + '至' + this.s.range_end + '趣味回忆.png'
				document.body.appendChild(a)
				a.click()
				document.body.removeChild(a)
				// #endif
				// #ifndef H5
				uni.showToast({ title: '请长按海报保存到相册', icon: 'none' })
				// #endif
			}
		}
	}
</script>

<style lang="scss" scoped>
	/* uvue 的 view 默认是 flex 纵向布局，uni-app 的 view 默认是 block。
	   下面为依赖 align-items / 多行文本堆叠的容器显式补齐 flex，保持与原页面一致的版式。 */
	.page-root {
		display: flex;
		flex-direction: column;
		min-height: 100vh;
		background: linear-gradient(180deg, #fff9f2 0%, #fde7db 55%, #f7d5c6 100%);
	}

	.cover-mask {
		position: fixed;
		left: 0;
		top: 0;
		right: 0;
		bottom: 0;
		z-index: 100;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 32px;
		background: linear-gradient(180deg, #fff9f2 0%, #fce1d3 60%, #f6ccbb 100%);
	}

	.cover-inner {
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 100%;
		max-width: 400px;
	}

	.cover-spark {
		color: #f3a258;
		font-size: 46px;
		line-height: 60px;
	}

	.cover-brand {
		margin-top: 12px;
		color: #8d6a62;
		font-size: 13px;
		letter-spacing: 4px;
	}

	.cover-year {
		margin-top: 22px;
		color: #e96a5b;
		font-size: 15px;
		font-weight: 700;
	}

	.cover-title {
		margin-top: 14px;
		color: #4a2e28;
		font-size: 34px;
		font-weight: 700;
		line-height: 48px;
		text-align: center;
	}

	.cover-desc {
		margin-top: 22px;
		color: #8d6a62;
		font-size: 14px;
		line-height: 26px;
		text-align: center;
	}

	.cover-btn {
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 44px;
		padding: 15px 34px;
		border-radius: 30px;
		background: linear-gradient(90deg, #f3a258 0%, #e96a5b 100%);
	}

	.cover-btn-text {
		color: #ffffff;
		font-size: 16px;
		font-weight: 700;
	}

	.cover-foot {
		margin-top: 18px;
		color: #a9867c;
		font-size: 12px;
	}

	.container {
		display: flex;
		flex-direction: column;
		width: 100%;
		max-width: 430px;
		margin: 0 auto;
		padding: 20px 16px 104px;
	}

	.top-bar {
		display: flex;
		flex-direction: row;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 18px;
	}

	.top-brand {
		color: #8d6a62;
		font-size: 13px;
		font-weight: 700;
	}

	.top-year {
		color: #e96a5b;
		font-size: 13px;
		font-weight: 700;
	}

	.state-box {
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 80px;
	}

	.state-text {
		color: #8d6a62;
		font-size: 15px;
		text-align: center;
	}

	.retry-btn {
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 20px;
		padding: 10px 24px;
		border-radius: 20px;
		background: #e96a5b;
	}

	.retry-text {
		color: #ffffff;
		font-size: 14px;
	}

	.hero-card {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 30px 20px 24px;
		border-radius: 22px;
		background: rgba(255, 255, 255, 0.72);
		border: 1px solid rgba(231, 198, 164, 0.8);
	}

	.hero-deco {
		position: absolute;
		top: 12px;
		right: 16px;
		color: #f3a258;
		font-size: 22px;
	}

	.hero-eyebrow {
		color: #8d6a62;
		font-size: 13px;
	}

	.hero-title-pill {
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 16px;
		padding: 10px 26px;
		border-radius: 24px;
		background: linear-gradient(90deg, #f3a258 0%, #e96a5b 100%);
	}

	.hero-title-text {
		color: #ffffff;
		font-size: 24px;
		font-weight: 700;
	}

	.hero-subtitle {
		margin-top: 18px;
		color: #4a2e28;
		font-size: 14px;
		line-height: 24px;
		text-align: center;
	}

	.hero-quote {
		margin-top: 14px;
		padding: 10px 16px;
		border-radius: 12px;
		background: #fff1e6;
	}

	.hero-quote-text {
		color: #d95547;
		font-size: 13px;
		line-height: 22px;
		text-align: center;
	}

	.stat-row {
		display: flex;
		flex-direction: row;
		margin-top: 14px;
	}

	.stat-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		flex: 1;
		padding: 16px 4px 14px;
		margin: 0 4px;
		border-radius: 18px;
		background: #ffffff;
	}

	.stat-num {
		color: #e96a5b;
		font-size: 26px;
		font-weight: 700;
	}

	.stat-unit {
		color: #8d6a62;
		font-size: 11px;
	}

	.stat-label {
		margin-top: 8px;
		color: #8d6a62;
		font-size: 11px;
	}

	.card {
		display: flex;
		flex-direction: column;
		margin-top: 14px;
		padding: 18px 16px;
		border-radius: 18px;
		background: #ffffff;
	}

	.card-title {
		color: #4a2e28;
		font-size: 16px;
		font-weight: 700;
	}

	.card-sub {
		margin-top: 4px;
		color: #a9867c;
		font-size: 11px;
	}

	.bar-chart {
		display: flex;
		flex-direction: row;
		align-items: flex-end;
		justify-content: space-between;
		margin-top: 18px;
	}

	.bar-col {
		display: flex;
		flex-direction: column;
		align-items: center;
		flex: 1;
	}

	.bar-track {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		width: 100%;
		height: 96px;
	}

	.bar-fill {
		width: 13px;
		border-radius: 6px;
		background: linear-gradient(180deg, #e96a5b 0%, #f3a258 100%);
	}

	.bar-label {
		margin-top: 8px;
		color: #a9867c;
		font-size: 10px;
	}

	.tag-row {
		display: flex;
		flex-direction: row;
		flex-wrap: wrap;
		margin-top: 14px;
	}

	.tag-pill {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 8px 14px;
		margin-right: 8px;
		margin-bottom: 8px;
		border-radius: 18px;
		background: rgba(255, 255, 255, 0.8);
		border: 1px solid #e7c6a4;
	}

	.tag-text {
		color: #d95547;
		font-size: 13px;
		font-weight: 700;
	}

	.fun-list {
		margin-top: 14px;
	}

	.fun-item {
		display: flex;
		flex-direction: row;
		align-items: center;
		padding: 10px 0;
		border-bottom: 1px solid #f7e9de;
	}

	.fun-emoji {
		width: 36px;
		font-size: 20px;
	}

	.fun-body {
		display: flex;
		flex-direction: column;
		flex: 1;
	}

	.fun-name {
		color: #4a2e28;
		font-size: 13px;
		font-weight: 700;
	}

	.fun-val {
		margin-top: 3px;
		color: #8d6a62;
		font-size: 12px;
	}

	.mix-row {
		display: flex;
		flex-direction: row;
		align-items: center;
		margin-top: 12px;
	}

	.mix-name {
		width: 48px;
		color: #4a2e28;
		font-size: 12px;
	}

	.mix-track {
		flex: 1;
		height: 9px;
		margin-right: 10px;
		border-radius: 5px;
		background: #f7e9de;
	}

	.mix-fill {
		height: 9px;
		border-radius: 5px;
		background: linear-gradient(90deg, #f3a258 0%, #e96a5b 100%);
	}

	.mix-pct {
		width: 36px;
		color: #8d6a62;
		font-size: 11px;
		text-align: right;
	}

	.rank-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 14px;
		padding: 18px 16px;
		border-radius: 18px;
		background: linear-gradient(135deg, #fff1e6 0%, #fde4d6 100%);
		border: 1px solid #e7c6a4;
	}

	.rank-label {
		color: #8d6a62;
		font-size: 12px;
	}

	.rank-main {
		margin-top: 6px;
		color: #d95547;
		font-size: 24px;
		font-weight: 700;
	}

	.rank-sub {
		margin-top: 6px;
		color: #8d6a62;
		font-size: 11px;
		text-align: center;
	}

	.qr-card {
		display: flex;
		flex-direction: row;
		align-items: center;
		margin-top: 14px;
		padding: 16px;
		border-radius: 18px;
		background: #ffffff;
	}

	.qr-box {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		width: 104px;
		height: 104px;
		border-radius: 10px;
		background: #fff1e6;
		border: 1px solid #e7c6a4;
	}

	.qr-img {
		width: 96px;
		height: 96px;
	}

	.qr-placeholder {
		color: #a9867c;
		font-size: 11px;
	}

	.qr-info {
		display: flex;
		flex-direction: column;
		flex: 1;
		margin-left: 14px;
	}

	.qr-title {
		color: #4a2e28;
		font-size: 15px;
		font-weight: 700;
		line-height: 22px;
	}

	.qr-desc {
		margin-top: 8px;
		color: #e96a5b;
		font-size: 12px;
	}

	.qr-hint {
		margin-top: 8px;
		color: #a9867c;
		font-size: 11px;
	}

	.footnote {
		margin-top: 18px;
		color: #a9867c;
		font-size: 10px;
		text-align: center;
	}

	.bottom-bar {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 90;
		display: flex;
		flex-direction: row;
		align-items: center;
		justify-content: center;
		padding: 12px 16px 18px;
		background: rgba(255, 249, 242, 0.95);
		border-top: 1px solid #f0d8c8;
	}

	.switch-btn {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 12px 16px;
		margin-right: 10px;
		border-radius: 24px;
		background: #fff1e6;
		border: 1px solid #e7c6a4;
	}

	.switch-text {
		color: #8d6a62;
		font-size: 13px;
	}

	.poster-btn {
		display: flex;
		flex-direction: column;
		align-items: center;
		flex: 1;
		padding: 13px 16px;
		border-radius: 24px;
		background: linear-gradient(90deg, #f3a258 0%, #e96a5b 100%);
	}

	.poster-btn-text {
		color: #ffffff;
		font-size: 15px;
		font-weight: 700;
	}

	.modal-mask {
		position: fixed;
		left: 0;
		top: 0;
		right: 0;
		bottom: 0;
		z-index: 200;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 20px;
		background: rgba(51, 30, 25, 0.72);
	}

	.poster-modal {
		position: fixed;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -50%);
		z-index: 210;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: calc(100% - 40px);
		max-width: 380px;
		max-height: 92vh;
		padding: 18px;
		border-radius: 20px;
		background: #fff9f2;
		overflow-y: auto;
	}

	.modal-title {
		color: #4a2e28;
		font-size: 17px;
		font-weight: 700;
	}

	.modal-tip {
		margin-top: 6px;
		color: #8d6a62;
		font-size: 11px;
		text-align: center;
	}

	.poster-img {
		margin-top: 12px;
		width: 100%;
		border-radius: 12px;
	}

	.modal-actions {
		display: flex;
		flex-direction: row;
		width: 100%;
		margin-top: 14px;
	}

	.download-btn {
		display: flex;
		flex-direction: column;
		align-items: center;
		flex: 1;
		padding: 12px;
		margin-right: 10px;
		border-radius: 22px;
		background: linear-gradient(90deg, #f3a258 0%, #e96a5b 100%);
	}

	.download-text {
		color: #ffffff;
		font-size: 14px;
		font-weight: 700;
	}

	.close-btn {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 12px 22px;
		border-radius: 22px;
		background: #fff1e6;
		border: 1px solid #e7c6a4;
	}

	.close-text {
		color: #8d6a62;
		font-size: 14px;
	}

	.picker-modal {
		position: fixed;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -50%);
		z-index: 210;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: calc(100% - 40px);
		max-width: 380px;
		padding: 18px;
		border-radius: 20px;
		background: #fff9f2;
	}

	.picker-list {
		width: 100%;
		max-height: 320px;
		margin-top: 14px;
		overflow-y: auto;
	}

	.picker-item {
		display: flex;
		flex-direction: row;
		align-items: center;
		justify-content: space-between;
		padding: 13px 12px;
		margin-bottom: 8px;
		border-radius: 12px;
		background: #ffffff;
	}

	.picker-name {
		color: #4a2e28;
		font-size: 14px;
		font-weight: 700;
	}

	.picker-meta {
		color: #8d6a62;
		font-size: 12px;
	}
</style>