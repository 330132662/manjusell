<template>
	<page-shell>
	<view class="page gf-page" :style="capsuleSafeStyle">
		<!-- ===== 顶栏 ===== -->
		<view class="gf-topbar">
			<view class="gf-back" @click="goBack">‹</view>
			<view class="gf-topbar-mid">
				<text class="gf-title">账号登录</text>
				<text class="gf-subtitle">工作台 · 账号密码登录</text>
			</view>
			<view class="topbar-holder"></view>
		</view>

		<scroll-view scroll-y class="gf-scroll">
			<view class="gf-pad">
				<view class="gf-notice">
					<text class="gf-notice-main">请使用账号登录，登录后即可签到开播、查看排班与业绩工资。</text>
				</view>

				<view class="gf-card form-card">
					<view class="gf-card-title">
						<text>登录信息</text>
						<text class="gf-seal">登</text>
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

const REMEMBER_KEY = 'anchor_remember'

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
</style>
