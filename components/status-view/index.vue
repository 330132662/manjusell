<template>
	<view class="status-view" :class="'is-' + type">
		<!-- 加载骨架 -->
		<template v-if="type === 'loading'">
			<view class="sk-rows">
				<view class="sk-row" v-for="n in rows" :key="n">
					<view class="sk-ico"></view>
					<view class="sk-lines">
						<view class="sk-line w60"></view>
						<view class="sk-line w40"></view>
					</view>
				</view>
			</view>
			<text v-if="title" class="sv-desc">{{ title }}</text>
		</template>

		<!-- 空态 / 错误态 -->
		<template v-else>
			<view class="sv-ico" :class="type === 'error' ? 'red' : ''">{{ type === 'error' ? '!' : '空' }}</view>
			<text class="sv-title">{{ displayTitle }}</text>
			<text v-if="desc" class="sv-desc">{{ desc }}</text>
			<view v-if="actionText" class="sv-act" @click="$emit('action')">{{ actionText }}</view>
			<text v-if="extraText" class="sv-extra" @click="$emit('extra')">{{ extraText }}</text>
		</template>
	</view>
</template>

<script>
	export default {
		name: 'StatusView',
		props: {
			// loading | empty | error
			type: { type: String, default: 'empty' },
			title: { type: String, default: '' },
			desc: { type: String, default: '' },
			actionText: { type: String, default: '' },
			extraText: { type: String, default: '' },
			rows: { type: Number, default: 3 }
		},
		computed: {
			displayTitle() {
				if (this.title) return this.title
				if (this.type === 'error') return '加载失败'
				return '暂无内容'
			}
		}
	}
</script>

<style lang="scss" scoped>
	@import '../../styles/guofeng-vars.scss';

	.status-view {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 12rpx;
		padding: 44rpx 32rpx;
		text-align: center;
	}

	.sv-ico {
		width: 64rpx;
		height: 64rpx;
		line-height: 64rpx;
		border-radius: 12rpx;
		font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', serif;
		font-size: 32rpx;
		font-weight: 700;
		color: $gf-gold;
		border: 2rpx solid $gf-gold;
		background: rgba(201, 162, 75, 0.08);

		&.red {
			color: $gf-cinnabar;
			border-color: $gf-cinnabar;
			background: rgba(178, 58, 46, 0.06);
		}
	}

	.sv-title {
		font-size: var(--fs-sub, 28rpx);
		font-weight: 600;
		color: $gf-ink;
	}

	.sv-desc {
		font-size: var(--fs-caption, 23rpx);
		line-height: 1.6;
		color: $gf-ink-3;
		white-space: pre-wrap;
	}

	.sv-act {
		margin-top: 8rpx;
		padding: 14rpx 40rpx;
		border-radius: 10rpx;
		font-size: 25rpx;
		color: #fffdf7;
		background: $gf-ink;
		border: 1rpx solid $gf-ink;
	}

	.sv-extra {
		margin-top: 4rpx;
		font-size: 22rpx;
		color: $gf-ink-3;
		text-decoration: underline;
	}

	/* 骨架屏 */
	.sk-rows {
		width: 100%;
		display: flex;
		flex-direction: column;
		gap: 20rpx;
	}

	.sk-row {
		display: flex;
		align-items: center;
		gap: 18rpx;
	}

	.sk-ico {
		width: 60rpx;
		height: 60rpx;
		border-radius: 12rpx;
		background: rgba(58, 74, 82, 0.1);
		animation: skPulse 1.2s ease-in-out infinite;
	}

	.sk-lines {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 10rpx;
	}

	.sk-line {
		height: 20rpx;
		border-radius: 8rpx;
		background: rgba(58, 74, 82, 0.1);
		animation: skPulse 1.2s ease-in-out infinite;

		&.w60 {
			width: 60%;
		}
		&.w40 {
			width: 40%;
		}
	}

	@keyframes skPulse {
		0%,
		100% {
			opacity: 0.55;
		}
		50% {
			opacity: 1;
		}
	}
</style>