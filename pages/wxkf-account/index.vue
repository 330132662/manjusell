<template>
	<page-shell>
	<view class="page gf-page" :style="capsuleSafeStyle">
		<watermark-overlay />
		<view class="gf-topbar">
			<view class="gf-back" @click="goBack">‹</view>
			<view class="gf-topbar-mid">
				<text class="gf-title">客服账号管理</text>
				<text class="gf-subtitle">账号 · 接待人员 · 联系我链接</text>
			</view>
			<view class="topbar-holder"></view>
		</view>

		<view class="gf-notice">
			<text class="gf-notice-main">需在企微后台将客服账号开启「通过 API 管理」，否则接口会报错。</text>
		</view>

		<!-- 三个页签：与后台 account.vue 一致 -->
		<view class="tab-bar">
			<view v-for="t in tabs" :key="t.key" class="tab-item" :class="{ on: activeTab === t.key }" @click="switchTab(t.key)">
				{{ t.label }}
			</view>
		</view>

		<scroll-view scroll-y class="gf-scroll">
			<view class="gf-pad">
				<!-- ========== 客服账号 ========== -->
				<template v-if="activeTab === 'account'">
					<view class="tool-bar">
						<view class="gf-btn gf-btn-primary" @click="openAccountModal()">+ 添加账号</view>
						<view class="gf-btn gf-btn-ghost" @click="loadAccounts">刷新</view>
					</view>
					<view v-if="accountLoading && !accounts.length" class="gf-state"><text class="gf-state-text">加载中…</text></view>
					<view v-else-if="!accounts.length" class="gf-state">
						<text class="gf-state-ico">📭</text>
						<text class="gf-state-text">暂无客服账号，点击「添加账号」创建</text>
					</view>
					<view v-else v-for="a in accounts" :key="a.open_kfid" class="gf-card list-card">
						<view class="row-head">
							<view class="avatar">
								<image v-if="a.avatar" class="avatar-img" :src="avatarUrl(a.avatar)" mode="aspectFill"></image>
								<text v-else>{{ (a.name || '客').slice(0, 1) }}</text>
							</view>
							<view class="row-main">
								<text class="row-title">{{ a.name || '未命名账号' }}</text>
								<text class="row-sub mono">{{ a.open_kfid }}</text>
								<text v-if="a.media_id" class="row-sub">头像素材 {{ a.media_id }}</text>
							</view>
						</view>
						<view class="row-acts">
							<view class="mini-btn" @click="openAccountModal(a)">编辑</view>
							<view class="mini-btn" @click="switchServicer(a)">接待人员</view>
							<view class="mini-btn danger" @click="deleteAccount(a)">删除</view>
						</view>
					</view>
				</template>

				<!-- ========== 接待人员 ========== -->
				<template v-else-if="activeTab === 'servicer'">
					<picker mode="selector" :range="accountPickerLabels" :value="accountPickerIndex" @change="onServicerPick">
						<view class="gf-field">
							<text class="gf-label">客服账号</text>
							<view class="gf-input picker-val">{{ servicerAccountLabel || '请选择客服账号' }}</view>
						</view>
					</picker>
					<view class="tool-bar">
						<view class="gf-btn gf-btn-primary" :class="{ disabled: !servicerAccountId }" @click="openServicerModal">+ 添加接待人员</view>
						<view class="gf-btn gf-btn-ghost" :class="{ disabled: !servicerAccountId }" @click="loadServicers">刷新</view>
					</view>
					<view v-if="!servicerAccountId" class="gf-state"><text class="gf-state-text">请先选择客服账号</text></view>
					<view v-else-if="servicerLoading" class="gf-state"><text class="gf-state-text">加载中…</text></view>
					<view v-else-if="!servicers.length" class="gf-state"><text class="gf-state-text">该账号暂无接待人员</text></view>
					<view v-else v-for="s in servicers" :key="s.userid || s.department_id" class="gf-card list-card">
						<view class="row-head">
							<view class="row-main">
								<text class="row-title">{{ s.userid || ('部门 ' + s.department_id) }}</text>
								<view class="tag-row">
									<text class="gf-tag" :class="s.type == 1 ? 'gf-tag-gold' : 'gf-tag-red'">{{ s.type == 1 ? '部门' : '成员' }}</text>
									<text class="gf-tag" :class="s.status == 1 ? 'gf-tag-green' : 'gf-tag-gray'">{{ s.status == 1 ? '正常' : '停用' }}</text>
								</view>
							</view>
							<view class="mini-btn danger" @click="deleteServicer(s)">移除</view>
						</view>
					</view>
				</template>

				<!-- ========== 客服链接 ========== -->
				<template v-else>
					<picker mode="selector" :range="accountPickerLabels" :value="contactPickerIndex" @change="onContactPick">
						<view class="gf-field">
							<text class="gf-label">客服账号</text>
							<view class="gf-input picker-val">{{ contactAccountLabel || '请选择客服账号' }}</view>
						</view>
					</picker>
					<view class="gf-field">
						<text class="gf-label">场景值（选填）</text>
						<input class="gf-input" v-model="contactScene" maxlength="32" placeholder="如 poster01，限字母数字 _ -" placeholder-class="ph" />
					</view>
					<view class="gf-btn gf-btn-primary full-btn" :class="{ disabled: !contactAccountId || contactGenerating }" @click="generateContact">
						{{ contactGenerating ? '生成中…' : '生成链接' }}
					</view>
					<view v-if="contactUrl" class="gf-card link-card">
						<text class="gf-label">客服链接（长期有效）</text>
						<text class="link-url">{{ contactUrl }}</text>
						<view class="gf-btn gf-btn-ghost" @click="copyText(contactUrl)">复制</view>
					</view>
					<view v-else class="gf-state"><text class="gf-state-text">选择客服账号后点击「生成链接」</text></view>
				</template>
			</view>
		</scroll-view>

		<!-- 账号表单 -->
		<view v-if="accountModalVisible" class="gf-mask" @click="accountModalVisible = false">
			<view class="gf-sheet" @click.stop>
				<view class="gf-sheet-hd"><text>{{ accountForm.open_kfid ? '编辑客服账号' : '添加客服账号' }}</text><text class="gf-sheet-x" @click="accountModalVisible = false">✕</text></view>
				<scroll-view scroll-y class="gf-sheet-bd">
					<view class="gf-field"><text class="gf-label">客服名称 <text class="req">*</text></text><input class="gf-input" v-model="accountForm.name" placeholder="请输入客服名称" placeholder-class="ph" /></view>
					<view class="gf-field">
						<text class="gf-label">客服头像</text>
						<view class="avatar-upload" @click="chooseAvatar">
							<image v-if="accountForm.avatarPreview" class="avatar-preview" :src="accountForm.avatarPreview" mode="aspectFill"></image>
							<text v-else>{{ avatarUploading ? '上传中…' : '+ 点击上传头像' }}</text>
						</view>
						<text class="field-tip">建议 1:1，JPG/PNG，≤2MB</text>
					</view>
					<view class="gf-field"><text class="gf-label">头像 media_id</text><input class="gf-input" v-model="accountForm.media_id" placeholder="上传后自动生成，也可手动填写" placeholder-class="ph" /></view>
					<view v-if="accountForm.open_kfid" class="gf-field"><text class="gf-label">open_kfid</text><input class="gf-input" :value="accountForm.open_kfid" disabled /></view>
				</scroll-view>
				<view class="gf-sheet-ft">
					<view class="gf-btn gf-btn-ghost" @click="accountModalVisible = false">取消</view>
					<view class="gf-btn gf-btn-primary" :class="{ disabled: accountSaving }" @click="saveAccount">{{ accountSaving ? '保存中…' : '保存' }}</view>
				</view>
			</view>
		</view>

		<!-- 接待人员表单 -->
		<view v-if="servicerModalVisible" class="gf-mask" @click="servicerModalVisible = false">
			<view class="gf-sheet" @click.stop>
				<view class="gf-sheet-hd"><text>添加接待人员</text><text class="gf-sheet-x" @click="servicerModalVisible = false">✕</text></view>
				<view class="gf-sheet-bd">
					<view class="gf-field"><text class="gf-label">成员 UserID 列表</text><textarea class="gf-textarea" v-model="servicerUserids" placeholder="多个用英文逗号分隔，如 zhangsan,lisi" placeholder-class="ph" /></view>
					<view class="gf-field"><text class="gf-label">部门 ID 列表</text><textarea class="gf-textarea" v-model="servicerDeptIds" placeholder="多个用英文逗号分隔，如 1,2,3" placeholder-class="ph" /></view>
					<text class="field-tip">两项至少填一项；保存后刷新列表</text>
				</view>
				<view class="gf-sheet-ft">
					<view class="gf-btn gf-btn-ghost" @click="servicerModalVisible = false">取消</view>
					<view class="gf-btn gf-btn-primary" @click="saveServicer">添加</view>
				</view>
			</view>
		</view>
	</view>
	</page-shell>
