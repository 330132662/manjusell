<template>
	<page-shell>
	<view class="page gf-page ny-login" :class="{ 'ny-skin': nySkin }" :style="capsuleSafeStyle">
		<!-- ===== 顶栏（元旦限定：红金主视觉） ===== -->
		<view class="gf-topbar ny-login-hero">
			<view class="gf-back ny-back" @click="goBack">‹</view>
			<view class="gf-topbar-mid">
				<text v-if="nySkin" class="ny-hero-kicker">2027 · 新年快乐</text>
				<text class="gf-title ny-hero-title">账号登录</text>
				<text class="gf-subtitle ny-hero-sub">工作台 · 账号密码登录</text>
				<view v-if="nySkin" class="ny-hero-tags">
					<text class="ny-hero-tag">🏮 元旦限定</text>
					<text class="ny-hero-tag">✦ 遇见更好的自己 ✦</text>
				</view>
			</view>
			<view class="topbar-holder"></view>
			<template v-if="nySkin">
				<view class="ny-lantern ny-lantern-l">
					<view class="ny-lantern-line"></view>
					<view class="ny-lantern-cap"></view>
					<view class="ny-lantern-body"><text class="ny-lantern-word">元</text></view>
					<view class="ny-lantern-cap"></view>
					<view class="ny-lantern-tassel"></view>
				</view>
				<view class="ny-lantern ny-lantern-r">
					<view class="ny-lantern-line"></view>
					<view class="ny-lantern-cap"></view>
					<view class="ny-lantern-body"><text class="ny-lantern-word">旦</text></view>
					<view class="ny-lantern-cap"></view>
					<view class="ny-lantern-tassel"></view>
				</view>
				<text class="ny-hero-plum p1">❀</text>
				<text class="ny-hero-plum p2">❀</text>
				<text class="ny-hero-plum p3">❀ ✦ ❀</text>
			</template>
		</view>

		<scroll-view scroll-y class="gf-scroll">
			<view class="gf-pad">
				<view class="gf-notice">
					<text v-if="nySkin" class="ny-notice-ico">🏮</text>
					<text class="gf-notice-main">请使用账号登录，登录后即可签到开播、查看排班与业绩工资。</text>
				</view>

				<view class="gf-card form-card">
					<view class="gf-card-title">
						<text><text v-if="nySkin" class="ny-card-flower">❀</text>登录信息</text>
						<text class="gf-seal" :class="{ 'ny-seal-wide': nySkin }">{{ nySkin ? '元旦限定' : '登' }}</text>
					</view>

					<view class="gf-field">
						<text class="gf-label"><text class="gf-req">*</text>用户名</text>
						<input
							class="gf-input"
							v-model="username"
							placeholder="请输入用户名"
							placeholder-class="ph"
							:maxlength="32"
						/>
					</view>

					<view class="gf-field">
						<text class="gf-label"><text class="gf-req">*</text>密码</text>
						<view class="pwd-wrap">
							<input
								class="gf-input"
								:password="!showPwd"
								v-model="password"
								placeholder="请输入密码"
								placeholder-class="ph"
								:maxlength="64"
							/>
							<text class="pwd-eye" @click="showPwd = !showPwd">{{ showPwd ? '🙈' : '👁' }}</text>
						</view>
					</view>

					<!-- 图形验证码 -->
					<view class="gf-field" v-if="captchaShow">
						<text class="gf-label"><text class="gf-req">*</text>验证码</text>
						<view class="captcha-row">
							<input
								class="gf-input captcha-input"
								v-model="captchaText"
								:maxlength="6"
								type="number"
								placeholder="请输入验证码"
								placeholder-class="ph"
							/>
							<view class="captcha-box" @click="fetchCaptcha">
								<image v-if="captchaImg" class="captcha-img" :src="captchaImg" mode="aspectFit" />
								<text v-if="captchaExpired" class="captcha-exp">已过期 · 点击刷新</text>
							</view>
						</view>
					</view>

					<view class="remember-row" @click="remember = !remember">
						<view class="check" :class="{ on: remember }">
							<text v-if="remember" class="check-mark">✓</text>
						</view>
						<text class="remember-text">记住用户名和密码</text>
					</view>

					<button
						class="gf-btn gf-btn-primary gf-btn-block btn-login"
						:class="{ disabled: submitting }"
						:disabled="submitting"
						@click="handleLogin"
					>
						{{ submitting ? '登录中…' : '登　录' }}
					</button>

					<text v-if="error" class="error">{{ error }}</text>

					<!-- 微信授权登录：管理员需先在「我的 → 微信绑定」绑定当前微信 -->
					<view class="other-divider"><text>其他登录方式</text></view>
					<text class="wx-tip">微信登录必须先在小程序进行密码登录后，绑定微信方可登录；未绑定请先使用账号密码登录 →「通用设置 → 微信绑定」</text>
					<button
						class="gf-btn gf-btn-block btn-wx"
						:class="{ disabled: wxLogging || submitting }"
						:disabled="wxLogging || submitting"
						@click="handleWxLogin"
					>
						{{ wxLogging ? '微信授权中…' : '微信授权登录' }}
					</button>
				</view>

				<view v-if="nySkin" class="ny-login-foot">
					<text>— 元旦快乐 · 2027 —</text>
				</view>

				<!-- <text class="gf-hint gf-hint-c">登录即代表同意工作台相关约定</text> -->
			</view>
		</scroll-view>
	</view>
	</page-shell>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import {
  anchorLogin,
  getCaptcha,
  miniappLogin,
  getWxLoginUrl,
  wxLoginTicket
} from '@/api'
import { goBack as navBack } from '@/utils/nav'
import { HOME_PAGE, setLoginSession, normalizeAdminToken } from '@/utils/auth'
import { resetUnauthorized } from '@/utils/request'
import { isNewYearSkinOn } from '@/utils/festival'

