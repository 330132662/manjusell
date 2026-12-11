<template>
	<page-shell>
		<view class="page gf-page article-page" :style="capsuleSafeStyle">
			<watermark-overlay />

			<!-- 顶部栏：正常占位（不浮动），正文 scroll-view 在其下方撑满剩余高度 -->
			<view class="article-topbar">
				<view class="gf-back" @click="goBack">‹</view>
				<text class="article-title">{{ article.title || '文章' }}</text>
				<view class="gf-btn gf-btn-ghost" @click="openDrawer">大纲</view>
			</view>

			<!-- 正文滚动容器：标题位置缓存都以它的内容区为基准 -->
			<scroll-view
				class="article-scroll"
				scroll-y
				scroll-with-animation
				:scroll-top="scrollTop"
				:throttle="false"
				@scroll="onScroll"
			>
				<view class="article-body">
					<view v-if="loading" class="article-state">
						<text class="article-state-text">加载中…</text>
					</view>

					<view v-else-if="loadError" class="article-state">
						<text class="article-state-text">{{ loadError }}</text>
						<view class="gf-btn gf-btn-ghost" @click="load">重新加载</view>
					</view>

					<view v-else-if="!html" class="article-state">
						<text class="article-state-text">这篇文章还没有正文</text>
					</view>

					<!-- 小程序端不用 v-html / rich-text，统一交给 mp-html 渲染。
					     use-anchor 必须开启：mp-html 默认会丢弃标签上的 id，开启后注入的标题 id 才会保留，
					     才能用选择器查到标题节点、做位置采集和锚点跳转。
					     selectable="force"：开启系统原生长按选择与复制；force 会同时让 mp-html 在
					     iOS 微信端给 text 节点强制加 user-select，避免 scroll-view 内长按无效。 -->
					<mp-html
						v-else
						ref="htmlRef"
						:content="html"
						:set-title="false"
						selectable="force"
						scroll-table
						use-anchor
						@load="onHtmlLoad"
						@ready="onHtmlReady"
						@play="onHtmlResize"
						@error="onHtmlResize"
					/>
				</view>
			</scroll-view>

			<!-- 左侧大纲抽屉：通过 drawerRef.value.open()/close() 控制 -->
			<uni-drawer ref="drawerRef" mode="left" :width="drawerWidth" @change="onDrawerChange">
				<view class="toc-panel">
					<view class="toc-panel-hd">
						<text class="toc-panel-title">目录</text>
						<text class="toc-panel-count">{{ headings.length }} 节</text>
					</view>
					<!-- @touchmove.stop：阻止滚动事件冒泡到抽屉根节点的 touchmove 拦截，否则列表滚不动 -->
					<scroll-view class="toc-scroll" scroll-y :scroll-top="tocScrollTop" @touchmove.stop>
						<toc-tree
							ref="tocTreeRef"
							:tree="tocTree"
							:active-id="activeId"
							@select="onTocSelect"
						/>
					</scroll-view>
				</view>
			</uni-drawer>
		</view>
	</page-shell>
</template>

<script setup>
/**
 * 文章查看页：左侧抽屉大纲 + 正文滚动联动（对标飞书移动端阅读习惯）
 *
 * 数据流：
 *   onLoad        调 /admin/article/detail 取 title + content
 *   buildArticleToc(content)  渲染前给 h1~h3 注入稳定 id，同时得到大纲（见 utils/article-toc.js）
 *   mp-html load  DOM 结构就绪 → recomputeOffsets() 采集一次标题位置
 *   mp-html ready  图片全部加载完 → 再采集一次，修正图片撑开后造成的标题位置偏移
 *   mp-html play/error          视频/音频等异步媒体改变高度 → 再采集一次
 *   scroll-view @scroll         节流 100ms，只读缓存的 offsets 算激活章节，不查 DOM
 *
 * 位置口径：统一以 mp-html 的根节点（._root）为基准测两次相对位置，不去量滚动容器。
 *   rel = 标题 rect.top - 根节点 rect.top          标题距正文顶部的距离（与滚动无关，跳转用）
 *   top = 根节点内容坐标 + rel                      标题在滚动内容里的坐标（滚动联动高亮用）
 *   根节点内容坐标 = 根节点 rect.top + 当前 scrollTop（视口位置随滚动变，相加即常量）
 * 点击大纲：scrollTop = 当前 scrollTop + rel - jumpOffset()，把标题滚到正文顶部略下方。
 *
 * 为什么不用滚动容器的 rect：正文是裹在 page-shell 自定义组件里的，
 * 页面级 createSelectorQuery 只能选页面自身的节点，选不到任何自定义组件内部的节点
 * （微信「SelectQuery 隔离」），量出来是 null，位置缓存全空 → 点大纲纹丝不动。
 * 所以查询作用域必须 .in() 收敛到 mp-html 组件内，这也正是 mp-html 自己做锚点跳转的写法。
 */
