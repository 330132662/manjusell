<template>
	<view class="toc-list">
		<view
			v-for="row in rows"
			:key="row.node.id"
			class="toc-item"
			:class="['toc-lv' + row.depth, { 'toc-item-active': row.node.id === activeId }]"
			@click="onSelect(row.node)"
		>
			<!-- 一级标题带展开/收起箭头；二三级留等宽占位，保证文字左对齐 -->
			<text
				v-if="row.depth === 0"
				class="toc-caret"
				:class="{ 'toc-caret-closed': !!collapsed[row.node.id] }"
				@click.stop="toggle(row.node.id)"
			>▾</text>
			<text v-else class="toc-caret toc-caret-empty"></text>
			<text class="toc-text">{{ row.node.text }}</text>
		</view>

		<view v-if="!rows.length" class="toc-empty">
			<text class="toc-empty-text">暂无大纲</text>
		</view>
	</view>
</template>

<script setup>
/**
 * toc-tree —— 文章大纲列表（抽屉内使用）
 *
 * - 输入 buildTocTree() 产出的层级树，内部摊平成一列渲染（小程序端递归组件不稳定，
 *   摊平后层级用缩进体现，点击定位也更好处理）。
 * - 一级标题（h1）可收起/展开其下的 h2 / h3，默认全部展开。
 * - 点击任意大纲项向上抛 select(id)，由页面负责滚动正文。
 *
 * 注意：本组件不写死任何颜色与字号，全部取项目主题变量（guofeng-vars.scss）
 * 和适老化 CSS 变量（--fs-body、--hit-min 等，由 page-shell 的 .a11y-lvN 提供）。
 */
import { ref, computed } from 'vue'

const props = defineProps({
	/** 层级树：[{ id, level, text, children: [...] }] */
	tree: {
		type: Array,
		default: () => []
	},
	/** 当前激活章节的标题 id */
	activeId: {
		type: String,
		default: ''
	}
})

const emit = defineEmits(['select'])

/** 已收起的 h1 id 表：{ [id]: true }（用对象而非 Set，保证小程序端响应式可靠） */
const collapsed = ref({})

/** 摊平后的可见行：[{ node, depth }]，depth 0/1/2 对应 h1/h2/h3 */
const rows = computed(() => {
	const list = []
	const walk = (nodes, depth) => {
		nodes.forEach((node) => {
			list.push({ node, depth })
			if (node.children && node.children.length) walk(node.children, depth + 1)
		})
	}
	;(props.tree || []).forEach((h1) => {
		list.push({ node: h1, depth: 0 })
		if (collapsed.value[h1.id]) return
		walk(h1.children || [], 1)
	})
	return list
})

function toggle(id) {
	collapsed.value = Object.assign({}, collapsed.value, { [id]: !collapsed.value[id] })
}

function onSelect(node) {
	emit('select', node.id)
}
</script>

<style lang="scss" scoped>
@import '../../styles/guofeng-vars.scss';

.toc-list {
	padding: var(--gap-1) 0 calc(var(--gap-3) + env(safe-area-inset-bottom));
}

.toc-item {
	display: flex;
	align-items: center;
	min-height: var(--hit-min);
	margin: 0 var(--gap-1);
	padding: var(--gap-1) var(--gap-1);
	border-radius: 10rpx;
	border-left: 4rpx solid transparent;
}

/* 层级缩进：h2 缩进一级，h3 再缩进一级 */
.toc-lv1 { margin-left: calc(var(--gap-2) + var(--gap-1)); }
.toc-lv2 { margin-left: calc(var(--gap-3) + var(--gap-2)); }

/* 二级 / 三级标题字号略小 */
.toc-lv1 .toc-text,
.toc-lv2 .toc-text {
	font-size: var(--fs-subtitle);
	color: $gf-ink-2;
}

/* 激活：朱砂色文字 + 左侧竖条（颜色取主题变量，不写死色值） */
.toc-item-active {
	background: $gf-cinnabar-soft;
	border-left-color: $gf-cinnabar;
}

.toc-item-active .toc-text {
	color: $gf-cinnabar;
	font-weight: 700;
}

.toc-caret {
	flex-shrink: 0;
	width: var(--icon-size);
	text-align: center;
	font-size: var(--fs-caption);
	color: $gf-ink-3;
	transition: transform 0.2s ease;
}

/* 收起状态箭头朝右 */
.toc-caret-closed {
	transform: rotate(-90deg);
}

.toc-text {
	flex: 1;
	min-width: 0;
	font-size: var(--fs-body);
	line-height: var(--lh-body);
	color: var(--text-primary);
	word-break: break-all;
}

.toc-empty {
	display: flex;
	align-items: center;
	justify-content: center;
	min-height: calc(var(--hit-min) * 3);
}

.toc-empty-text {
	font-size: var(--fs-subtitle);
	color: var(--text-secondary);
}
</style>
