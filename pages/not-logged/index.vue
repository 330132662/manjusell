<template>
	<page-shell>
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
								<!-- <text class="login-card-sub">课程学习 · 作业上传</text> -->
							</view>
							<view class="card-enter-btn student-btn">进入学员中心</view>
						</view>
						<text class="login-card-desc">微信授权登录 · 上传学习视频</text>
					</view>

					<!-- ===== 下：登录入口 ===== -->
					<view class="login-card">
						<view class="login-card-hd">
							<view class="gf-seal">内部</view>
							<view class="login-card-hd-txt">
								<text class="login-card-title">登录入口</text>
								<!-- <text class="login-card-sub">请由此登录工作台</text> -->
							</view>
							<view class="card-enter-btn login-btn" @click="goAnchorLogin">进入登录</view>
						</view>

						<text class="login-card-desc">排班开播 · 客户服务</text>
						<!-- <text class="login-hint">请使用账号密码登录，登录后方可进入工作台</text> -->
					</view>
					<view class="login-card" @click="publicPage()">
						鼎耀AI教育公众站点-->
					</view>
					<!-- <text class="gf-hint gf-hint-c">浏览公告无需登录；如需相关操作，请从上方入口登录。</text> -->

					<!-- ===== 底部：视频播放器（COS 视频，不自动播放） ===== -->
					<view class="gf-card video-card">
						<view class="gf-card-title">
							<text>{{ videoTitle }}</text>
							<text v-if="videoUrl" class="gf-card-title-sub">点击播放</text>
						</view>

						<video v-if="videoUrl" class="video-player" :src="videoUrl" :poster="videoPoster"
							:autoplay="false" :controls="true" :show-play-btn="true" :show-fullscreen-btn="true"
							:enable-progress-gesture="true" object-fit="contain" @error="onVideoError"></video>
						<view v-else class="video-placeholder">
							<text class="video-placeholder-ico">▶</text>
							<text class="video-placeholder-text">视频地址未配置</text>
							<text class="video-placeholder-sub">请在 utils/config.js 填写 COS_VIDEO_URL</text>
						</view>

					</view>

					<!-- ===== 字体大小调节 ===== -->
					<view class="font-scale-entry" @click="openFontScale">
						<view class="fse-ico">字</view>
						<view class="fse-main">
							<text class="fse-t">字体大小</text>
							<text class="fse-d">当前 · {{ fontScaleLevelLabel() }} · {{ fontScale.toFixed(2) }}x</text>
						</view>
						<text class="fse-go">›</text>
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

			<!-- 字体大小设置弹窗 -->
			<view v-if="fontScaleVisible" class="gf-mask" @click="fontScaleVisible = false">
				<view class="gf-sheet" @click.stop>
					<view class="gf-sheet-hd"><text>字体大小</text><text class="gf-sheet-x"
							@click="fontScaleVisible = false">✕</text></view>
					<view class="gf-sheet-bd font-scale-bd">
						<!-- 预览区 -->
						<view class="fs-preview">
							<text class="fs-preview-name" :style="{ fontSize: scaleRpx(34) }">鼎耀工作台 · 登录入口</text>
							<text class="fs-preview-msg" :style="{ fontSize: scaleRpx(24) }">点击下方按钮进入相应功能模块。</text>
							<text class="fs-preview-time" :style="{ fontSize: scaleRpx(20) }">当前档位 ·
								{{ fontScaleLevelLabel() }} · {{ fontScale.toFixed(2) }}x</text>
						</view>
						<!-- 横向 5 档 -->
						<view class="fs-slider">
							<view v-for="(lv, i) in fontScaleLevels()" :key="i" class="fs-dot"
								:class="{ on: fontScaleLevelIndex() === i }" @click="chooseFontScaleLevel(i)">
								<view class="fs-circle">
									<text :style="{ fontSize: scaleRpx(14 + i * 2) }">A</text>
								</view>
								<text class="fs-dot-label">{{ lv.label }}</text>
							</view>
						</view>
						<!-- 恢复默认 -->
						<view class="fs-reset" @click="chooseFontScaleLevel(0)">恢复默认（标准 1.0x）</view>
					</view>
					<view class="gf-sheet-ft">
						<view class="gf-btn gf-btn-ghost" @click="fontScaleVisible = false">完成</view>
					</view>
				</view>
			</view>
			<view class="font-scale-entry" style="margin-inline: 20rpx;">工业和信息化部 备案号 鲁ICP备2026027590号-2X</view>
		</view>
	</page-shell>
</template>

