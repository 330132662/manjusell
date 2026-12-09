<template>
	<page-shell>
		<view class="page gf-page article-page" :style="capsuleSafeStyle">
			<watermark-overlay />

			<!-- 顶部栏：固定悬浮在正文上方。返回 + 文章标题 + 大纲入口 -->
			<view class="article-topbar">
				<view class="gf-back" @click="goBack">‹</view>
				<text class="article-title">{{ article.title || '文章' }}</text>
				<view class="gf-btn gf-btn-ghost" @click="openDrawer">大纲</view>
			</view>

			<!-- 正文滚动容器：高度写死 100vh，标题位置缓存都以它为基准 -->
			<scroll-view
				class="article-scroll"
				scroll-y
				scroll-with-animation
				:scroll-top="scrollTop"
				:throttle="false"
				@scroll="onScroll"
			>
				<view class="article-body" :style="bodyStyle">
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
					     才能用选择器查到标题节点、和锚点跳转。 -->
					<mp-html
						v-else
						ref="htmlRef"
						:content="html"
						:set-title="false"
						selectable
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
 * 位置口径：offsets[i].top = 标题距「正文内容顶部」的距离（与滚动无关）。
 *   标题 rect.top - 滚动容器 rect.top + 当前 scrollTop
 * 点击大纲：scrollTop = top - headerOffset()，headerOffset 取固定顶栏的实际高度（页面就绪后测量）。
 */
import { ref, computed, nextTick, onBeforeUnmount } from 'vue'
import { onLoad, onReady, onBackPress } from '@dcloudio/uni-app'
import { getArticleDetail } from '@/api/article'
import { buildArticleToc, buildTocTree, findActiveIndex } from '@/utils/article-toc'
import { goBack } from '@/utils/nav'
import TocTree from '@/components/toc-tree/toc-tree.vue'
import MpHtml from '@/uni_modules/mp-html/components/mp-html/mp-html.vue'

/** 滚动事件节流间隔（毫秒） */
const SCROLL_THROTTLE_MS = 100
/** 正文卡片内边距（rpx），与样式 .article-body 的左右内边距一致；跳转时标题上方留同样的空白 */
const CARD_PADDING_RPX = 28
/** 大纲抽屉宽度 = 屏幕宽度 × 该比例，不超过 DRAWER_WIDTH_MAX_PX */
const DRAWER_WIDTH_RATIO = 0.8
const DRAWER_WIDTH_MAX_PX = 340
/** 大纲列表定位到激活章节时，激活项上方预留的空白（rpx） */
const TOC_SCROLL_LEAD_RPX = 32

/** mp-html 根节点的选择器（组件内部固定为 ._root） */
const HTML_ROOT_SELECTOR = '._root'
/** 跨组件边界的选择器：微信/QQ/头条小程序用 >>>，其余端（H5/App）用后代选择器 */
let DEEP = ' '
// #ifdef MP-WEIXIN || MP-QQ || MP-TOUTIAO
DEEP = '>>>'
// #endif

const article = ref({})
const html = ref('')
const loading = ref(true)
const loadError = ref('')
const headings = ref([])
const tocTree = ref([])
const activeId = ref('')
const scrollTop = ref(0)
const tocScrollTop = ref(0)
const headerHeight = ref(0)

const drawerRef = ref(null)
const htmlRef = ref(null)
const tocTreeRef = ref(null)
const drawerOpen = ref(false)

const articleId = ref('')

// ---------- 非响应式缓存（不进模板，避免小程序 setData 开销） ----------
let offsets = [] // 标题位置缓存 [{ id, top }]，按正文顺序
let currentScrollTop = 0
let scrollTimer = null
let lastScrollTop = -1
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

/** 固定顶栏高度 + 卡片内边距：既是点击大纲的落点偏移，也是高亮判断的容差（抵消固定头部） */
function headerOffset() {
	return headerHeight.value + uni.upx2px(CARD_PADDING_RPX)
}

/** 正文顶部留白 = 顶栏高度 + 一格内边距，保证首行不被固定顶栏遮住 */
const bodyStyle = computed(() => ({ paddingTop: headerOffset() + 'px' }))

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
/** 页面就绪：量一次固定顶栏的真实高度（不写死头部偏移量） */
function measureHeader() {
	uni.createSelectorQuery().select('.article-topbar').boundingClientRect().exec((res) => {
		const rect = res && res[0]
		if (rect && rect.height) headerHeight.value = rect.height
	})
}