import { ref, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { onLoad, onBackPress } from '@dcloudio/uni-app'
import { getArticleDetail } from '@/api/article'
import { buildArticleToc, buildTocTree, findActiveIndex } from '@/utils/article-toc'
import { goBack } from '@/utils/nav'
import TocTree from '@/components/toc-tree/toc-tree.vue'
import MpHtml from '@/uni_modules/mp-html/components/mp-html/mp-html.vue'

/** 滚动事件节流间隔（毫秒） */
const SCROLL_THROTTLE_MS = 100
/** 点击大纲跳转后，标题上方预留的空白（rpx），与正文卡片的呼吸间距一致 */
const JUMP_OFFSET_RPX = 16
/** 高亮判定容差（rpx）：标题接近滚动区顶部即算激活，抵消一点点视觉余量 */
const ACTIVE_THRESHOLD_RPX = 40
/** 大纲抽屉宽度 = 屏幕宽度 × 该比例，不超过 DRAWER_WIDTH_MAX_PX */
const DRAWER_WIDTH_RATIO = 0.8
const DRAWER_WIDTH_MAX_PX = 340
/** 大纲列表定位到激活章节时，激活项上方预留的空白（rpx） */
const TOC_SCROLL_LEAD_RPX = 32

/** mp-html 根节点选择器：正文所有节点都在它下面，作为测量基准 */
const ROOT_SEL = '._root'

/**
 * 标题节点选择器策略（运行时逐个试，命中后固定，避免每次点击都试一遍）：
 *   0 普通后代选择器：mp-html 在微信端的 node 组件开了 virtualHost，子节点直接挂在父节点树上，
 *     不存在自定义组件边界，普通后代选择器能选中（也适配 H5/App 的 DOM）；
 *   1 跨组件选择器：结构和上面相反时（节点确实在自己的自定义组件里）才用；
 *   2 兜底：组件作用域内直接按 id 选。
 */
const SEL_STRATEGIES = [
	(id) => `${ROOT_SEL} #${id}`,
	(id) => `${ROOT_SEL} >>> #${id}`,
	(id) => `#${id}`
]
let selStrategy = 0

const article = ref({})
const html = ref('')
const loading = ref(true)
const loadError = ref('')
const headings = ref([])
const tocTree = ref([])
const activeId = ref('')
const scrollTop = ref(0)
const tocScrollTop = ref(0)

const drawerRef = ref(null)
const htmlRef = ref(null)
const tocTreeRef = ref(null)
const drawerOpen = ref(false)

const articleId = ref('')

// ---------- 非响应式缓存（不进模板，避免小程序 setData 开销） ----------
let offsets = [] // 标题位置缓存 [{ id, top }]，按正文顺序
let currentScrollTop = 0
let scrollTimer = null
let lastTocScrollTop = -1
let measureSeq = 0

/** 抽屉宽度：uni-drawer 的 width 是 Number 类型的 px 值（组件内部拼成 'px'），按屏幕宽度换算 */
function calcDrawerWidth() {
	let windowWidth = 375
	try {
		windowWidth = (uni.getSystemInfoSync() || {}).windowWidth || 375
	} catch (e) {}
	return Math.min(DRAWER_WIDTH_MAX_PX, Math.round(windowWidth * DRAWER_WIDTH_RATIO))
}
const drawerWidth = ref(calcDrawerWidth())

/** rpx → px；个别环境不支持时按 1rpx≈0.5px 兜底（只影响几个像素的余量） */
function rpx(n) {
	try {
		return uni.upx2px(n)
	} catch (e) {
		return Math.round(n / 2)
	}
}

function jumpOffset() {
	return rpx(JUMP_OFFSET_RPX)
}

function activeThreshold() {
	return rpx(ACTIVE_THRESHOLD_RPX)
}

// ===================== 加载 =====================
async function load() {
	offsets = []
	if (!articleId.value) {
		loading.value = false
		loadError.value = '缺少文章参数，请从文章列表重新进入'
		return
	}
	loading.value = true
	loadError.value = ''
	try {
		const data = await getArticleDetail(articleId.value)
		const built = buildArticleToc(data && data.content)
		article.value = data || {}
		html.value = built.content
		headings.value = built.headings
		tocTree.value = buildTocTree(built.headings)
		activeId.value = ''
	} catch (e) {
		article.value = {}
		html.value = ''
		headings.value = []
		tocTree.value = []
		loadError.value = (e && e.message) || '文章加载失败'
	} finally {
		loading.value = false
	}
}

// ===================== 标题位置采集 =====================
/**
 * 正文测量专用选择器：作用域锁定在 mp-html 组件内。
 * 小程序端页面级选择器进不去自定义组件（正文裹在 page-shell 里），必须 .in(组件)；
 * 注意：.in() 要传 Vue 组件实例（uni-app 内部用它的 $scope 换算原生组件），不要提前取 $scope。
 * 标题节点用哪套选择器见下面 SEL_STRATEGIES（微信端 mp-html 的 node 组件是 virtualHost，
 * 普通后代选择器就能量到；换成跨组件写法反而选不中）。
 */
function createContentQuery() {
	const q = uni.createSelectorQuery()
	// #ifdef MP
	if (htmlRef.value) q.in(htmlRef.value)
	// #endif
	return q
}

/**
 * 一次 exec 量出「正文根节点 + 每个标题」的位置，保证所有 rect 在同一帧、同一坐标系里，
 * 不单独去量滚动容器（量滚动容器要跨 page-shell 边界，正是选不到节点的根源）。
 */
function queryRectsBy(build) {
	return new Promise((resolve) => {
		const q = createContentQuery()
		q.select(ROOT_SEL).boundingClientRect()
		headings.value.forEach((h) => {
			q.select(build(h.id)).boundingClientRect()
		})
		q.exec((res) => resolve(res || []))
	})
}

/**
 * 标题节点没带 id 时的兜底：mp-html 给块级节点打了 `_h1/_h2/_h3` 类名，按文档顺序批量取，
 * 数量与标题数完全一致才采用（否则无法对号，宁可放弃）。
 */
function queryRectsByClass() {
	return new Promise((resolve) => {
		const q = createContentQuery()
		q.select(ROOT_SEL).boundingClientRect()
		q.selectAll(`${ROOT_SEL} ._h1, ${ROOT_SEL} ._h2, ${ROOT_SEL} ._h3`).boundingClientRect()
		q.exec((res) => {
			const root = res && res[0]
			const list = (res && res[1]) || []
			if (!root || list.length !== headings.value.length) {
				console.warn('[article] 兜底测量：_root 命中', !!root, '标题类名节点数', list.length, '标题数', headings.value.length)
			}
			resolve(root && list.length === headings.value.length ? [root].concat(list) : [])
		})
	})
}

/** 依次尝试各套选择器，根节点 + 至少一个标题都量到才算可用 */
async function measureRects() {
	const order = [selStrategy].concat(SEL_STRATEGIES.map((_, i) => i).filter((i) => i !== selStrategy))
	let rects = []
	for (let k = 0; k < order.length; k += 1) {
		const idx = order[k]
		rects = await (idx === 3 ? queryRectsByClass() : queryRectsBy(SEL_STRATEGIES[idx]))
		if (rects[0] && rects.slice(1).some(Boolean)) {
			if (idx !== selStrategy) {
				selStrategy = idx
				console.log('[article] 大纲测量改用方案', idx)
			}
			break
		}
	}
	return rects
}

/** 把一次测量结果换算成位置缓存 */
function applyMeasure(rects) {
	const root = rects[0]
	if (!root) {
		offsets = []
		console.warn('[article] 正文根节点没量到，大纲无法定位')
		return 0
	}
	// 根节点的「内容坐标」：视口位置 + 当前滚动距离（视口位置会随滚动变化，相加即常量）
	const base = root.top + currentScrollTop
	const list = []
	rects.slice(1).forEach((r, i) => {
		const h = headings.value[i]
		if (!r || !h) return
		const rel = r.top - root.top
		list.push({ id: h.id, rel, top: base + rel })
	})
	offsets = list
	if (list.length) computeActive(currentScrollTop)
	if (!list.length) console.warn('[article] 正文里没量到标题节点', headings.value.map((h) => h.id))
	return list.length
}

/**
 * 重新采集标题位置：mp-html 的 load / ready / play / error 之后调用。
 * 返回 Promise<命中数>，点击大纲时若缓存为空可先 await 它再跳转。
 */
function recomputeOffsets() {
	if (!headings.value.length || !htmlRef.value) {
		offsets = []
		return Promise.resolve(0)
	}
	const seq = ++measureSeq
	return measureRects()
		.then((rects) => {
			// 期间又有新的一次测量时丢弃本次结果，避免旧结果覆盖新布局
			if (seq !== measureSeq) return 0
			return applyMeasure(rects)
		})
		.catch(() => 0)
}

function onHtmlLoad() {
	nextTick(() => recomputeOffsets())
}
// 图片加载完毕：图片撑开后标题会下移，必须重新采集，否则高亮错位
function onHtmlReady() {
	nextTick(() => recomputeOffsets())
}
// 视频 / 音频播放或加载出错会改变正文高度，同样重算
function onHtmlResize() {
	nextTick(() => recomputeOffsets())
}

// ===================== 滚动联动 =====================
function onScroll(e) {
	currentScrollTop = (e && e.detail && e.detail.scrollTop) || 0
	if (scrollTimer) return
	scrollTimer = setTimeout(() => {
		scrollTimer = null
		computeActive(currentScrollTop)
	}, SCROLL_THROTTLE_MS)
}

/** 取 scrollTop + 容差之内最后一个标题作为激活章节 */
function computeActive(top) {
	const index = findActiveIndex(offsets, top, activeThreshold())
	const id = index < 0 ? '' : offsets[index].id
	if (id !== activeId.value) activeId.value = id
}

/**
 * scroll-top 绑定同一个值不会再触发滚动（哪怕用户已经手动滚开），
 * 因此与「当前绑定的值」相同时微调 1px 强制生效。
 */
function scrollToContent(top) {
	const target = Math.max(0, Math.round(top))
	scrollTop.value = target === Math.round(scrollTop.value) ? target + 1 : target
}

// ===================== 大纲抽屉 =====================
function openDrawer() {
	if (drawerRef.value) drawerRef.value.open()
}

function closeDrawer() {
	if (drawerRef.value) drawerRef.value.close()
}

function onDrawerChange(show) {
	drawerOpen.value = !!show
	if (show) scrollTocToActive()
}

/** 抽屉打开后把激活章节滚到可见位置（用测量出的 scroll-top，scroll-into-view 找不到子组件内的节点） */
function scrollTocToActive() {
	if (!tocTreeRef.value || !activeId.value) return
	nextTick(() => {
		uni.createSelectorQuery()
			.in(tocTreeRef.value)
			.select('.toc-item-active').boundingClientRect()
			.select('.toc-list').boundingClientRect()
			.exec((res) => {
				const item = res && res[0]
				const list = res && res[1]
				if (!item || !list) return
				const target = Math.max(0, Math.round(item.top - list.top - rpx(TOC_SCROLL_LEAD_RPX)))
				tocScrollTop.value = target === lastTocScrollTop ? target + 1 : target
				lastTocScrollTop = tocScrollTop.value
			})
	})
}

/** 点击大纲项：正文滚到对应标题并关闭抽屉 */
async function onTocSelect(id) {
	closeDrawer()

	// 位置缓存可能还没建立（正文仍在渲染）或已因图片加载而过期：
	// 先按当前布局重算一次，拿到对应标题的位置再跳转。
	let item = offsets.find((o) => o.id === id)
	if (!item) {
		await recomputeOffsets()
		item = offsets.find((o) => o.id === id)
	}
	// 图片仍在加载时标题位置还会变，等一拍再量一次
	if (!item) {
		await new Promise((r) => setTimeout(r, 300))
		await recomputeOffsets()
		item = offsets.find((o) => o.id === id)
	}

	if (item) {
		// rel 是标题距正文顶部的距离：落到「当前滚动位置 + rel」即可，不依赖滚动容器测量
		scrollToContent(currentScrollTop + item.rel - jumpOffset())
	} else {
		console.warn('[article] 大纲定位失败，未找到标题位置', id)
	}
	activeId.value = id
}

// ===================== 原生复制反馈 =====================
/**
 * 正文由 mp-html 的 selectable="force" 开启系统原生长按选择与复制。
 * H5 / App 端：用户点系统菜单「复制」或按 Ctrl+C 时，webview 会派发 copy 事件，
 * 这里据此给出「已复制」反馈；小程序端系统菜单完全由微信处理，JS 既拿不到选区
 * 也收不到复制事件，因此不做自定义反馈，复制内容由系统选区保证准确。
 *
 * 只在选区锚点落在正文容器内才提示，避免复制其它区域内容时误报。
 */
// #ifdef H5 || APP-PLUS
let copyToastTimer = null
function onNativeCopy() {
	try {
		const selection = typeof window.getSelection === 'function' ? window.getSelection() : null
		if (!selection || selection.isCollapsed) return
		if (!String(selection.toString() || '').trim()) return
		const root = htmlRef.value && (htmlRef.value.$el || htmlRef.value)
		if (!root || typeof root.contains !== 'function') return
		if (!selection.anchorNode || !root.contains(selection.anchorNode)) return
		if (copyToastTimer) clearTimeout(copyToastTimer)
		// 让一拍，避免 toast 抢在选中态消失前把选区清掉
		copyToastTimer = setTimeout(() => {
			copyToastTimer = null
			uni.showToast({ title: '已复制', icon: 'none', duration: 1500 })
		}, 0)
	} catch (e) {}
}
// #endif

// ===================== 生命周期 =====================
onMounted(() => {
	// #ifdef H5 || APP-PLUS
	if (typeof document !== 'undefined') document.addEventListener('copy', onNativeCopy)
	// #endif
})

onLoad((query) => {
	articleId.value = String((query && query.id) || '').trim()
	load()
})

// Android App 端物理返回键：抽屉打开时先关抽屉，不退出页面
onBackPress(() => {
	if (!drawerOpen.value) return false
	closeDrawer()
	return true
})

onBeforeUnmount(() => {
	if (scrollTimer) clearTimeout(scrollTimer)
	scrollTimer = null
	offsets = []
	// #ifdef H5 || APP-PLUS
	if (typeof document !== 'undefined') document.removeEventListener('copy', onNativeCopy)
	if (copyToastTimer) clearTimeout(copyToastTimer)
	copyToastTimer = null
	// #endif
})
</script>

<style lang="scss" scoped>
@import '../../styles/guofeng-vars.scss';

/* 页面整体：flex 纵向布局，顶栏 + 滚动区，不超出屏幕 */
.article-page {
	display: flex;
	flex-direction: column;
	height: 100vh;
	overflow: hidden;
}

/* ---------- 顶栏（普通占位，不参与正文滚动） ---------- */
.article-topbar {
	flex-shrink: 0;
	display: flex;
	align-items: center;
	gap: var(--gap-2);
	padding: var(--gap-2) 28rpx;
	/* 小程序胶囊避让：顶部让到胶囊下方，右侧让开胶囊按钮 */
	padding-top: var(--gf-capsule-safe, calc(52px + env(safe-area-inset-top)));
	padding-right: calc(var(--gf-capsule-right, 0px) + 28rpx);
	box-sizing: border-box;
	background: $gf-paper;
	border-bottom: 1rpx solid $gf-line-soft;
}

.article-title {
	flex: 1;
	min-width: 0;
	display: block;
	overflow: hidden;
	white-space: nowrap;
	text-overflow: ellipsis;
	font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', 'Songti SC', serif;
	font-size: var(--fs-title);
	font-weight: 700;
	color: $gf-ink;
}

/* ---------- 正文滚动区 ---------- */
/* flex:1 + min-height:0：在列向 flex 容器里拿到确定的剩余高度 */
.article-scroll {
	flex: 1;
	min-height: 0;
}

.article-body {
	min-height: 60vh;
	margin: 16rpx 24rpx 0;
	padding: 24rpx 28rpx calc(48rpx + env(safe-area-inset-bottom));
	box-sizing: border-box;
	background: $gf-card;
	border: 1rpx solid $gf-line;
	border-radius: 18rpx;
	color: $gf-ink;
	font-size: var(--fs-body);
	line-height: var(--lh-body);
}

.article-state {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: var(--gap-2);
	padding: var(--gap-3) 0;
}

.article-state-text {
	font-size: var(--fs-body);
	line-height: var(--lh-body);
	color: $gf-ink-3;
	text-align: center;
}

/* ---------- 大纲抽屉 ---------- */
/* 抽屉内容区由 uni-drawer 定位成上下撑满，这里的 100% 即为确定高度 */
.toc-panel {
	display: flex;
	flex-direction: column;
	height: 100%;
	box-sizing: border-box;
	padding-top: var(--gf-capsule-safe, calc(52px + env(safe-area-inset-top)));
	background: $gf-card;
}

.toc-panel-hd {
	flex-shrink: 0;
	display: flex;
	align-items: baseline;
	gap: var(--gap-1);
	padding: var(--gap-2) var(--gap-3);
	border-bottom: 1rpx solid $gf-line-soft;
}

.toc-panel-title {
	font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', 'Songti SC', serif;
	font-size: var(--fs-title);
	font-weight: 700;
	letter-spacing: 2rpx;
	color: $gf-ink;
}

.toc-panel-count {
	font-size: var(--fs-caption);
	color: $gf-ink-3;
}

/* flex:1 + height:0：在列向 flex 容器里拿到确定剩余高度，scroll-view 才能滚动 */
.toc-scroll {
	flex: 1;
	height: 0;
}
</style>
