<template>
	<page-shell>
		<view class="page gf-page" :style="capsuleSafeStyle">
			<watermark-overlay />
			<view class="gf-topbar">
				<view class="gf-back" @click="goBack">‹</view>
				<view class="gf-topbar-mid">
					<text class="gf-title">字体大小</text>
				</view>
				<view class="topbar-holder"></view>
			</view>

			<scroll-view scroll-y class="gf-scroll">
				<view class="gf-pad">

					<!-- 说明卡片 -->
					<view class="a11y-intro gf-card">
						<text class="a11y-intro-t">选择适合你的阅读档位</text>
						<text class="a11y-intro-d">设置后全局生效，所有页面自动适配。</text>
					</view>

					<!-- 预览区 -->
					<view class="a11y-preview gf-card">
						<text class="a11y-preview-label">实时预览</text>
						<text class="a11y-preview-title" :style="{ fontSize: fsTitle }">客服工作台</text>
						<text class="a11y-preview-sub" :style="{ fontSize: fsCaption }">会话列表 · 324 位客户</text>
						<view class="a11y-preview-card">
							<view class="a11y-preview-avatar">鼎</view>
							<view class="a11y-preview-mid">
								<text class="a11y-preview-name" :style="{ fontSize: fsBody }">鼎耀老师客服</text>
								<text class="a11y-preview-msg" :style="{ fontSize: fsCaption }">同学你好，请看一下这段文字效果。</text>
							</view>
						</view>
					</view>

					<!-- 档位选择 5 段 -->
					<view class="a11y-seg gf-card">
						<view
							v-for="lv in a11yLevels()"
							:key="lv.level"
							class="a11y-seg-item"
							:class="{ on: a11yLevel === lv.level }"
							@click="chooseLevel(lv.level)"
						>
							<text class="a11y-seg-ico">{{ lv.level }}</text>
							<text class="a11y-seg-label">{{ lv.label }}</text>
							<view v-if="a11yLevel === lv.level" class="a11y-seg-check">✓</view>
						</view>
					</view>

					<!-- 当前档位详情 -->
					<view class="a11y-current gf-card">
						<text class="a11y-current-label">当前档位详情</text>
						<view class="a11y-row">
							<text class="a11y-row-k">手动设置档位</text>
							<text class="a11y-row-v">{{ a11yLabel() }}（L{{ a11yLevel }}）</text>
						</view>
						<view class="a11y-row">
							<text class="a11y-row-k">系统字体放大</text>
							<text class="a11y-row-v" :class="{ boosted: sysFontBoost > 0 }">
								{{ sysFontBoost > 0 ? `自动提升 ${sysFontBoost} 档` : '未开启' }}
							</text>
						</view>
						<view class="a11y-row effective">
							<text class="a11y-row-k">最终渲染档位</text>
							<text class="a11y-row-v">{{ a11yLabel() }}（L{{ effectiveLevel }}）</text>
						</view>
						<view class="a11y-row">
							<text class="a11y-row-k">正文字号</text>
							<text class="a11y-row-v">{{ fsBody }}</text>
						</view>
						<view class="a11y-row">
							<text class="a11y-row-k">标题字号</text>
							<text class="a11y-row-v">{{ fsTitle }}</text>
						</view>
						<view class="a11y-row">
							<text class="a11y-row-k">最小热区</text>
							<text class="a11y-row-v">{{ hitMin }}</text>
						</view>
					</view>

					<!-- 恢复默认 -->
					<view class="a11y-reset" @click="chooseLevel(1)">恢复默认（标准 1.0）</view>

				</view>
			</scroll-view>
		</view>
	</page-shell>
</template>

<script>
import pageShell from '@/components/page-shell/index.vue'
import { getLevelVars } from '@/store/a11y'

export default {
	components: { PageShell: pageShell },
	data() {
		return {}
	},
	computed: {
		curVars() { return getLevelVars(this.a11yLevel || 1) },
		fsBody() { return this.curVars.fsBody },
		fsCaption() { return this.curVars.fsCaption },
		fsTitle() { return this.curVars.fsTitle },
		hitMin() { return this.curVars.hitMin }
	},
	methods: {
		chooseLevel(n) {
			this.a11ySetLevel(n)
			uni.showToast({ title: `已切换至${this.a11yLabel()}`, icon: 'none' })
		},
		goBack() {
			const pages = getCurrentPages()
			if (pages.length > 1) uni.navigateBack()
			else uni.switchTab({ url: '/pages/entry/index' })
		}
	}
}
</script>