</template>

<script>
	import {
		getAccountList, addAccount, updateAccount, deleteAccount, getServicerList,
		addServicer, deleteServicer, addContactWay, uploadKfMedia
	} from '@/api/wxkf'
	import { backToEntry } from '@/utils/auth'

	export default {
		data() {
			return {
				tabs: [
					{ key: 'account', label: '客服账号' },
					{ key: 'servicer', label: '接待人员' },
					{ key: 'contact', label: '客服链接' }
				],
				activeTab: 'account',
				accounts: [],
				accountLoading: false,
				accountModalVisible: false,
				accountSaving: false,
				accountForm: { open_kfid: '', name: '', media_id: '', avatarPreview: '' },
				avatarUploading: false,
				servicerAccountId: '',
				servicers: [],
				servicerLoading: false,
				servicerModalVisible: false,
				servicerUserids: '',
				servicerDeptIds: '',
				contactAccountId: '',
				contactScene: '',
				contactUrl: '',
				contactGenerating: false
			}
		},
		computed: {
			accountPickerLabels() {
				return this.accounts.map((a) => a.name + ' (' + String(a.open_kfid || '').slice(-8) + ')')
			},
			accountPickerIndex() {
				return this.accounts.findIndex((a) => a.open_kfid === this.servicerAccountId)
			},
			contactPickerIndex() {
				return this.accounts.findIndex((a) => a.open_kfid === this.contactAccountId)
			},
			servicerAccountLabel() {
				const a = this.accounts.find((x) => x.open_kfid === this.servicerAccountId)
				return a ? a.name + ' (' + String(a.open_kfid).slice(-8) + ')' : ''
			},
			contactAccountLabel() {
				const a = this.accounts.find((x) => x.open_kfid === this.contactAccountId)
				return a ? a.name + ' (' + String(a.open_kfid).slice(-8) + ')' : ''
			}
		},
		onLoad() { this.loadAccounts() },
		methods: {
			goBack() { backToEntry() },
			switchTab(key) { this.activeTab = key },
			avatarUrl(url) {
				const s = String(url || '')
				return s.indexOf('http://') === 0 ? 'https://' + s.slice(7) : s
			},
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
			// ---- 客服账号 ----
			async loadAccounts() {
				this.accountLoading = true
				try {
					const res = await getAccountList()
					this.accounts = (res && res.items) || []
					const exists = this.accounts.some((a) => a.open_kfid === this.servicerAccountId)
					if (this.servicerAccountId && !exists) { this.servicerAccountId = ''; this.servicers = [] }
				} catch (e) {
					this.accounts = []
				} finally {
					this.accountLoading = false
				}
			},
			openAccountModal(record) {
				this.accountForm = record ? {
					open_kfid: record.open_kfid || '', name: record.name || '',
					media_id: record.media_id || '', avatarPreview: record.avatar || ''
				} : { open_kfid: '', name: '', media_id: '', avatarPreview: '' }
				this.accountModalVisible = true
			},
			chooseAvatar() {
				if (this.avatarUploading) return
				uni.chooseImage({
					count: 1,
					sizeType: ['compressed'],
					success: (r) => {
						const path = (r.tempFilePaths || [])[0]
						if (!path) return
						const f = (r.tempFiles || [])[0]
						if (f && f.size && f.size > 2 * 1024 * 1024) {
							uni.showToast({ title: '头像不能超过 2MB', icon: 'none' })
							return
						}
						this.avatarUploading = true
						uploadKfMedia(path, { type: 'image' }, 'file').then((d) => {
							if (!d || !d.media_id) throw new Error('未获取到 media_id')
							this.accountForm.media_id = d.media_id
							this.accountForm.avatarPreview = path
							uni.showToast({ title: '头像上传成功', icon: 'success' })
						}).catch((e) => {
							uni.showToast({ title: (e && e.message) || '头像上传失败', icon: 'none' })
						}).finally(() => { this.avatarUploading = false })
					},
					fail: (err) => {
						uni.showToast({
							title: "" + err.errMsg,
							icon: "none"
						})
					}
				})
			},
			async saveAccount() {
				if (this.accountSaving) return
				const name = (this.accountForm.name || '').trim()
				if (!name) { uni.showToast({ title: '请输入客服名称', icon: 'none' }); return }
				this.accountSaving = true
				try {
					const id = this.accountForm.open_kfid
					if (id) {
						await updateAccount({ open_kfid: id, name, media_id: this.accountForm.media_id || '' })
						uni.showToast({ title: '修改成功', icon: 'success' })
					} else {
						const d = await addAccount({ name, media_id: this.accountForm.media_id || '' })
						uni.showToast({ title: '添加成功 ' + ((d && d.open_kfid) || ''), icon: 'none' })
					}
					this.accountModalVisible = false
					await this.loadAccounts()
				} catch (e) {
				} finally {
					this.accountSaving = false
				}
			},
			deleteAccount(a) {
				uni.showModal({
					title: '确认删除',
					content: '确定删除客服账号「' + (a.name || '') + '」吗？',
					success: async (r) => {
						if (!r.confirm) return
						try {
							await deleteAccount({ open_kfid: a.open_kfid })
							uni.showToast({ title: '删除成功', icon: 'success' })
							await this.loadAccounts()
						} catch (e) {}
					}
				})
			},
			// ---- 接待人员 ----
			switchServicer(a) {
				this.activeTab = 'servicer'
				this.servicerAccountId = a.open_kfid
				this.loadServicers()
			},
			onServicerPick(e) {
				const i = Number(e.detail.value)
				const a = this.accounts[i]
				this.servicerAccountId = a ? a.open_kfid : ''
				this.loadServicers()
			},
			onContactPick(e) {
				const i = Number(e.detail.value)
				const a = this.accounts[i]
				this.contactAccountId = a ? a.open_kfid : ''
				this.contactUrl = ''
			},
			async loadServicers() {
				if (!this.servicerAccountId) return
				this.servicerLoading = true
				try {
					const res = await getServicerList({ open_kfid: this.servicerAccountId })
					this.servicers = (res && res.items) || []
				} catch (e) {
					this.servicers = []
				} finally {
					this.servicerLoading = false
				}
			},
			openServicerModal() {
				if (!this.servicerAccountId) return
				this.servicerUserids = ''
				this.servicerDeptIds = ''
				this.servicerModalVisible = true
			},
			async saveServicer() {
				const userid_list = String(this.servicerUserids || '').split(',').map((s) => s.trim()).filter(Boolean)
				const department_id_list = String(this.servicerDeptIds || '').split(',')
					.map((s) => parseInt(s.trim(), 10)).filter((n) => !isNaN(n))
				if (!userid_list.length && !department_id_list.length) {
					uni.showToast({ title: '请至少填写一个 UserID 或部门 ID', icon: 'none' })
					return
				}
				try {
					await addServicer({ open_kfid: this.servicerAccountId, userid_list, department_id_list })
					this.servicerModalVisible = false
					uni.showToast({ title: '添加成功', icon: 'success' })
					await this.loadServicers()
				} catch (e) {}
			},
			deleteServicer(s) {
				uni.showModal({
					title: '确认移除',
					content: '确定移除接待人员吗？',
					success: async (r) => {
						if (!r.confirm) return
						try {
							await deleteServicer({
								open_kfid: this.servicerAccountId,
								userid_list: s.userid ? [s.userid] : [],
								department_id_list: s.department_id ? [s.department_id] : []
							})
							uni.showToast({ title: '已移除', icon: 'success' })
							await this.loadServicers()
						} catch (e) {}
					}
				})
			},
			// ---- 联系我链接 ----
			async generateContact() {
				if (!this.contactAccountId || this.contactGenerating) return
				const scene = (this.contactScene || '').trim()
				if (scene && !/^[A-Za-z0-9_-]{0,32}$/.test(scene)) {
					uni.showToast({ title: '场景值仅支持字母数字 _ - 且≤32位', icon: 'none' })
					return
				}
				this.contactGenerating = true
				try {
					const d = await addContactWay({ open_kfid: this.contactAccountId, scene })
					this.contactUrl = (d && d.url) || ''
					if (this.contactUrl) uni.showToast({ title: '链接生成成功', icon: 'success' })
					else uni.showToast({ title: '未返回链接，请检查账号配置', icon: 'none' })
				} catch (e) {
				} finally {
					this.contactGenerating = false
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
	.req { color: $gf-cinnabar; }
	.mono { font-family: 'Courier New', monospace; font-size: 21rpx; }

	.tab-bar { flex-shrink: 0; display: flex; gap: 12rpx; padding: 16rpx 28rpx; }
	.tab-item {
		flex: 1; text-align: center; padding: 14rpx 0;
		font-size: 24rpx; color: $gf-ink-2;
		border: 1rpx solid $gf-line; border-radius: 8rpx; background: $gf-card;
	}
	.tab-item.on { color: #fdf6e6; background: $gf-cinnabar; border-color: $gf-gold; }

	.tool-bar { display: flex; gap: 14rpx; margin-bottom: 20rpx; }
	.tool-bar .gf-btn { padding: 0 24rpx; height: 64rpx; line-height: 64rpx; font-size: 23rpx; }
	.disabled { opacity: 0.45; }
	.full-btn { width: 100%; height: 76rpx; line-height: 76rpx; font-size: 25rpx; }

	.list-card { margin-bottom: 16rpx; padding: 20rpx; }
	.row-head { display: flex; align-items: center; gap: 16rpx; }
	.row-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6rpx; }
	.row-title { font-size: 26rpx; font-weight: 600; color: $gf-ink; word-break: break-all; }
	.row-sub { font-size: 20rpx; color: $gf-ink-3; word-break: break-all; }
	.tag-row { display: flex; gap: 10rpx; margin-top: 6rpx; }
	.avatar {
		flex-shrink: 0; width: 72rpx; height: 72rpx; border-radius: 10rpx;
		background: $gf-indigo; color: #fdf6e6; font-size: 30rpx;
		display: flex; align-items: center; justify-content: center; overflow: hidden;
	}
	.avatar-img { width: 100%; height: 100%; display: block; }
	.row-acts { display: flex; gap: 12rpx; margin-top: 18rpx; }
	.mini-btn {
		padding: 8rpx 18rpx; font-size: 21rpx; color: $gf-ink-2;
		border: 1rpx solid $gf-line; border-radius: 8rpx;
	}
	.mini-btn.danger { color: $gf-cinnabar; }

	.gf-field { padding: 14rpx 0; }
	.picker-val { line-height: 48rpx; min-height: 48rpx; }
	.field-tip { display: block; padding: 6rpx 0 12rpx; font-size: 20rpx; color: $gf-ink-3; }
	.link-card { margin-top: 20rpx; padding: 20rpx; display: flex; flex-direction: column; gap: 14rpx; }
	.link-url { font-size: 22rpx; line-height: 1.6; color: $gf-indigo; word-break: break-all; }
	.link-card .gf-btn { align-self: flex-start; padding: 0 28rpx; height: 60rpx; line-height: 60rpx; font-size: 22rpx; }

	.gf-sheet { width: calc(100% - 64rpx); max-height: 78vh; }	/* .gf-sheet-bd max-height 由 a11y.scss 全局兜底 */
	.gf-sheet-ft .gf-btn { flex: 1; }
	.avatar-upload {
		margin-top: 10rpx; width: 160rpx; height: 160rpx; border-radius: 12rpx;
		border: 2rpx dashed $gf-line; background: rgba(58, 74, 82, 0.04);
		display: flex; align-items: center; justify-content: center; text-align: center;
		font-size: 21rpx; color: $gf-ink-3; overflow: hidden;
	}
	.avatar-preview { width: 100%; height: 100%; display: block; }
	.gf-textarea { min-height: 140rpx; }
</style>
