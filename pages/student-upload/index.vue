<template>
	<page-shell>
	<view class="page gf-page" :style="capsuleSafeStyle">
		<watermark-overlay />
		<view class="gf-topbar">
			<view class="gf-back" @click="handleBack">‹</view>
			<view class="gf-topbar-mid">
				<text class="gf-title">视频上传</text>
				<text class="gf-subtitle">一次可选多个视频，上传后老师可在后台查看</text>
			</view>
			<view class="gf-logout" @click="logout">退出</view>
		</view>

		<scroll-view scroll-y class="gf-scroll">
			<view class="gf-pad gf-pad-b">
				<!-- 学员信息 -->
				<view class="stu-card">
					<image v-if="profile.avatar" class="stu-avatar" :src="profile.avatar" mode="aspectFill"></image>
					<view v-else class="stu-avatar stu-avatar-ph">{{ avatarChar }}</view>
					<view class="stu-info">
						<text class="stu-name">{{ profile.nickname || '微信学员' }}</text>
						<text class="stu-desc">共 {{ items.length }} 个视频 · 已上传 {{ doneCount }} 个</text>
					</view>
					<text class="gf-tag gf-tag-gold">学员</text>
				</view>

				<!-- 选择视频 -->
				<view class="gf-card">
					<view class="gf-card-title">
						<text>待上传视频</text>
						<text class="gf-card-title-sub">单个不超过 {{ MAX_MB }}MB，最多 {{ MAX_COUNT }} 个</text>
					</view>

					<view v-for="(item, index) in items" :key="item.id" class="up-item">
						<view class="up-item-main">
							<view class="up-ico">▶</view>
							<view class="up-meta">
								<text class="up-name">{{ item.name || ('视频 ' + (index + 1)) }}</text>
								<text class="up-sub">{{ fmtSize(item.size) }}<text v-if="item.duration"> · {{ Math.round(item.duration) }}s</text></text>
								<view v-if="item.status === 'uploading' || item.status === 'done'" class="up-bar">
									<view class="up-bar-in" :style="{ width: (item.status === 'done' ? 100 : item.progress) + '%' }"></view>
								</view>
								<text v-if="item.status === 'fail'" class="up-err">{{ item.error || '上传失败，可点重试' }}</text>
							</view>
							<view class="up-right">
								<text class="up-status" :class="item.status">
									{{ statusText(item) }}
								</text>
								<text v-if="item.status !== 'uploading'" class="up-del" @click="removeItem(index)">删除</text>
							</view>
						</view>
					</view>

					<view v-if="!items.length" class="gf-state small">
						<text class="gf-state-text">还没有选择视频</text>
					</view>

					<button class="gf-btn-ghost pick-btn" :disabled="uploading" @click="pickVideos">
						＋ 选择视频
					</button>
				</view>

				<!-- 说明 -->
				<view class="gf-card tip-card">
					<view class="gf-card-title">
						<text>上传须知</text>
					</view>
					<text class="tip-line">1. 支持一次选择多个视频，上传过程可查看进度。</text>
					<text class="tip-line">2. 上传成功后自动进入后台「附件管理 - 视频」列表，老师可直接查看。</text>
					<text class="tip-line">3. 视频请尽量控制在 {{ MAX_MB }}MB 以内，过大容易超时失败。</text>
				</view>
			</view>
		</scroll-view>

		<!-- 底部操作栏 -->
		<view class="foot-bar">
			<button class="gf-btn-main foot-btn" :loading="uploading" :disabled="uploading || !pendingCount"
				@click="startUpload">
				{{ uploading ? ('上传中 ' + uploadIndex + '/' + uploadTotal) : (pendingCount ? ('开始上传（' + pendingCount + '）') : '请选择视频') }}
			</button>
		</view>
	</view>
	</page-shell>
</template>

