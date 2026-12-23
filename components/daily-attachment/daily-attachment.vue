<template>
	<view class="att">
		<view v-if="list.length" class="att-list">
			<view v-for="(f, i) in list" :key="i" class="att-item">
				<image v-if="isImage(f)" class="att-thumb" :src="f.url" mode="aspectFill" @click="open(f)" />
				<view v-else class="att-ico" @click="open(f)">附</view>
				<view class="att-meta" @click="open(f)">
					<text class="att-name">{{ f.name || '附件' }}</text>
					<text class="att-size">{{ formatFileSize(f.size) || '点击查看' }}</text>
				</view>
				<text v-if="!locked" class="att-del" @click.stop="remove(i)">删除</text>
			</view>
		</view>

		<view v-if="!locked" class="att-bar">
			<view class="gf-btn gf-btn-ghost gf-btn-sm att-add" :class="{ disabled: uploading || isFull }" @click="pickFiles">
				{{ uploading ? '上传中…' : isFull ? '已达上限' : '+ 添加附件' }}
			</view>
			<text class="att-hint">图片 / PDF / Office 文档 / 音视频，单文件 ≤10MB，最多 {{ maxCount }} 个</text>
		</view>
		<text v-else-if="!list.length" class="att-hint">无附件</text>
	</view>
</template>

<script>
	import { uploadDailyReportAttachment } from '@/api/dailyReport'
	import { isImageAttachment, formatFileSize, openAttachment } from '@/utils/daily-report'

	const MAX_COUNT = 9
	const MAX_SIZE = 10 * 1024 * 1024
	// 与后端 manifest/config/upload.yaml 的 AllowedExt / dyvue AttachmentUploader.vue 保持一致
	const ALLOWED_EXT = [
		'.jpg', '.jpeg', '.png', '.gif', '.webp', '.ico', '.bmp',
		'.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt',
		'.mp3', '.m4a', '.wav', '.mp4', '.mov', '.m4v', '.webm'
	]

	export default {
		name: 'DailyAttachment',
		props: {
			modelValue: {
				type: Array,
				default: () => []
			},
			locked: {
				type: Boolean,
				default: false
			},
			maxCount: {
				type: Number,
				default: MAX_COUNT
			}
		},
		emits: ['update:modelValue'],
		data() {
			return {
				uploading: false
			}
		},
		computed: {
			list() {
				return Array.isArray(this.modelValue) ? this.modelValue : []
			},
			isFull() {
				return this.list.length >= this.maxCount
			}
		},
		methods: {
			isImage(a) {
				return isImageAttachment(a)
			},
			formatFileSize,
			update(next) {
				this.$emit('update:modelValue', next)
			},
			extOf(name) {
				const s = String(name || '').split('?')[0]
				const i = s.lastIndexOf('.')
				return i >= 0 ? s.slice(i).toLowerCase() : ''
			},
			mimeExt(mime) {
				const m = String(mime || '').toLowerCase()
				const map = {
					'image/jpeg': '.jpg',
					'image/png': '.png',
					'image/gif': '.gif',
					'image/webp': '.webp',
					'image/bmp': '.bmp',
					'application/pdf': '.pdf'
				}
				return map[m] || ''
			},
			/** 取出带扩展名的文件名：优先原始 name，其次从路径 / mime 兜底 */
			fileNameOf(f) {
				const p = String((f && f.path) || '')
				const mime = String((f && (f.type || f.mime)) || '')
				let name = String((f && f.name) || '').trim()
				if (!name) {
					const seg = p.split('?')[0].split('/').pop() || p.split('\\').pop() || ''
					name = decodeURIComponent(seg || '')
				}
				if (!this.extOf(name)) {
					const extInPath = this.extOf(p.split('?')[0])
					let ext = extInPath || this.mimeExt(mime)
					if (!ext && mime.indexOf('image/') === 0) ext = '.jpg'
					name = (name || 'file') + (ext || '')
				}
				return name
			},
			detectFiletype(name, mime) {
				const t = String(mime || '').toLowerCase()
				if (t.indexOf('image/') === 0) return 'image'
				if (t.indexOf('video/') === 0) return 'video'
				if (t.indexOf('audio/') === 0) return 'audio'
				const ext = this.extOf(name)
				if (['.jpg', '.jpeg', '.png', '.gif', '.webp', '.ico', '.bmp'].indexOf(ext) >= 0) return 'image'
				if (['.mp4', '.mov', '.m4v', '.webm'].indexOf(ext) >= 0) return 'video'
				if (['.mp3', '.m4a', '.wav'].indexOf(ext) >= 0) return 'audio'
				return 'file'
			},
			open(f) {
				openAttachment(f)
			},
			remove(i) {
				if (this.locked || this.uploading) return
				const next = this.list.slice()
				next.splice(i, 1)
				this.update(next)
			},
			pickFiles() {
				if (this.locked) return
				if (this.uploading) {
					uni.showToast({ title: '附件上传中，请稍候', icon: 'none' })
					return
				}
				if (this.isFull) {
					uni.showToast({ title: '最多上传 ' + this.maxCount + ' 个附件', icon: 'none' })
					return
				}
				const remain = this.maxCount - this.list.length

				// #ifdef H5
				uni.chooseFile({
					count: remain,
					type: 'all',
					success: (res) => this.handlePicked(res.tempFiles || []),
					fail: () => {}
				})
				// #endif

				// #ifdef MP-WEIXIN
				uni.showActionSheet({
					itemList: ['从聊天选择文件', '选择图片'],
					success: (r) => {
						if (r.tapIndex === 0) {
							uni.chooseMessageFile({
								count: remain,
								type: 'all',
								success: (res) => this.handlePicked(res.tempFiles || []),
								fail: (err) => {
									uni.showToast({
										title: "" + err.errMsg,
										icon: "none"
									})
								}
							})
						} else {
							this.chooseImages(remain)
						}
					}
				})
				// #endif

				// #ifdef APP-PLUS
				uni.showActionSheet({
					itemList: ['选择图片', '选择文件'],
					success: (r) => {
						if (r.tapIndex === 0) {
							this.chooseImages(remain)
						} else if (typeof uni.chooseFile === 'function') {
							uni.chooseFile({
								count: remain,
								type: 'all',
								success: (res) => this.handlePicked(res.tempFiles || []),
								fail: (err) => {
									uni.showToast({
										title: "" + err.errMsg,
										icon: "none"
									})
								}
							})
						} else {
							uni.showToast({ title: '当前端暂不支持选择文件，请先选择图片', icon: 'none' })
						}
					}
				})
				// #endif
			},
			chooseImages(count) {
				uni.chooseImage({
					count,
					sizeType: ['compressed'],
					success: (res) => {
						const files = (res.tempFiles || []).map((f) => ({
							path: f.path,
							name: f.name || '',
							size: f.size || 0,
							type: (f.type || '') || 'image/*'
						}))
						this.handlePicked(files)
					},
					fail: (err) => {
						uni.showToast({
							title: "" + err.errMsg,
							icon: "none"
						})
					}
				})
			},
			handlePicked(files) {
				const remain = this.maxCount - this.list.length
				const picked = (files || []).slice(0, Math.max(0, remain))
				if (!picked.length) return
				const valid = []
				for (let i = 0; i < picked.length; i++) {
					const f = picked[i] || {}
					const name = this.fileNameOf(f)
					const size = Number(f.size || 0)
					const ext = this.extOf(name)
					if (size > MAX_SIZE) {
						uni.showToast({ title: '「' + name + '」超过 10MB，无法上传', icon: 'none' })
						continue
					}
					if (ALLOWED_EXT.indexOf(ext) < 0) {
						uni.showToast({ title: '不支持 ' + (ext || '无扩展名') + ' 类型的附件', icon: 'none' })
						continue
					}
					if (!f.path) continue
					valid.push({ path: f.path, name, size, type: f.type || f.mime || '' })
				}
				if (valid.length) this.uploadQueue(valid)
			},
			async uploadQueue(files) {
				this.uploading = true
				try {
					for (let i = 0; i < files.length; i++) {
						const f = files[i]
						if (this.list.length >= this.maxCount) break
						const filetype = this.detectFiletype(f.name, f.type)
						try {
							const d = await uploadDailyReportAttachment(f.path, filetype, f.name)
							const url = d && (d.full_url || d.url)
							if (!url) {
								uni.showToast({ title: '「' + f.name + '」上传失败', icon: 'none' })
								continue
							}
							const item = {
								name: (d && d.name) || f.name,
								url,
								size: Number(d && d.filesize) || f.size || 0,
								mime: (d && d.mimetype) || f.type || ''
							}
							this.update(this.list.concat([item]))
							await this.$nextTick()
						} catch (e) {
							/* 上传失败的 toast 已由 request.upload 统一提示，跳过继续传下一个 */
						}
					}
				} finally {
					this.uploading = false
				}
			}
		}
	}
