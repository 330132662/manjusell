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

				<!-- ===== 学员中心入口：微信静默登录（后端拿到 unionid 即成功）进入视频上传 ===== -->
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

				<!-- ===== 分享给好友（小程序 open-type=share 触发 onShareAppMessage） ===== -->
				<!-- #ifdef MP-WEIXIN -->
				<button class="share-btn" open-type="share">
					<text class="share-btn-ico">➦</text>
					<text>分享给好友</text>
				</button>
				<!-- #endif -->
				<!-- 联系技术老师（企微「联系我」插件卡片）已迁移至 pages/contact-teacher/index -->
			</view>
		</scroll-view>

	</view>
</template>

<script>
	import {
		goLoginPage,
		HOME_PAGE,
		ENTRY_PAGE,
		STUDENT_UPLOAD_PAGE,
		getValidSession,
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
		wxLoginTicket
		// 头像/昵称不再强制：uni.login 拿到 code 换 unionid 即算登录成功。
		// saveStudentProfile / wxUpload 保留在 api 中供后续「完善资料」入口使用，此处不再调用。
	} from '@/api'

	export default {
		// #ifdef MP-WEIXIN
		// 分享给好友：声明回调后，右上角胶囊「… → 转发给好友」才可用
		// 短链/带参路径仅正式版有效；体验版、开发版菜单项为灰态（微信限制）
		onShareAppMessage() {
			return {
				title: '鼎耀工作台 · 学员中心',
				path: '/pages/not-logged/index',
				imageUrl: COS_VIDEO_POSTER && /^https?:\/\//i.test(COS_VIDEO_POSTER) ? COS_VIDEO_POSTER : ''
			}
		},
		// 分享到朋友圈（需在小程序后台开启「朋友圈分享」能力）
		onShareTimeline() {
			return {
				title: '鼎耀工作台 · 学员中心',
				query: ''
			}
		},
		// #endif
		onLoad(options) {
			// #ifdef H5
			// 服务号网页授权回跳：URL 上带一次性 ticket，换登录态后直接进视频上传页
			const ticket = this.readH5Ticket(options)
			if (ticket) {
				this.exchangeTicketAndGo(ticket)
				return
			}
			// #endif
			// 已登录管理员不应停留在公共页 -> 进功能选择页；
			// 学员允许停留公共页（看公告/视频、分享、重新登录），不再强制弹回上传页
			const session = getValidSession()
			if (session && session.role === 'admin') {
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
				// 静默登录中的防重复点击标记（不再弹授权层）
				studentLogging: false,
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

			/* ============ 学员中心：微信静默登录（unionid 即登录凭据，头像昵称不强制） ============ */
			onStudentCardTap() {
				if (this.studentLogging) return
				// #ifdef MP-WEIXIN
				this.miniappStudentLogin()
				// #endif
				// #ifndef MP-WEIXIN
				this.h5StudentLogin()
				// #endif
			},
			// 小程序：uni.login 换 code -> 后端 code2session 拿 openid/unionid -> 签发 token。
			// 不弹授权层、不要求头像昵称：拿到 token（后端已拿到 unionid）即登录成功。
			async miniappStudentLogin() {
				this.studentLogging = true
				uni.showLoading({
					title: ""
				})
				try {
					const loginRes = await uni.login({
						provider: 'weixin'
					})
					const code = (loginRes && loginRes.code) || ((loginRes || [])[0] || {}).code

					if (!code) {
						uni.hideLoading()
						throw new Error('获取微信登录凭证失败')
					}

					uni.showLoading({
						title: ""
					})
					const res = await miniappLogin(code)

					if (!res || !res.token) {
						throw new Error('登录失败，请重试');
						uni.hideLoading();
					}
					// 后端按角色组识别为管理员（微信身份绑定 gf_admin 且有角色组）：
					// 落管理员会话（admin_token + 兼容键），进功能切换页而非学员上传页
					if (res.is_admin && res.admin_token) {
						setLoginSession('admin', res.admin_token, {
							studentToken: res.token,
							uid: res.uid,
							sessionId: res.openid || res.union_id
						})
						if (res.uid) uni.setStorageSync('uid', res.uid)
						uni.showToast({
							title: '管理员登录成功',
							icon: 'success'
						})
						setTimeout(() => {
							uni.reLaunch({
								url: ENTRY_PAGE
							})
						}, 500)
						return
					}
					// 普通学员：落学员会话（student_token + login_role=student）
					// union_id 是客服端「外部视频」列表的关联键，务必落缓存
					setLoginSession('student', res.token, {
						uid: res.uid,
						sessionId: res.openid || res.union_id
					})
					if (res.uid) uni.setStorageSync('uid', res.uid)
					if (res.openid) uni.setStorageSync('openid', res.openid)
					if (res.union_id) uni.setStorageSync('union_id', res.union_id)
					// 头像/昵称若后端有（如服务号 snsapi_userinfo），仅作展示缓存；没有则用上传页默认「微信学员」
					if (res.nickname || res.avatar) {
						uni.setStorageSync('student_profile', {
							nickname: res.nickname || '',
							avatar: res.avatar || ''
						})
					}
					uni.showToast({
						title: '登录成功',
						icon: 'success'
					})
					setTimeout(() => {
						uni.navigateTo({
							url: STUDENT_UPLOAD_PAGE
						})
					}, 500)
				} catch (e) {
					uni.showToast({
						title: (e && e.message) || '登录失败，请重试',
						icon: 'none'
					})
				} finally {
					this.studentLogging = false
				}
			},
			// H5：服务号网页授权（scope=snsapi_userinfo 可直接拿到头像昵称），回跳本页带 ticket
			h5StudentLogin() {
				// #ifdef H5
				const ua = (navigator.userAgent || '').toLowerCase()
				if (ua.indexOf('micromessenger') === -1) {
					uni.showToast({
						title: '请在微信中打开后登录',
						icon: 'none'
					})
					return
				}
				const back = window.location.href
				window.location.href = getWxLoginUrl(back)
				// #endif
				// #ifndef H5
				uni.showToast({
					title: '当前环境暂不支持微信授权',
					icon: 'none'
				})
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
						setLoginSession('admin', res.admin_token, {
							studentToken: res.token,
							uid: res.uid,
							sessionId: res.openid || res.union_id
						})
						if (res.uid) uni.setStorageSync('uid', res.uid)
						if (res.openid) uni.setStorageSync('openid', res.openid)
						if (res.union_id) uni.setStorageSync('union_id', res.union_id)
						uni.reLaunch({
							url: ENTRY_PAGE
						})
						return
					}
					setLoginSession('student', res.token, {
						uid: res.uid,
						sessionId: res.openid || res.union_id
					})
					if (res.uid) uni.setStorageSync('uid', res.uid)
					if (res.openid) uni.setStorageSync('openid', res.openid)
					if (res.union_id) uni.setStorageSync('union_id', res.union_id)
					if (res.nickname || res.avatar) {
						uni.setStorageSync('student_profile', {
							nickname: res.nickname || '',
							avatar: res.avatar || ''
						})
					}
					uni.reLaunch({
						url: STUDENT_UPLOAD_PAGE
					})
				} catch (e) {
					uni.showToast({
						title: (e && e.message) || '授权登录失败，请重试',
						icon: 'none'
					})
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

	/* 分享给好友 */
	.share-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 12rpx;
		width: 100%;
		height: 84rpx;
		margin-top: 4rpx;
		font-size: 26rpx;
		color: $gf-ink;
		background: $gf-card;
		border: 1rpx solid $gf-line;
		border-radius: 14rpx;
		line-height: 1;
	}

	.share-btn::after {
		border: none;
	}

	.share-btn-ico {
		font-size: 30rpx;
		color: $gf-cinnabar;
	}
</style>