<style lang="scss" scoped>
@import '@/styles/guofeng-vars.scss';

.page { height: 100vh; display: flex; flex-direction: column; overflow: hidden; }
.topbar-holder { width: 64rpx; }

.a11y-intro { padding: 24rpx 28rpx; }
.a11y-intro-t { display: block; font-size: var(--fs-title); font-weight: 700; color: $gf-ink; }
.a11y-intro-d { display: block; margin-top: 8rpx; font-size: var(--fs-caption); color: $gf-ink-3; }

.a11y-preview { padding: 24rpx 28rpx; }
.a11y-preview-label { display: block; font-size: var(--fs-caption); color: $gf-ink-3; margin-bottom: 12rpx; }
.a11y-preview-title { display: block; font-weight: 700; color: $gf-ink; font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', serif; }
.a11y-preview-sub { display: block; margin-top: 6rpx; color: $gf-ink-3; }
.a11y-preview-card {
	display: flex; align-items: center; gap: var(--gap-2); margin-top: 20rpx;
	padding: var(--gap-2); background: rgba(253, 246, 230, 0.6);
	border: 1rpx solid $gf-line-soft; border-radius: 12rpx;
}
.a11y-preview-avatar {
	width: var(--hit-min); height: var(--hit-min); border-radius: 12rpx;
	background: $gf-cinnabar; color: #fff; font-weight: 700; font-size: var(--fs-title);
	display: flex; align-items: center; justify-content: center;
	font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', serif;
}
.a11y-preview-mid { flex: 1; display: flex; flex-direction: column; gap: 6rpx; }
.a11y-preview-name { font-weight: 600; color: $gf-ink; }
.a11y-preview-msg { color: $gf-ink-2; }

.a11y-seg {
	display: flex; padding: 16rpx; gap: 10rpx;
}
.a11y-seg-item {
	flex: 1; display: flex; flex-direction: column; align-items: center;
	gap: 8rpx; padding: 20rpx 0; border-radius: 12rpx;
	border: 2rpx solid $gf-line-soft; background: rgba(255, 253, 247, 0.9);
	position: relative; transition: all 0.18s;
}
.a11y-seg-ico {
	width: 44rpx; height: 44rpx; line-height: 44rpx; text-align: center;
	border-radius: 50%; font-size: var(--fs-body); font-weight: 700;
	color: $gf-ink-3; border: 2rpx solid $gf-line-soft;
}
.a11y-seg-label { font-size: var(--fs-caption); color: $gf-ink-2; }
.a11y-seg-check {
	position: absolute; top: 8rpx; right: 8rpx; width: 32rpx; height: 32rpx;
	line-height: 30rpx; text-align: center; border-radius: 50%;
	font-size: 20rpx; color: #fff; background: $gf-cinnabar;
}
.a11y-seg-item.on {
	border-color: $gf-cinnabar; background: rgba(178, 58, 46, 0.06);
}
.a11y-seg-item.on .a11y-seg-ico {
	color: #fff; border-color: $gf-cinnabar; background: $gf-cinnabar;
}
.a11y-seg-item.on .a11y-seg-label { color: $gf-cinnabar; font-weight: 700; }

.a11y-current { padding: 24rpx 28rpx; }
.a11y-current-label { display: block; font-size: var(--fs-caption); color: $gf-ink-3; margin-bottom: 12rpx; }
.a11y-row { display: flex; justify-content: space-between; align-items: center; padding: 10rpx 0; border-bottom: 1rpx dashed $gf-line-soft; }
.a11y-row:last-child { border-bottom: none; }
.a11y-row-k { font-size: var(--fs-caption); color: $gf-ink-3; }
.a11y-row-v { font-size: var(--fs-caption); color: $gf-ink; font-weight: 600; }
.a11y-row-v.boosted { color: $gf-cinnabar; }
.a11y-row.effective { border-top: 2rpx solid $gf-cinnabar; margin-top: 4rpx; padding-top: 14rpx; }

.a11y-reset {
	text-align: center; padding: 24rpx 0;
	font-size: var(--fs-caption); color: $gf-ink-3;
}
</style>