/** 滚动容器的位置与当前滚动距离 */
function queryScrollView() {
	return new Promise((resolve) => {
		uni.createSelectorQuery()
			.select('.article-scroll').scrollOffset()
			.select('.article-scroll').boundingClientRect()
			.exec((res) => resolve({ scrollTop: (res && res[0] && res[0].scrollTop) || 0, rect: res && res[1] }))
	})
}

/**
 * 批量采集所有标题的位置（一次 exec，不逐个查询）。
 * @param {Boolean} scoped true：限定在 mp-html 组件内查询；false：从页面范围查询（兜底）
 */
function queryHeadingRects(scoped) {
	return new Promise((resolve) => {
		let q = uni.createSelectorQuery()
		if (scoped) q = q.in(htmlRef.value)
		headings.value.forEach((h) => {
			q.select(`${HTML_ROOT_SELECTOR}${DEEP}#${h.id}`).boundingClientRect()
		})
		q.exec((res) => resolve(res || []))
	})
}

/** 把一次测量结果换算成内容坐标并写入缓存 */
function applyMeasure(scroll, rects) {
	if (!scroll.rect) {
		offsets = []
		return 0
	}
	const list = []
	rects.forEach((r, i) => {
		if (!r) return
		list.push({ id: headings.value[i].id, top: r.top - scroll.rect.top + scroll.scrollTop })
	})
	offsets = list
	if (list.length) computeActive(scroll.scrollTop)
	return list.length
}

/** 重新采集标题位置：mp-html 的 load / ready / play / error 之后调用 */
function recomputeOffsets() {
	if (!htmlRef.value || !headings.value.length) {
		offsets = []
		return
	}
	const seq = ++measureSeq
	const measure = (scoped) =>
		Promise.all([queryScrollView(), queryHeadingRects(scoped)]).then(([scroll, rects]) => {
			// 期间又有新的一次测量时丢弃本次结果，避免旧结果覆盖新布局
			if (seq !== measureSeq) return 0
			return applyMeasure(scroll, rects)
		})
	measure(true)
		.catch(() => 0)
		.then((hit) => {
			// 组件内查询全部落空（个别端不支持 .in 组件作用域）时，退到页面范围再查一次
			if (!hit && seq === measureSeq) return measure(false).catch(() => 0)
			return hit
		})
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
	const index = findActiveIndex(offsets, top, headerOffset())
	const id = index < 0 ? '' : offsets[index].id
	if (id !== activeId.value) activeId.value = id
}

/** scroll-top 绑定同一个值不会再次触发滚动，与上次相同时微调 1px 强制生效 */
function scrollToContent(top) {
	const target = Math.max(0, Math.round(top))
	scrollTop.value = target === lastScrollTop ? target + 1 : target
	lastScrollTop = scrollTop.value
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
				const target = Math.max(0, Math.round(item.top - list.top - uni.upx2px(TOC_SCROLL_LEAD_RPX)))
				tocScrollTop.value = target === lastTocScrollTop ? target + 1 : target
				lastTocScrollTop = tocScrollTop.value
			})
	})
}

/** 点击大纲项：正文滚到对应标题并关闭抽屉 */
function onTocSelect(id) {
	const item = offsets.find((o) => o.id === id)
	if (item) {
		scrollToContent(item.top - headerOffset())
		activeId.value = id
	} else {
		// 位置缓存尚未建立（正文还在渲染）：先回到顶部，渲染完成后由滚动联动接管
		scrollToContent(0)
	}
	closeDrawer()
}

// ===================== 生命周期 =====================
onLoad((query) => {
	articleId.value = String((query && query.id) || '').trim()
	load()
})

onReady(() => {
	nextTick(measureHeader)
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
})
</script>

<style lang="scss" scoped>
@import '../../styles/guofeng-vars.scss';

.article-page {
	position: relative;
	height: 100vh;
	overflow: hidden;
}

/* ---------- 固定顶栏 ---------- */
.article-topbar {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	z-index: 10;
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

/* ---------- 正文 ---------- */
.article-scroll {
	height: 100vh;
}

.article-body {
	min-height: 60vh;
	margin: 0 24rpx;
	padding: 0 28rpx calc(48rpx + env(safe-area-inset-bottom));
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
