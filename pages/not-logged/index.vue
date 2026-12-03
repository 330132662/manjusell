<template>
	<view class="page gf-page" :style="capsuleSafeStyle">
		<view class="gf-topbar">
			<view class="gf-topbar-mid">
				<text class="gf-title">鼎耀工作台</text>
				<!-- <text class="gf-subtitle">公告 · 登录</text> -->
			</view>
			<view class="topbar-holder"></view>
		</view>

		<scroll-view scroll-y class="gf-scroll">
			<view class="gf-pad">
				<!-- ===== 上：公告板（暂时隐藏） ===== -->
				<view v-if="false" class="gf-card board">
					<view class="gf-card-title">
						<text>公告板</text>
						<text class="gf-card-title-sub">{{ notices.length }} 则公告</text>
					</view>

					<view class="board-lead">
						<text class="board-lead-mark">告</text>
						<text class="board-lead-text">欢迎来到企业工作台，如果您是学员，请通过购买渠道联系陪跑老师。</text>
					</view>

					<view v-if="notices.length">
						<view v-for="item in notices" :key="item.id" class="notice"
							:class="{ open: expandedId === item.id }" @click="toggleNotice(item.id)">
							<view class="notice-head">
								<text class="notice-tag" :class="item.tagClass">{{ item.tag }}</text>
								<text class="notice-title">{{ item.title }}</text>
								<text class="notice-arrow">{{ expandedId === item.id ? '收起' : '展开' }}</text>
							</view>
							<text class="notice-date">{{ item.date }}</text>
							<view v-if="expandedId === item.id" class="notice-body">
								<text class="notice-content">{{ item.content }}</text>
							</view>
						</view>
					</view>
					<view v-else class="gf-state small">
						<text class="gf-state-text">暂无公告</text>
					</view>
				</view>

				<!-- ===== 学员中心入口：微信登录授权（头像/昵称）后进入视频上传 ===== -->
				<view class="student-card" @click="onStudentCardTap">
					<view class="login-card-hd">
						<view class="gf-seal student-seal">学</view>
						<view class="login-card-hd-txt">
							<text class="login-card-title">学员中心</text>
							<text class="login-card-sub">课程学习 · 作业上传</text>
						</view>
					</view>
					<text class="login-card-desc">微信授权登录 · 上传学习视频</text>
					<button class="gf-btn-main student-btn">进入学员中心</button>
				</view>

				<!-- ===== 下：登录入口 ===== -->
				<view class="login-card">
					<view class="login-card-hd">
						<view class="gf-seal">播</view>
						<view class="login-card-hd-txt">
							<text class="login-card-title">登录入口</text>
							<text class="login-card-sub">请由此登录工作台</text>
						</view>
					</view>

					<text class="login-card-desc">排班开播 · 客户服务</text>

					<button class="gf-btn-main login-btn" @click="goAnchorLogin">
						进入登录
					</button>
					<!-- <text class="login-hint">请使用账号密码登录，登录后方可进入工作台</text> -->
				</view>

				<!-- <text class="gf-hint gf-hint-c">浏览公告无需登录；如需相关操作，请从上方入口登录。</text> -->

				<!-- ===== 底部：视频播放器（COS 视频，不自动播放） ===== -->
				<view class="gf-card video-card">
					<view class="gf-card-title">
						<text>{{ videoTitle }}</text>
						<text v-if="videoUrl" class="gf-card-title-sub">点击播放</text>
					</view>

					<video v-if="videoUrl" class="video-player" :src="videoUrl" :poster="videoPoster" :autoplay="false"
						:controls="true" :show-play-btn="true" :show-fullscreen-btn="true"
						:enable-progress-gesture="true" object-fit="contain" @error="onVideoError"></video>
					<view v-else class="video-placeholder">
						<text class="video-placeholder-ico">▶</text>
						<text class="video-placeholder-text">视频地址未配置</text>
						<text class="video-placeholder-sub">请在 utils/config.js 填写 COS_VIDEO_URL</text>
					</view>

				</view>
				<!-- 联系技术老师（企微「联系我」插件卡片）已迁移至 pages/contact-teacher/index -->
			</view>
		</scroll-view>

		<!-- ===== 学员微信授权弹层（头像 + 昵称） ===== -->
		<view v-if="authVisible" class="auth-mask" @click="closeAuth">
			<view class="auth-sheet" @click.stop>
				<view class="auth-handle"></view>
				<text class="auth-title">学员微信授权</text>
				<text class="auth-tip">用于识别你的作业视频，头像与昵称将同步给陪跑老师</text>

				<view class="auth-body">
					<!-- 头像：小程序 chooseAvatar 是当前唯一能拿到真实头像的方式 -->
					<button class="auth-avatar-btn" open-type="chooseAvatar" @chooseavatar="onChooseAvatar">
						<image v-if="authAvatar" class="auth-avatar" :src="authAvatar" mode="aspectFill"></image>
						<view v-else class="auth-avatar-empty">
							<text class="auth-avatar-plus">＋</text>
							<text class="auth-avatar-hint">选择头像</text>
						</view>
					</button>

					<view class="auth-field">
						<text class="auth-label">微信昵称</text>
						<input class="auth-input" type="nickname" v-model="authNickname" placeholder="点击获取微信昵称"
							placeholder-class="auth-input-ph" />
					</view>
				</view>

				<button class="gf-btn-main auth-submit" :loading="authLoading" :disabled="authLoading"
					@click="submitStudentLogin">授权并进入</button>
				<text class="auth-cancel" @click="closeAuth">暂不登录</text>
			</view>
		</view>
	</view>