</script>

<style lang="scss" scoped>
	@import '../../styles/guofeng-vars.scss';

	.att-bar {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 12rpx 16rpx;
	}

	.att-add {
		flex-shrink: 0;
	}

	.att-hint {
		font-size: 20rpx;
		color: $gf-ink-3;
		line-height: 1.6;
	}

	.att-list {
		margin-bottom: 16rpx;
	}

	.att-item {
		display: flex;
		align-items: center;
		gap: 14rpx;
		padding: 12rpx 0;
		border-bottom: 1rpx dashed $gf-line-soft;
	}

	.att-item:last-child {
		border-bottom: none;
	}

	.att-thumb {
		width: 76rpx;
		height: 76rpx;
		border-radius: 10rpx;
		background: rgba(140, 130, 116, 0.12);
		flex-shrink: 0;
	}

	.att-ico {
		width: 76rpx;
		height: 76rpx;
		border-radius: 10rpx;
		display: flex;
		align-items: center;
		justify-content: center;
		font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', serif;
		font-size: 30rpx;
		color: $gf-indigo;
		background: rgba(58, 74, 82, 0.08);
		border: 1rpx solid rgba(58, 74, 82, 0.2);
		flex-shrink: 0;
	}

	.att-meta {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 4rpx;
	}

	.att-name {
		font-size: 24rpx;
		color: $gf-ink;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.att-size {
		font-size: 20rpx;
		color: $gf-ink-3;
	}

	.att-del {
		flex-shrink: 0;
		font-size: 22rpx;
		color: $gf-cinnabar;
		padding: 8rpx 10rpx;
	}
</style>