const REMEMBER_KEY = 'anchor_remember'
const nySkin = isNewYearSkinOn()

const username = ref('')
const password = ref('')
const remember = ref(true)
const showPwd = ref(false)
const submitting = ref(false)
// 登录成功后的回跳目标（H5：由未登录页/守卫透传，空则进功能切换页）
const redirectTarget = ref('')
const error = ref('')
const wxLogging = ref(false)
let exchangingTicket = false

// 图形验证码
const captchaText = ref('')
const captchaCodeid = ref('')
const captchaImg = ref('')
const captchaShow = ref(false)
const captchaExpired = ref(false)
let captchaTimer = null

onMounted(() => {
  // 回填记住的用户名密码
  const saved = uni.getStorageSync(REMEMBER_KEY)
  if (saved) {
    username.value = saved.username || ''
    password.value = saved.password || ''
    remember.value = true
  }
  // 加载图形验证码
  fetchCaptcha()
})

onBeforeUnmount(() => {
  if (captchaTimer) {
    clearTimeout(captchaTimer)
    captchaTimer = null
  }
})

// H5 微信网页授权回跳：URL 上带一次性 ticket，先换登录态再判断是否管理员
onLoad((options) => {
  redirectTarget.value = readRedirect(options)
  // #ifdef H5
  const ticket = readH5Ticket(options)
  if (ticket) {
    exchangeWxTicket(ticket)
  }
  // #endif
})

// 从微信授权页返回（取消授权/按返回键）时复位按钮状态
onShow(() => {
  if (!exchangingTicket) wxLogging.value = false
})

// 获取/刷新验证码；登录失败或点击图片时调用
async function fetchCaptcha() {
  captchaExpired.value = false
  captchaText.value = ''
  try {
    const data = await getCaptcha()
    captchaCodeid.value = data.id || ''
    captchaShow.value = !!data.show
    captchaImg.value = data.img || ''
    scheduleCaptchaExpiry(data.expireTime)
  } catch (e) {
    captchaShow.value = false
  }
}

// 按后端返回的过期时间戳做本地过期提醒
function scheduleCaptchaExpiry(expireTime) {
  if (captchaTimer) clearTimeout(captchaTimer)
  if (!expireTime) return
  const remain = Number(expireTime) - Date.now()
  if (remain <= 0) {
    captchaExpired.value = true
    return
  }
  captchaTimer = setTimeout(() => {
    captchaExpired.value = true
  }, remain)
}

// ===== 微信授权登录（管理员） =====