</template>

<script>
	import {
		goLoginPage,
		isLogged,
		HOME_PAGE,
		ENTRY_PAGE,
		setLoginSession
	} from '@/utils/auth'
	import {
		COS_VIDEO_URL,
		COS_VIDEO_POSTER,
		COS_VIDEO_TITLE
	} from '@/utils/config'
	import {
		miniappLogin,
		getWxLoginUrl,
		wxLoginTicket,
		saveStudentProfile,
		wxUpload
	} from '@/api'

	// 学员登录后进入的视频上传页
	const STUDENT_UPLOAD_PAGE = '/pages/student-upload/index'

	export default {
		onLoad(options) {
			// #ifdef H5
			// 服务号网页授权回跳：URL 上带一次性 ticket，换登录态后直接进视频上传页
			const ticket = this.readH5Ticket(options)
			if (ticket) {
				this.exchangeTicketAndGo(ticket)
				return
			}
			// #endif
			// 已登录用户不应停留在未登录页（如冷启动落到首页），直接回工作台
			if (isLogged()) {
				uni.reLaunch({
					url: HOME_PAGE
				})
			}
		},
		data() {
			return {
				expandedId: 0,
				videoUrl: COS_VIDEO_URL,
				videoPoster: COS_VIDEO_POSTER,
				videoTitle: COS_VIDEO_TITLE || '视频介绍',
				// 学员授权弹层
				authVisible: false,
				authLoading: false,
				authAvatar: '',
				authNickname: '',
				notices: [

					{
						id: 3,
						tag: '测评',
						tagClass: 'gf-tag-ink',
						title: '本月结业测评时间安排',
						date: '2026-11-08',
						content: '本月结业测评定于 11 月 28 日 19:00 开始，请留意个人排班与站内提醒，提前做好复习准备。'
					},

				]
			}
		},
		methods: {
			toggleNotice(id) {
				this.expandedId = this.expandedId === id ? 0 : id
			},
			goAnchorLogin() {
				goLoginPage()
			},
			onVideoError() {
				uni.showToast({
					title: '视频加载失败，请稍后重试',
					icon: 'none'
				})
			},

			/* ============ 学员中心：微信登录 + 头像昵称授权 ============ */
			onStudentCardTap() {
				// #ifdef MP-WEIXIN
				this.openAuth()
				// #endif
				// #ifndef MP-WEIXIN
				this.h5StudentLogin()
				// #endif
			},
			openAuth() {
				this.authVisible = true
			},
			closeAuth() {
				if (this.authLoading) return
				this.authVisible = false
			},
			// chooseAvatar 回调：拿到的是本地临时路径，登录时再上传
			onChooseAvatar(e) {
				const url = (e && e.detail && e.detail.avatarUrl) || ''
				if (url) this.authAvatar = url
			},
			// 小程序：uni.login 换 token -> 上传头像 -> 落昵称头像 -> 进上传页
			async submitStudentLogin() {
				if (this.authLoading) return
				const nickname = String(this.authNickname || '').trim()
				if (!nickname) {
					uni.showToast({ title: '请填写微信昵称', icon: 'none' })
					return
				}
				this.authLoading = true
				try {
					const loginRes = await uni.login({ provider: 'weixin' })
					const code = (loginRes && loginRes.code) || ((loginRes || [])[0] || {}).code
					if (!code) throw new Error('获取微信登录凭证失败')
					const res = await miniappLogin(code)
					if (!res || !res.token) throw new Error('登录失败，请重试')
					// 后端按角色组识别为管理员（微信身份绑定 gf_admin 且有角色组）：
					// 落管理员会话（admin_token + 兼容键），进功能切换页而非学员上传页
					if (res.is_admin && res.admin_token) {
						setLoginSession('admin', res.admin_token, { studentToken: res.token })
						if (res.uid) uni.setStorageSync('uid', res.uid)
						this.authVisible = false
						uni.showToast({ title: '管理员登录成功', icon: 'success' })
						setTimeout(() => {
							uni.reLaunch({ url: ENTRY_PAGE })
						}, 500)
						return
					}
					// 普通学员：落学员会话（student_token + login_role=student）
					setLoginSession('student', res.token)
					if (res.uid) uni.setStorageSync('uid', res.uid)
					if (res.openid) uni.setStorageSync('openid', res.openid)
					if (res.union_id) uni.setStorageSync('union_id', res.union_id)

					// 头像：本地临时文件需先上传换成可访问 URL（后台附件列表同样可见）
					let avatarUrl = this.authAvatar || ''
					if (avatarUrl && !/^https?:\/\//i.test(avatarUrl)) {
						try {
							const extMatch = /\.(png|jpe?g|webp)$/i.exec(avatarUrl)
							const ext = extMatch ? extMatch[0].toLowerCase() : '.png'
							const up = await wxUpload(avatarUrl, 'image', 'avatar' + ext)
							avatarUrl = (up && up.url) || ''
						} catch (e) {
							avatarUrl = ''
						}
					}
					await saveStudentProfile({ nickname, avatar: avatarUrl })
					uni.setStorageSync('student_profile', { nickname, avatar: avatarUrl })

					this.authVisible = false
					uni.showToast({ title: '登录成功', icon: 'success' })
					setTimeout(() => {
						uni.navigateTo({ url: STUDENT_UPLOAD_PAGE })
					}, 500)
				} catch (e) {
					uni.showToast({ title: (e && e.message) || '登录失败，请重试', icon: 'none' })
				} finally {
					this.authLoading = false
				}
			},
			// H5：服务号网页授权（scope=snsapi_userinfo 可直接拿到头像昵称），回跳本页带 ticket
			h5StudentLogin() {
				// #ifdef H5
				const ua = (navigator.userAgent || '').toLowerCase()
				if (ua.indexOf('micromessenger') === -1) {
					uni.showToast({ title: '请在微信中打开后登录', icon: 'none' })
					return
				}
				const back = window.location.href
				window.location.href = getWxLoginUrl(back)
				// #endif
				// #ifndef H5
				uni.showToast({ title: '当前环境暂不支持微信授权', icon: 'none' })
				// #endif
			},
			readH5Ticket(options) {
				// #ifdef H5
				try {
					const fromOptions = options && options.ticket
					if (fromOptions) return decodeURIComponent(fromOptions)
					const hash = window.location.hash || ''
					const qIdx = hash.indexOf('?')
					if (qIdx === -1) return ''
					const params = new URLSearchParams(hash.substring(qIdx + 1))
					return params.get('ticket') || ''
				} catch (e) {
					return ''
				}
				// #endif
				// #ifndef H5
				return ''
				// #endif
			},
			async exchangeTicketAndGo(ticket) {
				try {
					const res = await wxLoginTicket(ticket)
					if (!res || !res.token) throw new Error('登录票据无效')
					// H5 服务号授权同样走角色组识别：管理员进功能切换页，学员进上传页
					if (res.is_admin && res.admin_token) {
						setLoginSession('admin', res.admin_token, { studentToken: res.token })
						if (res.uid) uni.setStorageSync('uid', res.uid)
						if (res.openid) uni.setStorageSync('openid', res.openid)
						if (res.union_id) uni.setStorageSync('union_id', res.union_id)
						uni.reLaunch({ url: ENTRY_PAGE })
						return
					}
					setLoginSession('student', res.token)
					if (res.uid) uni.setStorageSync('uid', res.uid)
					if (res.openid) uni.setStorageSync('openid', res.openid)
					if (res.union_id) uni.setStorageSync('union_id', res.union_id)
					if (res.nickname || res.avatar) {
						uni.setStorageSync('student_profile', {
							nickname: res.nickname || '',
							avatar: res.avatar || ''
						})
					}
					uni.reLaunch({ url: STUDENT_UPLOAD_PAGE })
				} catch (e) {
					uni.showToast({ title: (e && e.message) || '授权登录失败，请重试', icon: 'none' })
				}
			},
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

	/* 公告板 */
	.board-lead {
		display: flex;
		align-items: flex-start;
		gap: 14rpx;
		padding: 16rpx 18rpx;
		margin-bottom: 8rpx;
		background: rgba(201, 162, 75, 0.1);
		border: 1rpx solid $gf-line-soft;
		border-radius: 10rpx;
	}

	.board-lead-mark {
		flex-shrink: 0;
		width: 40rpx;
		height: 40rpx;
		line-height: 40rpx;
		text-align: center;
		font-size: 22rpx;
		font-weight: 700;
		color: $gf-cinnabar;
		border: 2rpx solid $gf-cinnabar;
		border-radius: 6rpx;
		background: rgba(178, 58, 46, 0.06);
	}

	.board-lead-text {
		flex: 1;
		font-size: 23rpx;
		line-height: 1.6;
		color: $gf-ink-2;
	}

	.notice {
		padding: 20rpx 4rpx;
		border-bottom: 1rpx solid $gf-line-soft;
	}

	.notice-head {
		display: flex;
		align-items: center;
		gap: 12rpx;
	}

	.notice-tag {
		flex-shrink: 0;
		display: inline-flex;
		align-items: center;
		height: 38rpx;
		padding: 0 14rpx;
		border-radius: 6rpx;
		font-size: 20rpx;
		line-height: 1;
		letter-spacing: 1rpx;
	}

	.notice-title {
		flex: 1;
		font-size: 27rpx;
		font-weight: 600;
		color: $gf-ink;
		line-height: 1.4;
	}

	.notice-arrow {
		flex-shrink: 0;
		font-size: 21rpx;
		color: $gf-ink-3;
	}

	.notice-date {
		display: block;
		margin-top: 10rpx;
		margin-left: 2rpx;
		font-size: 21rpx;
		color: $gf-ink-3;
	}

	.notice-body {
		margin-top: 14rpx;
		padding: 16rpx 18rpx;
		background: rgba(255, 255, 255, 0.7);
		border-left: 4rpx solid $gf-gold;
		border-radius: 0 8rpx 8rpx 0;
	}

	.notice-content {
		font-size: 24rpx;
		line-height: 1.7;
		color: $gf-ink-2;
	}

	/* 学员中心入口 */
	.student-card {
		position: relative;
		background: $gf-card;
		border: 1rpx solid $gf-line;
		border-radius: 18rpx;
		padding: 30rpx 28rpx 28rpx;
		margin-bottom: 22rpx;
		box-shadow: 0 8rpx 24rpx rgba(58, 74, 82, 0.08);
		overflow: hidden;
	}

	.student-card::before {
		content: '';
		position: absolute;
		left: 0;
		top: 0;
		width: 100%;
		height: 6rpx;
		background: linear-gradient(90deg, $gf-ink 0%, $gf-gold 60%, rgba(201, 162, 75, 0.2) 100%);
	}

	.student-seal {
		background: rgba(58, 74, 82, 0.08);
		border-color: $gf-ink;
		color: $gf-ink;
	}

	.student-btn {
		width: 100%;
		background: linear-gradient(90deg, $gf-ink 0%, #2e3a41 100%);
	}

	/* 登录入口 */
	.login-card {
		position: relative;
		background: $gf-card;
		border: 1rpx solid $gf-line;
		border-radius: 18rpx;
		padding: 30rpx 28rpx 28rpx;
		margin-bottom: 22rpx;
		box-shadow: 0 8rpx 24rpx rgba(178, 58, 46, 0.08);
		overflow: hidden;
	}

	.login-card::before {
		content: '';
		position: absolute;
		left: 0;
		top: 0;
		width: 100%;
		height: 6rpx;
		background: linear-gradient(90deg, $gf-cinnabar 0%, $gf-gold 60%, rgba(201, 162, 75, 0.2) 100%);
	}

	.login-card-hd {
		display: flex;
		align-items: center;
		gap: 16rpx;
	}

	.login-card-hd-txt {
		display: flex;
		flex-direction: column;
		gap: 6rpx;
	}

	.login-card-title {
		font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', serif;
		font-size: 34rpx;
		font-weight: 700;
		color: $gf-ink;
		letter-spacing: 2rpx;
	}

	.login-card-sub {
		font-size: 22rpx;
		color: $gf-ink-3;
	}

	.login-card-desc {
		display: block;
		margin: 20rpx 0 24rpx;
		font-size: 24rpx;
		line-height: 1.6;
		color: $gf-ink-2;
	}

	.login-btn {
		width: 100%;
	}

	.login-hint {
		display: block;
		margin-top: 18rpx;
		text-align: center;
		font-size: 20rpx;
		color: $gf-ink-3;
	}

	/* 视频播放器 */
	.video-card {
		padding-bottom: 20rpx;
	}

	.video-player {
		display: block;
		width: 100%;
		/* rpx 随屏宽等比缩放，接近 16:9；不用 padding 撑高以兼容小程序/App 原生 video */
		height: 390rpx;
		background: #000;
		border-radius: 10rpx;
	}

	.video-placeholder {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		height: 360rpx;
		background: rgba(58, 74, 82, 0.06);
		border: 1rpx dashed $gf-line;
		border-radius: 10rpx;
	}

	.video-placeholder-ico {
		width: 80rpx;
		height: 80rpx;
		line-height: 80rpx;
		text-align: center;
		border-radius: 50%;
		border: 2rpx solid $gf-line;
		font-size: 34rpx;
		color: $gf-cinnabar;
		padding-left: 4rpx;
	}

	.video-placeholder-text {
		margin-top: 18rpx;
		font-size: 26rpx;
		color: $gf-ink-2;
	}

	.video-placeholder-sub {
		margin-top: 8rpx;
		font-size: 20rpx;
		color: $gf-ink-3;
	}

	/* ===== 学员微信授权弹层 ===== */
	.auth-mask {
		position: fixed;
		left: 0;
		top: 0;
		right: 0;
		bottom: 0;
		z-index: 99;
		display: flex;
		align-items: flex-end;
		background: rgba(26, 24, 21, 0.45);
	}

	.auth-sheet {
		width: 100%;
		padding: 20rpx 36rpx calc(32rpx + env(safe-area-inset-bottom));
		background: $gf-paper;
		border-radius: 24rpx 24rpx 0 0;
		border-top: 2rpx solid $gf-gold;
		box-shadow: 0 -12rpx 32rpx rgba(26, 24, 21, 0.16);
	}

	.auth-handle {
		width: 72rpx;
		height: 8rpx;
		margin: 0 auto 22rpx;
		border-radius: 8rpx;
		background: rgba(201, 162, 75, 0.5);
	}

	.auth-title {
		display: block;
		text-align: center;
		font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', serif;
		font-size: 36rpx;
		font-weight: 700;
		color: $gf-ink;
		letter-spacing: 2rpx;
	}

	.auth-tip {
		display: block;
		margin: 12rpx 0 26rpx;
		text-align: center;
		font-size: 22rpx;
		line-height: 1.6;
		color: $gf-ink-3;
	}

	.auth-body {
		display: flex;
		align-items: center;
		gap: 24rpx;
		padding: 22rpx 20rpx;
		background: $gf-card;
		border: 1rpx solid $gf-line;
		border-radius: 16rpx;
	}

	.auth-avatar-btn {
		flex-shrink: 0;
		width: 128rpx;
		height: 128rpx;
		padding: 0;
		margin: 0;
		line-height: 1;
		border-radius: 50%;
		overflow: hidden;
		background: rgba(201, 162, 75, 0.1);
		border: 2rpx solid $gf-gold;
	}

	.auth-avatar-btn::after {
		border: none;
	}

	.auth-avatar {
		width: 128rpx;
		height: 128rpx;
		display: block;
	}

	.auth-avatar-empty {
		width: 100%;
		height: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
	}

	.auth-avatar-plus {
		font-size: 40rpx;
		line-height: 1;
		color: $gf-gold;
	}

	.auth-avatar-hint {
		margin-top: 6rpx;
		font-size: 18rpx;
		color: $gf-ink-3;
	}

	.auth-field {
		flex: 1;
		min-width: 0;
	}

	.auth-label {
		display: block;
		font-size: 22rpx;
		color: $gf-ink-3;
	}

	.auth-input {
		margin-top: 10rpx;
		height: 68rpx;
		padding: 0 18rpx;
		font-size: 28rpx;
		color: $gf-ink;
		background: rgba(255, 255, 255, 0.9);
		border: 1rpx solid $gf-line-soft;
		border-radius: 10rpx;
	}

	.auth-input-ph {
		color: $gf-ink-3;
		font-size: 26rpx;
	}

	.auth-submit {
		width: 100%;
		margin-top: 28rpx;
	}

	.auth-cancel {
		display: block;
		margin-top: 18rpx;
		text-align: center;
		font-size: 22rpx;
		color: $gf-ink-3;
	}
</style>