<script>
	import {
		goLoginPage,
		LOGIN_GATE_PAGE,
		HOME_PAGE,
		ENTRY_PAGE,
		STUDENT_UPLOAD_PAGE,
		getValidSession,
		setLoginSession,
		normalizeAdminToken
	} from '@/utils/auth'
	import {
		COS_VIDEO_URL,
		COS_VIDEO_POSTER,
		COS_VIDEO_TITLE,
		STUDENT_MINI_APP_ID,
		STUDENT_MINI_APP_PATH,
		STUDENT_MINI_APP_ENV_VERSION,
		STUDENT_MINI_APP_SOURCE
	} from '@/utils/config'
	import {
		miniappLogin,
		getWxLoginUrl,
		wxLoginTicket
		// 头像/昵称不再强制：uni.login 拿到 code 换 unionid 即算登录成功。
		// saveStudentProfile / wxUpload 保留在 api 中供后续「完善资料」入口使用，此处不再调用。
	} from '@/api'
	import { createSsoTicket } from '@/utils/sso'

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
			// 登录后回跳目标（H5：守卫拦截 / 接口 401 跳转时携带的 redirect）
			this.redirect = this.readRedirect(options)
			// #ifdef H5
			// 服务号网页授权回跳：URL 上带一次性 ticket，换登录态后回 redirect 或默认落地页
			const ticket = this.readH5Ticket(options)
			if (ticket) {
				this.exchangeTicketAndGo(ticket)
				return
			}
			// #endif
			// 已登录管理员不应停留在公共页 -> 进功能选择页（有 redirect 则优先回原页）；
			// 学员允许停留公共页（看公告/视频、分享、重新登录），不再强制弹回上传页
			const session = getValidSession()
			if (session && session.role === 'admin') {
				uni.reLaunch({
					url: this.redirect || HOME_PAGE
				})
			}
		},
		onShow() {
			// #ifdef MP-WEIXIN
			// 跳转外部小程序必须由点击手势同步触发，票据只能提前取好；
			// 票据 60 秒有效，页面每次展示时预取一次即可（未登录时方法内部直接跳过）。
			this.prefetchSsoCode()
			// #endif
		},
		data() {
			return {
				// 登录成功后的回跳目标（站内路径），空则走各身份的默认落地页
				redirect: '',
				// 跳转学员小程序用的一次性票据及取票时间（票据 60 秒过期）
				ssoCode: '',
				ssoCodeAt: 0,
				expandedId: 0,
				videoUrl: COS_VIDEO_URL,
				videoPoster: COS_VIDEO_POSTER,
				videoTitle: COS_VIDEO_TITLE || '视频介绍',
				// 静默登录中的防重复点击标记（不再弹授权层）
				studentLogging: false,
				// 跳转外部小程序的防重复点击标记
				studentOpening: false,
				fontScaleVisible: false,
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
			publicPage() {
				uni.navigateTo({
					url: "/pagesWeb/portal/index",
					fail: (f) => {
						// 小程序端该页面未注册（#ifdef H5 已排除），会走到这里，属预期
						console.warn('[portal] 跳转失败', f)
					}
				})
			},
			toggleNotice(id) {
				this.expandedId = this.expandedId === id ? 0 : id
			},
			/** 打开字体大小设置弹窗 */
			openFontScale() {
				this.fontScaleVisible = true
			},
			/** 选择字体档位：实时生效 + 持久化（与客服工作台共用 gfFontScale 缓存键） */
			chooseFontScaleLevel(idx) {
				this.setFontScaleLevel(idx)
			},
			goAnchorLogin() {
				// 把回跳目标带进账号密码登录页，登录成功后回到原页面（H5 生效）
				goLoginPage(this.redirect)
			},
			onVideoError() {
				uni.showToast({
					title: '视频加载失败，请稍后重试',
					icon: 'none'
				})
			},

			/* ============ 学员中心：小程序端跳转独立学员端小程序，H5 端仍走服务号授权 ============ */
			onStudentCardTap() {
				// #ifdef MP-WEIXIN
				this.openStudentMiniApp()
				// #endif
				// #ifndef MP-WEIXIN
				this.h5StudentLogin()
				// #endif
			},
			// 预取登录态互通票据：点击「学员中心」时同步拼进 path，实现跳过去就是登录态
			prefetchSsoCode() {
				this.ssoCode = ''
				this.ssoCodeAt = 0
				if (!getValidSession()) return
				createSsoTicket('miniapp').then((code) => {
					this.ssoCode = code || ''
					this.ssoCodeAt = Date.now()
				}).catch((e) => {
					// 取票失败不阻断跳转，目标端按未登录自己走登录流程
					console.warn('[sso] 预取票据失败', (e && e.message) || e)
				})
			},
			// 票据有效期 60 秒，留 5 秒余量，避免拿到临界过期的票据
			pickSsoCode() {
				if (!this.ssoCode || !this.ssoCodeAt) return ''
				if (Date.now() - this.ssoCodeAt > 55 * 1000) return ''
				return this.ssoCode
			},
			// 跳转换独立学员端小程序。必须由点击手势同步触发，不能放进 setTimeout / await 之后。
			openStudentMiniApp() {
				if (this.studentOpening) return
				if (!STUDENT_MINI_APP_ID) {
					uni.showToast({
						title: '学员中心小程序未配置',
						icon: 'none'
					})
					return
				}
				this.studentOpening = true
				const basePath = STUDENT_MINI_APP_PATH || ''
				const query = ['from=' + STUDENT_MINI_APP_SOURCE]
				const code = this.pickSsoCode()
				if (code) query.push('sso_code=' + encodeURIComponent(code))
				const path = basePath ? (basePath + (basePath.indexOf('?') >= 0 ? '&' : '?') + query.join('&')) : ''
				uni.navigateToMiniProgram({
					appId: STUDENT_MINI_APP_ID,
					path,
					extraData: {
						source: STUDENT_MINI_APP_SOURCE
					},
					envVersion: STUDENT_MINI_APP_ENV_VERSION || 'release',
					success: () => {
						console.info('[student-miniapp] 跳转成功')
					},
					fail: (err) => {
						const msg = (err && err.errMsg) || ''
						// 用户主动点「取消」不打扰
						if (msg.indexOf('cancel') >= 0) return
						console.warn('[student-miniapp] 跳转失败', err)
						uni.showToast({
							title: '跳转学员中心失败，请稍后重试',
							icon: 'none'
						})
					},
					complete: () => {
						this.studentOpening = false
					}
				})
			},
			// 小程序旧版「静默登录进本小程序上传页」逻辑，现入口已改为跳转独立学员端小程序，
			// 此处保留备查/回滚，当前无调用方；如确认不再回滚可连同相关 import 一并删除。
			// uni.login 换 code -> 后端 code2session 拿 openid/unionid -> 签发 token。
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
						setLoginSession('admin', normalizeAdminToken(res.admin_token), {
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
					// uni.login 走 fail 时抛出的是 { errMsg }, 优先把 errMsg 提示出来
					uni.showToast({
						title: (e && (e.errMsg || e.message)) || '登录失败，请重试',
						icon: "none"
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
			// 读取登录后回跳地址：优先路由参数，H5 再从 hash query 兜底。
			// 只接受站内绝对路径，避免被构造成开放重定向。
			readRedirect(options) {
				let target = ''
				try {
					target = (options && options.redirect) || ''
				} catch (e) {}
				if (!target) {
					// #ifdef H5
					try {
						const hash = window.location.hash || ''
						const qIdx = hash.indexOf('?')
						if (qIdx > -1) {
							const params = new URLSearchParams(hash.substring(qIdx + 1))
							target = params.get('redirect') || ''
						}
					} catch (e) {}
					// #endif
				}
				if (!target) return ''
				try {
					target = decodeURIComponent(target)
				} catch (e) {}
				if (target.charAt(0) !== '/' || target.indexOf('//') === 0) return ''
				if (target === LOGIN_GATE_PAGE) return ''
				return target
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
						setLoginSession('admin', normalizeAdminToken(res.admin_token), {
							studentToken: res.token,
							uid: res.uid,
							sessionId: res.openid || res.union_id
						})
						if (res.uid) uni.setStorageSync('uid', res.uid)
						if (res.openid) uni.setStorageSync('openid', res.openid)
						if (res.union_id) uni.setStorageSync('union_id', res.union_id)
						uni.reLaunch({
							url: this.redirect || ENTRY_PAGE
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
						url: this.redirect || STUDENT_UPLOAD_PAGE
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
		justify-content: space-between;
		gap: 16rpx;
	}

	.login-card-hd-txt {
		flex: 1;
		min-width: 0;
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
		margin: 14rpx 0 0;
		font-size: 24rpx;
		line-height: 1.6;
		color: $gf-ink-2;
	}

	/* 入口按钮：收进标题行右侧，压缩卡片纵向高度 */
	.card-enter-btn {
		flex-shrink: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 52rpx;
		padding: 10rpx 20rpx;
		margin: 0;
		border-radius: 10rpx;
		font-size: 23rpx;
		font-weight: 700;
		letter-spacing: 1rpx;
		line-height: 1.2;
		white-space: nowrap;
		color: #fdf6e6;
		border: 1rpx solid $gf-gold;
		box-shadow: 0 4rpx 12rpx rgba(178, 58, 46, 0.18);
	}

	.login-btn {
		background: linear-gradient(180deg, #c0463a 0%, $gf-cinnabar 100%);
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

	/* ============================================================
	 * 适老化 CSS 变量覆盖
	 * 根容器 page-shell 挂 .a11y.a11y-lvN → a11y.scss 注入档位变量
	 * ============================================================ */
	.page.gf-page {
		.gf-title {
			font-size: var(--fs-title);
		}

		.gf-tag {
			font-size: var(--fs-caption);
		}

		.gf-state-text {
			font-size: calc(var(--fs-body) - 2rpx);
		}

		/* 登录卡片 */
		.login-card-title {
			font-size: calc(var(--fs-title) - 6rpx);
		}

		.login-card-sub {
			font-size: calc(var(--fs-caption) + 2rpx);
		}

		.login-card-desc {
			font-size: var(--fs-subtitle);
		}

		.card-enter-btn {
			font-size: calc(var(--fs-caption) + 1rpx);
		}

		/* 公告 */
		.board-lead-text {
			font-size: calc(var(--fs-subtitle) - 1rpx);
		}

		.notice-tag {
			font-size: var(--fs-caption);
		}

		.notice-title {
			font-size: var(--fs-body);
		}

		.notice-arrow {
			font-size: calc(var(--fs-caption) + 1rpx);
		}

		.notice-date {
			font-size: calc(var(--fs-caption) + 1rpx);
		}

		.notice-content {
			font-size: var(--fs-subtitle);
		}

		/* 视频占位 */
		.video-placeholder-text {
			font-size: calc(var(--fs-subtitle) + 2rpx);
		}

		.video-placeholder-sub {
			font-size: var(--fs-caption);
		}

		/* 分享按钮 */
		.share-btn {
			font-size: calc(var(--fs-subtitle) + 2rpx);
		}

		.share-btn-ico {
			font-size: calc(var(--fs-title) - 10rpx);
		}
	}

	/* ---------- 字体设置入口卡片 ---------- */
	.font-scale-entry {
		display: flex;
		align-items: center;
		gap: 16rpx;
		width: auto;
		height: 84rpx;
		margin-bottom: 18rpx;
		padding: 0 24rpx;
		background: $gf-card;
		border: 1rpx solid $gf-line;
		border-radius: 14rpx;
	}

	.fse-ico {
		flex-shrink: 0;
		width: 52rpx;
		height: 52rpx;
		line-height: 52rpx;
		text-align: center;
		border-radius: 8rpx;
		font-size: 24rpx;
		font-weight: 700;
		font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', serif;
		color: #8a6a1f;
		border: 2rpx solid $gf-gold;
		background: rgba(201, 162, 75, 0.14);
	}

	.fse-main {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 4rpx;
	}

	.fse-t {
		font-size: 27rpx;
		font-weight: 600;
		color: $gf-ink;
	}

	.fse-d {
		font-size: 20rpx;
		color: $gf-ink-3;
	}

	.fse-go {
		font-size: 38rpx;
		color: $gf-ink-3;
	}

	/* ---------- 字体设置弹窗 ---------- */
	.font-scale-bd {
		padding-top: 32rpx;
	}

	.fs-preview {
		background: rgba(253, 246, 230, 0.7);
		border: 1rpx solid $gf-line-soft;
		border-radius: 14rpx;
		padding: 24rpx 26rpx;
		margin-bottom: 32rpx;
		display: flex;
		flex-direction: column;
		gap: 10rpx;
	}

	.fs-preview-name {
		font-weight: 700;
		color: $gf-ink;
		font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', serif;
	}

	.fs-preview-msg {
		color: $gf-ink-2;
		line-height: 1.6;
	}

	.fs-preview-time {
		color: $gf-ink-3;
		letter-spacing: 1rpx;
	}

	.fs-slider {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		position: relative;
		padding: 0 8rpx;
	}

	.fs-slider::before {
		content: '';
		position: absolute;
		left: 40rpx;
		right: 40rpx;
		top: 34rpx;
		height: 2rpx;
		background: $gf-line;
		z-index: 0;
	}

	.fs-dot {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 12rpx;
		position: relative;
		z-index: 1;
	}

	.fs-circle {
		width: 68rpx;
		height: 68rpx;
		border-radius: 50%;
		border: 2rpx solid $gf-line;
		background: #fffdf7;
		display: flex;
		align-items: center;
		justify-content: center;
		font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', serif;
		font-weight: 700;
		color: $gf-ink-3;
		transition: all 0.18s ease;
	}

	.fs-dot.on .fs-circle {
		background: $gf-cinnabar;
		border-color: $gf-cinnabar;
		color: #fffdf7;
		box-shadow: 0 6rpx 18rpx rgba(178, 58, 46, 0.3);
		transform: scale(1.08);
	}

	.fs-dot-label {
		font-size: 20rpx;
		color: $gf-ink-3;
		letter-spacing: 1rpx;
	}

	.fs-dot.on .fs-dot-label {
		color: $gf-cinnabar;
		font-weight: 700;
	}

	.fs-reset {
		text-align: center;
		padding: 24rpx 0 8rpx;
		font-size: 22rpx;
		color: $gf-ink-3;
		letter-spacing: 1rpx;
	}
</style>