// H5 读取回跳 URL 上的 ticket（兼容 hash 路由 #/pages/anchor-login/index?ticket=xxx）
function readH5Ticket(options) {
	// #ifdef H5
	try {
		if (options && options.ticket) return decodeURIComponent(options.ticket)
		const hash = window.location.hash || ''
		const qIdx = hash.indexOf('?')
		if (qIdx === -1) return ''
		return new URLSearchParams(hash.substring(qIdx + 1)).get('ticket') || ''
	} catch (e) {
		return ''
	}
	// #endif
	// #ifndef H5
	return ''
	// #endif
}

// 读取登录后回跳目标：优先路由参数，H5 再从 hash query 兜底；仅接受站内绝对路径
function readRedirect(options) {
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
				target = new URLSearchParams(hash.substring(qIdx + 1)).get('redirect') || ''
			}
		} catch (e) {}
		// #endif
	}
	if (!target) return ''
	try {
		target = decodeURIComponent(target)
	} catch (e) {}
	if (target.charAt(0) !== '/' || target.indexOf('//') === 0) return ''
	if (target === '/pages/not-logged/index') return ''
	return target
}

// H5 换完登录态后把 ticket 从地址栏清掉，避免刷新/返回时重复消费
function cleanH5Ticket() {
	// #ifdef H5
	try {
		if (!window.history || !window.history.replaceState) return
		const hash = window.location.hash || ''
		const qIdx = hash.indexOf('?')
		if (qIdx === -1) return
		const params = new URLSearchParams(hash.substring(qIdx + 1))
		if (!params.has('ticket')) return
		params.delete('ticket')
		const qs = params.toString()
		const cleanHash = hash.substring(0, qIdx) + (qs ? '?' + qs : '')
		window.history.replaceState(null, '', window.location.pathname + window.location.search + cleanHash)
	} catch (e) {}
	// #endif
}

function handleWxLogin() {
	if (wxLogging.value || submitting.value || exchangingTicket) return
	error.value = ''
	// #ifdef H5
	const ua = (navigator.userAgent || '').toLowerCase()
	if (ua.indexOf('micromessenger') === -1) {
		uni.showToast({ title: '请在微信中打开本页面后再使用微信授权登录', icon: 'none' })
		return
	}
	wxLogging.value = true
	// 带当前页地址作为 back，授权完成后原路跳回本页并带上 ticket
	window.location.href = getWxLoginUrl(window.location.href)
	// #endif
	// #ifdef MP-WEIXIN
	miniappWxLogin()
	// #endif
	// #ifndef H5
	// #ifndef MP-WEIXIN
	uni.showToast({ title: '当前环境暂不支持微信授权登录', icon: 'none' })
	// #endif
	// #endif
}

// 微信小程序：uni.login 取 code -> 后端 miniappLogin 换登录态
async function miniappWxLogin() {
	if (wxLogging.value) return
	wxLogging.value = true
	try {
		const loginRes = await uni.login({ provider: 'weixin' })
		const code = (loginRes && loginRes.code) || ((loginRes || [])[0] || {}).code
		if (!code) throw new Error('获取微信授权失败，请重试')
		const res = await miniappLogin(code)
		handleWxLoginResult(res)
	} catch (e) {
		// uni.login 走 fail 时抛出的是 { errMsg }, 优先把 errMsg 提示出来
		uni.showToast({ title: (e && (e.errMsg || e.message)) || '微信授权登录失败，请重试', icon: 'none' })
	} finally {
		wxLogging.value = false
	}
}

// H5：用一次性 ticket 换登录态
async function exchangeWxTicket(ticket) {
	exchangingTicket = true
	wxLogging.value = true
	try {
		const res = await wxLoginTicket(ticket)
		handleWxLoginResult(res)
	} catch (e) {
		uni.showToast({ title: (e && e.message) || '微信授权登录失败，请重试', icon: 'none' })
	} finally {
		exchangingTicket = false
		wxLogging.value = false
		cleanH5Ticket()
	}
}