<script>
	import { getValidSession, clearLoginSession, LOGIN_GATE_PAGE, ENTRY_PAGE, loginGateUrl } from '@/utils/auth'
	import { goBack } from '@/utils/nav'
	import { wxUpload } from '@/api'

	const MAX_COUNT = 9
	const MAX_MB = 500

	export default {
		data() {
			return {
				MAX_COUNT,
				MAX_MB,
				profile: {},
				items: [],
				uploading: false,
				uploadTotal: 0,
				uploadIndex: 0,
				seq: 0
			}
		},
		computed: {
			avatarChar() {
				const n = this.profile && this.profile.nickname
				return n ? n.charAt(0) : '学'
			},
			doneCount() {
				return this.items.filter((i) => i.status === 'done').length
			},
			pendingCount() {
				return this.items.filter((i) => i.status === 'idle' || i.status === 'fail').length
			}
		},
		onLoad() {
			// 进入学员模块先读本地会话并校验：缺失/过期/失效 -> 引导登录；
			// 管理员身份误入 -> 回功能选择页（学员/管理员权限口径一致）
			const session = getValidSession()
			if (!session) {
				// 带 redirect：登录成功后回到上传页
				uni.reLaunch({ url: loginGateUrl('/pages/student-upload/index') })
				return
			}
			if (session.role !== 'student') {
				uni.reLaunch({ url: ENTRY_PAGE })
				return
			}
			const cached = uni.getStorageSync('student_profile')
			if (cached && (cached.nickname || cached.avatar)) {
				this.profile = cached
			}
		},
		onShow() {
			// 从后台切回 / H5 刷新：会话已过期则重新登录
			if (!getValidSession()) {
				uni.reLaunch({ url: loginGateUrl('/pages/student-upload/index') })
			}
		},
		methods: {
			handleBack() {
				goBack(LOGIN_GATE_PAGE)
			},
			logout() {
				uni.showModal({
					title: '退出登录',
					content: '退出后需重新微信授权登录',
					success: (r) => {
						if (!r.confirm) return
						clearLoginSession()
						uni.reLaunch({ url: LOGIN_GATE_PAGE })
					}
				})
			},
			fmtSize(size) {
				const n = Number(size || 0)
				if (!n) return '大小未知'
				if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB'
				return (n / 1024 / 1024).toFixed(1) + ' MB'
			},
			statusText(item) {
				if (item.status === 'uploading') return item.progress + '%'
				if (item.status === 'done') return '已上传'
				if (item.status === 'fail') return '失败'
				return '待上传'
			},
			pickVideos() {
				if (this.uploading) return
				const remain = MAX_COUNT - this.items.length
				if (remain <= 0) {
					uni.showToast({ title: `最多 ${MAX_COUNT} 个视频`, icon: 'none' })
					return
				}
				// #ifdef MP-WEIXIN
				uni.chooseMedia({
					count: remain,
					mediaType: ['video'],
					sourceType: ['album', 'camera'],
					maxDuration: 60,
					sizeType: ['compressed'],
					success: (res) => {
						const files = (res && res.tempFiles) || []
						files.forEach((f) => this.addItem(f.tempFilePath || f.path, f.size, f.duration, f.name))
					},
					fail: (err) => {
						uni.showToast({
							title: "" + err.errMsg,
							icon: "none"
						})
					}
				})
				// #endif
				// #ifndef MP-WEIXIN
				uni.chooseVideo({
					compressed: true,
					sourceType: ['album', 'camera'],
					maxDuration: 60,
					success: (res) => {
						const file = (res && res.tempFile) || null
						const path = (res && res.tempFilePath) || ''
						const name = (file && file.name) || ''
						this.addItem(path, res && res.size, res && res.duration, name)
					},
					fail: (err) => {
						uni.showToast({
							title: "" + err.errMsg,
							icon: "none"
						})
					}
				})
				// #endif
			},
			addItem(path, size, duration, name) {
				if (!path) return
				const bytes = Number(size || 0)
				if (bytes > MAX_MB * 1024 * 1024) {
					uni.showToast({ title: `视频超过 ${MAX_MB}MB，请压缩后再传`, icon: 'none' })
					return
				}
				this.seq += 1
				this.items.push({
					id: 'v' + this.seq,
					path,
					size: bytes,
					duration: Number(duration || 0),
					name: name || this.baseName(path),
					progress: 0,
					status: 'idle',
					url: '',
					error: ''
				})
			},
			baseName(path) {
				const p = String(path || '')
				const seg = p.split('?')[0].split('/').pop() || ''
				return seg || 'video.mp4'
			},
			// 后端按文件名扩展名判类型，临时路径无扩展名时兜底 .mp4
			fileNameOf(item) {
				const src = String(item.name || '')
				const m = /\.([a-zA-Z0-9]+)$/.exec(src) || /\.([a-zA-Z0-9]+)$/.exec(String(item.path || '').split('?')[0])
				const ext = m ? '.' + m[1].toLowerCase() : '.mp4'
				const base = src ? src.replace(/\.[^.]+$/, '') : ('video_' + item.id)
				return base + ext
			},
			removeItem(index) {
				if (this.uploading) return
				this.items.splice(index, 1)
			},
			async startUpload() {
				if (this.uploading) return
				const pending = this.items.filter((i) => i.status === 'idle' || i.status === 'fail')
				if (!pending.length) return
				this.uploading = true
				this.uploadTotal = pending.length
				this.uploadIndex = 0
				for (let i = 0; i < pending.length; i++) {
					const item = pending[i]
					item.status = 'uploading'
					item.progress = 0
					item.error = ''
					try {
						const data = await wxUpload(item.path, 'video', this.fileNameOf(item), (p) => {
							const v = Math.max(0, Math.min(100, Math.round(Number(p) || 0)))
							if (v > item.progress) item.progress = v
						})
						item.status = 'done'
						item.progress = 100
						item.url = (data && data.url) || ''
					} catch (e) {
						item.status = 'fail'
						// 兼容底层 errMsg(英文) 与业务 message(中文)
						item.error = (e && (e.message || e.errMsg)) || '上传失败'
					}
					this.uploadIndex = i + 1
				}
				this.uploading = false
				this.showUploadResult()
			},
			// 上传结果用弹框展示(方便截图), 失败时把每条的具体错误一起带上
			showUploadResult() {
				const failed = this.items.filter((i) => i.status === 'fail')
				const ok = this.items.filter((i) => i.status === 'done').length
				if (!failed.length) {
					uni.showModal({
						title: '上传结果',
						content: `${ok} 个视频全部上传成功。`,
						showCancel: false,
						confirmText: '知道了'
					})
					return
				}
				const brief = (s, max) => {
					const t = String(s || '').replace(/\s+/g, ' ').trim()
					return t.length > max ? t.slice(0, max) + '…' : t
				}
				const lines = failed.map((i, n) => {
					const name = brief(i.name || ('视频 ' + (n + 1)), 28)
					return `${n + 1}. ${name}\n   ${brief(i.error || '上传失败', 160)}`
				})
				uni.showModal({
					title: `上传结果：${ok} 成功 / ${failed.length} 失败`,
					content: `失败详情(请截图反馈)：\n\n${lines.join('\n\n')}`,
					showCancel: false,
					confirmText: '知道了'
				})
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

	.gf-logout {
		width: 96rpx;
		text-align: right;
		font-size: 26rpx;
		color: $gf-ink-3;
	}

	/* 学员信息条 */
	.stu-card {
		display: flex;
		align-items: center;
		gap: 20rpx;
		padding: 24rpx 24rpx;
		margin-bottom: 22rpx;
		background: $gf-card;
		border: 1rpx solid $gf-line;
		border-radius: 18rpx;
		box-shadow: 0 8rpx 24rpx rgba(58, 74, 82, 0.08);
	}

	.stu-avatar {
		width: 96rpx;
		height: 96rpx;
		border-radius: 50%;
		border: 2rpx solid $gf-gold;
		flex-shrink: 0;
		background: rgba(201, 162, 75, 0.12);
	}

	.stu-avatar-ph {
		display: flex;
		align-items: center;
		justify-content: center;
		font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', serif;
		font-size: 40rpx;
		font-weight: 700;
		color: $gf-ink;
	}

	.stu-info {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 8rpx;
	}

	.stu-name {
		font-size: 30rpx;
		font-weight: 600;
		color: $gf-ink;
	}

	.stu-desc {
		font-size: 22rpx;
		color: $gf-ink-3;
	}

	/* 待上传列表 */
	.up-item {
		padding: 18rpx 0;
		border-bottom: 1rpx solid $gf-line-soft;
	}

	.up-item-main {
		display: flex;
		align-items: flex-start;
		gap: 16rpx;
	}

	.up-ico {
		width: 56rpx;
		height: 56rpx;
		line-height: 56rpx;
		text-align: center;
		border-radius: 10rpx;
		background: rgba(58, 74, 82, 0.08);
		color: $gf-cinnabar;
		font-size: 24rpx;
		flex-shrink: 0;
		padding-left: 4rpx;
	}

	.up-meta {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 6rpx;
	}

	.up-name {
		font-size: 26rpx;
		color: $gf-ink;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.up-sub {
		font-size: 21rpx;
		color: $gf-ink-3;
	}

	.up-bar {
		margin-top: 8rpx;
		height: 8rpx;
		border-radius: 8rpx;
		background: rgba(201, 162, 75, 0.18);
		overflow: hidden;
	}

	.up-bar-in {
		height: 100%;
		background: linear-gradient(90deg, $gf-gold 0%, $gf-cinnabar 100%);
		transition: width 0.2s ease;
	}

	.up-err {
		font-size: 21rpx;
		color: $gf-cinnabar;
	}

	.up-right {
		flex-shrink: 0;
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 10rpx;
	}

	.up-status {
		font-size: 21rpx;
		color: $gf-ink-3;
	}

	.up-status.done {
		color: #2f7a4d;
	}

	.up-status.fail {
		color: $gf-cinnabar;
	}

	.up-status.uploading {
		color: $gf-gold;
	}

	.up-del {
		font-size: 21rpx;
		color: $gf-ink-3;
		padding: 4rpx 8rpx;
	}

	.pick-btn {
		width: 100%;
		margin-top: 20rpx;
	}

	.tip-card {
		margin-top: 22rpx;
	}

	.tip-line {
		display: block;
		margin-top: 10rpx;
		font-size: 23rpx;
		line-height: 1.7;
		color: $gf-ink-2;
	}

	/* 底部操作栏 */
	.foot-bar {
		flex-shrink: 0;
		padding: 18rpx 28rpx calc(18rpx + env(safe-area-inset-bottom));
		background: $gf-paper;
		border-top: 1rpx solid $gf-line-soft;
	}

	.foot-btn {
		width: 100%;
	}
</style>