function handleWxLoginResult(res) {
	if (!res || !res.token) {
		throw new Error('登录票据无效或已过期，请重试')
	}
	// 只有绑定了管理员账号的微信才签发 admin_token，未绑定则用弹窗给出可操作引导
	if (!(res.is_admin && res.admin_token)) {
		uni.showModal({
			title: '该微信尚未绑定管理员账号',
			content: '请先用账号密码登录工作台，进入「通用设置 → 微信绑定」完成绑定后，再使用微信授权登录。',
			confirmText: '账号密码登录',
			cancelText: '知道了',
			showCancel: true
		})
		return
	}
	// 后端返回的 admin_token 是 AES 加密后的，需先解密为原始 token 再存储
	const adminToken = normalizeAdminToken(res.admin_token)
	setLoginSession('admin', adminToken, {
		studentToken: res.token,
		uid: res.uid,
		sessionId: res.openid || res.union_id
	})
	if (res.uid) uni.setStorageSync('uid', res.uid)
	if (res.openid) uni.setStorageSync('openid', res.openid)
	if (res.union_id) uni.setStorageSync('union_id', res.union_id)
	resetUnauthorized()
	uni.showToast({ title: '登录成功', icon: 'success' })
	setTimeout(() => goEntry(), 400)
}

async function handleLogin() {
  if (submitting.value) return
  error.value = ''
  const u = username.value.trim()
  const p = password.value

  if (!u) {
    error.value = '请输入用户名'
    return
  }
  if (!p) {
    error.value = '请输入密码'
    return
  }
  if (captchaShow.value && !captchaText.value.trim()) {
    error.value = '请输入验证码'
    return
  }

  submitting.value = true
  try {
    const token = await anchorLogin({
      username: u,
      password: p,
      captcha: captchaText.value.trim(),
      codeid: captchaCodeid.value
    })
    // 登录成功：账号密码登录 /admin/user/login 必为管理员身份，
    // 落 admin_token + login_role=admin（兼容旧键 token 同步写入）
    setLoginSession('admin', token)
    // 解除 401 熔断（mock 登录不走 request，需在此显式解除，避免登录后请求仍被拦截）
    resetUnauthorized()

    // 记住 / 清除 用户名密码
    if (remember.value) {
      uni.setStorageSync(REMEMBER_KEY, { username: u, password: p })
    } else {
      uni.removeStorageSync(REMEMBER_KEY)
    }

    uni.showToast({ title: '登录成功', icon: 'success' })
    goEntry()
  } catch (e) {
    error.value = (e && e.message) || '登录失败，请检查账号密码'
    // 失败后刷新验证码并清空输入
    fetchCaptcha()
  } finally {
    submitting.value = false
  }
}

function goEntry() {
  // 有回跳目标时直接回到触发登录前所在页面，否则进功能切换页让用户选择
  uni.reLaunch({ url: redirectTarget.value || HOME_PAGE })
}

function goBack() {
  // 能退栈则退回来源页，否则回未登录落地页
  navBack('/pages/not-logged/index')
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

	.form-card {
		padding-top: 28rpx;
	}

	/* 占位符颜色（国风墨色） */
	.ph {
		color: $gf-ink-3;
	}

	/* 密码显隐 */
	.pwd-wrap {
		position: relative;
	}
	.pwd-eye {
		position: absolute;
		right: 20rpx;
		top: 0;
		height: 84rpx;
		line-height: 84rpx;
		font-size: 32rpx;
	}

	/* 验证码 */
	.captcha-row {
		display: flex;
		align-items: center;
		gap: 16rpx;
	}
	.captcha-input {
		flex: 1;
	}
	.captcha-box {
		position: relative;
		width: 210rpx;
		height: 84rpx;
		border-radius: 10rpx;
		overflow: hidden;
		border: 1rpx solid $gf-line-soft;
		background: #fffdf7;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		cursor: pointer;
	}
	.captcha-img {
		width: 100%;
		height: 100%;
	}
	.captcha-exp {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 20rpx;
		color: #fdf6e6;
		background: rgba(26, 24, 21, 0.65);
	}

	/* 记住账号 */
	.remember-row {
		display: flex;
		align-items: center;
		gap: 12rpx;
		margin: 4rpx 0 36rpx;
	}
	.check {
		width: 36rpx;
		height: 36rpx;
		border-radius: 8rpx;
		border: 2rpx solid $gf-line;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: background 0.15s, border-color 0.15s;
	}
	.check.on {
		background: $gf-cinnabar;
		border-color: $gf-cinnabar;
	}
	.check-mark {
		color: #fdf6e6;
		font-size: 24rpx;
		font-weight: 700;
	}
	.remember-text {
		font-size: 24rpx;
		color: $gf-ink-2;
	}

	/* 登录按钮沿用 gf-btn-main，仅微调高度 */
	.btn-login {
		height: 96rpx;
	}

	.other-divider {
		display: flex;
		align-items: center;
		gap: 16rpx;
		margin: 28rpx 0 20rpx;
		font-size: 22rpx;
		color: $gf-ink-3;

		&::before,
		&::after {
			content: '';
			flex: 1;
			height: 1rpx;
			background: $gf-line-soft;
		}
	}

	.wx-tip {
		display: block;
		margin: 0 8rpx 16rpx;
		text-align: center;
		font-size: 23rpx;
		line-height: 1.6;
		color: $gf-cinnabar;
	}

	/* 微信授权登录：白底描边 + 微信绿，和主按钮区分 */
	.btn-wx {
		height: 96rpx;
		line-height: 96rpx;
		background: #f2fbf5;
		color: #07c160;
		border: 1rpx solid #07c160;
		border-radius: 16rpx;
		font-size: 30rpx;
		font-weight: 600;
		letter-spacing: 2rpx;

		&::after {
			border: none;
		}

		&.disabled {
			opacity: 0.6;
		}
	}

	.error {
		display: block;
		margin-top: 20rpx;
		text-align: center;
		font-size: 24rpx;
		color: $gf-cinnabar;
	}

	/* ============================================================
	 * 元旦限定皮肤 · 登录页（根节点带 .ny-skin 时生效，关闭开关即还原）
	 * ============================================================ */
	.ny-skin.ny-login {
		background-color: #f7ead8;
	}

	.ny-skin.ny-login .ny-login-hero {
		position: relative;
		overflow: hidden;
		padding-bottom: 34rpx;
		border-bottom: 0;
		background: linear-gradient(150deg, #c62f26 0%, #a8231c 52%, #8d1a16 100%);
		box-shadow: 0 12rpx 28rpx rgba(168, 35, 28, 0.28);
	}

	.ny-skin.ny-login .ny-login-hero::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		bottom: 0;
		background:
			radial-gradient(circle at 84% 20%, rgba(255, 220, 140, 0.46) 0%, rgba(255, 220, 140, 0) 36%),
			radial-gradient(circle at 10% 80%, rgba(255, 220, 140, 0.28) 0%, rgba(255, 220, 140, 0) 34%),
			radial-gradient(circle at 50% 128%, rgba(255, 183, 92, 0.38) 0%, rgba(255, 183, 92, 0) 56%);
		z-index: 0;
		pointer-events: none;
	}

	.ny-skin.ny-login .ny-login-hero::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 6rpx;
		background-image: linear-gradient(90deg, #d8a550 0%, #fff0c8 22%, #d8a550 48%, #fff0c8 74%, #d8a550 100%);
		opacity: 1;
		z-index: 1;
	}

	.ny-skin.ny-login .ny-login-hero .ny-back,
	.ny-skin.ny-login .ny-login-hero .gf-topbar-mid,
	.ny-skin.ny-login .ny-login-hero .topbar-holder {
		position: relative;
		z-index: 3;
	}

	.ny-skin.ny-login .ny-back {
		color: #fff0cf;
		border-color: rgba(255, 224, 160, 0.72);
		background: rgba(255, 240, 214, 0.14);
	}

	.ny-hero-kicker {
		margin-bottom: 4rpx;
		font-size: 21rpx;
		font-weight: 600;
		color: #f6d58f;
		letter-spacing: 8rpx;
	}

	.ny-skin.ny-login .ny-hero-title {
		font-size: 56rpx;
		letter-spacing: 12rpx;
		color: #fff3d6;
		text-shadow: 0 4rpx 12rpx rgba(80, 10, 8, 0.45);
	}

	.ny-skin.ny-login .ny-hero-sub {
		margin-top: 8rpx;
		font-size: 22rpx;
		color: rgba(255, 240, 214, 0.88);
		letter-spacing: 4rpx;
	}

	.ny-hero-tags {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 12rpx;
		margin-top: 14rpx;
	}

	.ny-hero-tag {
		padding: 4rpx 16rpx;
		border-radius: 999rpx;
		font-size: 20rpx;
		line-height: 1.5;
		color: #ffe9b8;
		letter-spacing: 2rpx;
		background: rgba(255, 236, 196, 0.14);
		border: 1rpx solid rgba(255, 224, 160, 0.65);
	}

	.ny-skin.ny-login .gf-pad {
		padding-top: 26rpx;
	}

	.ny-skin.ny-login .gf-notice {
		align-items: center;
		padding: 14rpx 22rpx;
		border-radius: 999rpx;
		color: #8f2d24;
		background: linear-gradient(90deg, rgba(255, 243, 218, 0.98) 0%, rgba(255, 235, 203, 0.95) 100%);
		border: 1rpx solid rgba(216, 165, 80, 0.7);
		box-shadow: 0 4rpx 12rpx rgba(168, 35, 28, 0.07);
		margin-bottom: 24rpx;
	}

	.ny-notice-ico {
		font-size: 26rpx;
		line-height: 1.2;
	}

	.ny-skin.ny-login .form-card {
		padding-top: 32rpx;
		border: 2rpx solid #d8a550;
		border-radius: 26rpx;
		background: linear-gradient(180deg, #fffbf2 0%, #fff6e6 100%);
		box-shadow: 0 0 0 4rpx rgba(216, 165, 80, 0.16), 0 14rpx 32rpx rgba(168, 35, 28, 0.12);
	}

	.ny-skin.ny-login .form-card::before {
		width: 10rpx;
		background: linear-gradient(180deg, #c22e25 0%, #d8a550 100%);
	}

	.ny-skin.ny-login .gf-card-title {
		font-size: 32rpx;
		color: #6b2a1c;
	}

	.ny-skin.ny-login .ny-seal-wide {
		min-width: 0;
		height: 42rpx;
		padding: 0 14rpx;
		border-radius: 999rpx;
		font-size: 20rpx;
		letter-spacing: 2rpx;
		color: #ffe9b8;
		background: linear-gradient(180deg, #d8453a 0%, #a8231c 100%);
		border-color: #f1cc80;
	}

	.ny-skin.ny-login .gf-label {
		color: #7a6554;
		font-weight: 600;
	}

	.ny-skin.ny-login .gf-input {
		background: #fffdf8;
		border: 1rpx solid rgba(216, 165, 80, 0.6);
		border-radius: 14rpx;
	}

	.ny-skin.ny-login .ph {
		color: #b5a288;
	}

	.ny-skin.ny-login .captcha-box {
		border-color: rgba(216, 165, 80, 0.55);
		border-radius: 14rpx;
		background: #fffdf8;
	}

	.ny-skin.ny-login .check {
		border-color: rgba(216, 165, 80, 0.75);
		border-radius: 999rpx;
	}

	.ny-skin.ny-login .check.on {
		background: linear-gradient(180deg, #d8453a 0%, #a8231c 100%);
		border-color: #d8a550;
	}

	.ny-skin.ny-login .remember-text {
		color: #6e5a48;
	}

	.ny-skin.ny-login .btn-login {
		height: 96rpx;
		border-radius: 999rpx;
		letter-spacing: 10rpx;
		border: 2rpx solid #e3bc7c;
		background: linear-gradient(180deg, #d8453a 0%, #b7271f 56%, #9a1a15 100%);
		box-shadow: 0 10rpx 24rpx rgba(168, 35, 28, 0.34), inset 0 2rpx 0 rgba(255, 236, 196, 0.35);
	}

	.ny-skin.ny-login .other-divider {
		color: #b08a54;
	}

	.ny-skin.ny-login .other-divider::before,
	.ny-skin.ny-login .other-divider::after {
		background: linear-gradient(90deg, rgba(216, 165, 80, 0), rgba(216, 165, 80, 0.55));
	}

	.ny-skin.ny-login .other-divider::after {
		background: linear-gradient(90deg, rgba(216, 165, 80, 0.55), rgba(216, 165, 80, 0));
	}

	.ny-skin.ny-login .wx-tip {
		color: #8a4a2a;
	}

	.ny-skin.ny-login .btn-wx {
		height: 92rpx;
		line-height: 92rpx;
		border-radius: 999rpx;
		background: #ffffff;
		border: 2rpx solid #07c160;
		box-shadow: 0 8rpx 20rpx rgba(7, 193, 96, 0.14);
	}

	.ny-skin.ny-login .error {
		color: #b91f1a;
		font-weight: 600;
	}

	.ny-login-foot {
		padding: 26rpx 0 12rpx;
		text-align: center;
		font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', serif;
		font-size: 22rpx;
		letter-spacing: 5rpx;
		color: #b08346;
	}
</style>
