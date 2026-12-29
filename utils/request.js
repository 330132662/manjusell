// 通用请求封装
import { BASE_URL, API_SECRET } from '@/utils/config'
import { LOGIN_GATE_PAGE, clearLoginSession, getValidSession, touchLoginSession, loginGateUrl, currentFullPath, isSsoPending } from '@/utils/auth'
// 命名导出：api 层需要拼接完整 URL 时使用（如 wxkf 媒体地址）；default 导出中仍保留，向后兼容
export { BASE_URL }
import aesEncrypt from '@/utils/aes'
import { utf8ToBase64 } from '@/utils/aes'
import { md5 } from '@/utils/md5'

/* ===================== 401 熔断 =====================
 * 任一接口返回 401 → 清除登录态 + 拦截后续全部业务请求 + reLaunch 未登录页。
 * 登录链路接口必须放行，否则用户无法重新登录（死锁）；登录成功后自动解除熔断。
 */
let unauthorized = false

// 熔断期间仍放行的接口（查验证码 / 提交登录 / 换登录态）
const AUTH_FREE_APIS = [
  '/admin/user/login',
  '/common/basetool/getCaptcha',
  '/wxapp/miniappLogin',
  '/wxapp/wxLoginTicket'
]
// 成功后解除熔断的接口
const LOGIN_APIS = [
  '/admin/user/login',
  '/wxapp/miniappLogin',
  '/wxapp/wxLoginTicket'
]

function isApiMatch(url, list) {
  if (!url || typeof url !== 'string') return false
  const path = url.split('?')[0]
  return list.some((p) => path === p)
}

/** 当前是否处于 401 熔断态 */
export function isUnauthorized() {
  return unauthorized
}

/* ===================== 错误分类与权限引导 =====================
 * errType: permission(无权限) | auth(登录态) | network(网络/超时) | unknown
 * 权限不足时不再只弹一条一闪而过的 toast，而是弹窗给出路：可复制诊断信息发给管理员。
 */
export function classifyError(msg, statusCode) {
  const m = String(msg || '')
  if (/缺少权限|没有权限|无权限|未在权限规则中登记|没有操作权限|no permission|forbidden/i.test(m)) return 'permission'
  if (/登录已|重新登录|token|未登录/i.test(m)) return 'auth'
  if (statusCode === 0 || /网络|timeout|超时|request:fail/i.test(m)) return 'network'
  return 'unknown'
}

// 错误提示文案：对用户更友好，同时保留权限诊断信息（权限名/ID 由后端返回）
export function friendlyErrorMessage(msg, errType) {
  const m = String(msg || '')
  if (errType === 'network') return '网络异常，请检查网络后重试'
  return m || '请求失败，请稍后重试'
}

export function formatErrorDiagnostic(err) {
  if (!err) return ''
  const data = err.data && typeof err.data === 'object' ? '\n' + JSON.stringify(err.data) : ''
  return `${err.message || '请求失败'}${err.url ? '\n接口：' + err.url : ''}${data}`
}

let permissionModalShowing = false
export function showPermissionGuide(msg) {
  if (permissionModalShowing) return
  permissionModalShowing = true
  const text = String(msg || '权限不足')
  uni.showModal({
    title: '权限不足',
    content: text + '\n\n请联系管理员在「系统管理 → 角色管理」里为本账号的角色勾选对应菜单/按钮权限；也可点「复制信息」把这段提示发给管理员。',
    confirmText: '复制信息',
    cancelText: '知道了',
    success: (r) => {
      if (r.confirm) {
        uni.setClipboardData({
          data: text,
          success: () => uni.showToast({ title: '已复制，可发给管理员', icon: 'none' })
        })
      }
    },
    complete: () => {
      permissionModalShowing = false
    }
  })
}

/** 解除熔断（登录成功后内部自动调用，也可外部手动调用） */
export function resetUnauthorized() {
  unauthorized = false
}

function triggerUnauthorized(msg) {
  if (unauthorized) return // 幂等：并发 401 只跳转 / 提示一次
  unauthorized = true
  clearLoginSession() // 双凭证 + 身份一并清掉，下次重新登录
  uni.showToast({ title: msg || '登录已失效，请重新登录', icon: 'none' })
  // H5 带 redirect：重新登录后回到掉线时所在页面；小程序端该函数返回原地址，行为不变
  uni.reLaunch({ url: loginGateUrl(currentFullPath()) })
}

/* ===================== 凭证选择（按接口域） =====================
 * /wxapp/* 走学员凭证 student_token；其余(/admin、/common...)走管理员凭证 admin_token。
 * 两者都缺失时回退旧键 token，兼容历史登录态。
 */
function pickToken(url) {
  const s = getValidSession()
  const wantStudent = !!(url && url.indexOf('/wxapp') === 0)
  // 有有效会话时优先用会话里的凭证，且身份需与目标接口域匹配
  if (s && (wantStudent ? s.role === 'student' : s.role === 'admin')) return s.token
  // 回退：兼容历史登录态（无 login_session 快照）
  return wantStudent
    ? (uni.getStorageSync('student_token') || uni.getStorageSync('token'))
    : (uni.getStorageSync('admin_token') || uni.getStorageSync('token'))
}

function is401(res, body) {
  if (res && res.statusCode === 401) return true
  // 业务码兜底：部分接口用 HTTP 200 + code=401 表达未授权
  if (body && (body.code === 401 || body.code === '401')) return true
  return false
}

function makeAuthError() {
  const err = new Error('登录已失效，请重新登录')
  err.isAuthError = true
  return err
}

/** 换票进行中的占位错误：不弹提示、不熔断，等页面重载后重发 */
function makePendingError() {
  const err = new Error('登录态同步中')
  err.errType = 'auth'
  err.ssoPending = true
  return err
}

/**
 * 构造鉴权请求头（Authorization + apiverify）
 * 供 uni.downloadFile / uni.request 等无法走 request 封装的场景复用（如带鉴权下载媒体文件）
 */
export function authHeader() {
  const header = {}
  const s = getValidSession()
  const token = s ? s.token : (uni.getStorageSync('admin_token') || uni.getStorageSync('token'))
  if (token) {
    const ts = Math.floor(Date.now() / 1000)
    header['Authorization'] = aesEncrypt(token + '#' + ts)
    header['apiverify'] = utf8ToBase64(md5(API_SECRET + ts) + '#' + ts)
  }
  return header
}

/**
 * @param {Object} options { url, method, data, header }
 * @returns {Promise<any>} 约定后端返回结构: { code: 0, data: ..., message: '' }
 */
function request(options) {
  const { url, method = 'GET', data = {}, header = {}, silent401 = false, silent = false } = options
  const authFree = isApiMatch(url, AUTH_FREE_APIS)
  // 登录态互通换票中：此时还没有本会话凭证，业务请求先静默失败，避免 401 熔断把
  // 刚带票据进来的用户直接踢回未登录页（换票完成后调用方会重载页面重发请求）。
  if (isSsoPending() && !authFree) return Promise.reject(makePendingError())
  // 熔断态：拦截后续业务请求，不再发起网络请求（登录链路 / 静默鉴权页除外）
  if (unauthorized && !authFree && !silent401) return Promise.reject(makeAuthError())
  const token = pickToken(url)
  if (token) {
    const ts = Math.floor(Date.now() / 1000)
    // 后端 app.yaml DynamicToken=admin 开启动态token：Authorization 必须为 AES-CBC(token#时间戳)，且不带 Bearer
    header['Authorization'] = aesEncrypt(token + '#' + ts)
    // 接口对称加密校验头：base64(md5(apisecret+ts)#ts)
    header['apiverify'] = utf8ToBase64(md5(API_SECRET + ts) + '#' + ts)
  }

  return new Promise((resolve, reject) => {
    uni.request({
      url: BASE_URL + url,
      method,
      data,
      header: {
        'content-type': 'application/json',
        ...header
      },
      success: (res) => {
        const body = res.data
        // 401：触发熔断（登录链路自身返回 401 不触发，避免登录页被反复踢出）
        // silent401：免登录页的业务请求，401 静默降级，不清登录态、不跳转
        if (is401(res, body) && !authFree) {
          if (!silent401) triggerUnauthorized((body && body.message) || '')
          reject(makeAuthError())
          return
        }
        if (res.statusCode >= 200 && res.statusCode < 300 && body && body.code === 0) {
          // 登录成功 → 解除熔断，恢复正常请求
          if (isApiMatch(url, LOGIN_APIS)) resetUnauthorized()
          // 有效期内成功请求 → 滑动续期本地会话
          else if (!authFree) touchLoginSession()
          resolve(body.data)
        } else {
          const rawMsg = (body && body.message) || ('请求失败 (' + res.statusCode + ')')
          const errType = classifyError(rawMsg, res.statusCode)
          // 失败响应的 data 也挂到 Error 上(如 checkIn 被拦时携带未下播记录 open_record)
          const err = new Error(friendlyErrorMessage(rawMsg, errType))
          err.rawMessage = rawMsg
          err.errType = errType
          err.statusCode = res.statusCode
          err.url = url
          err.data = body && body.data
          if (silent) {
            // 静默请求（登录态互通换票/生成小程序码）：失败由调用方降级处理，不打扰用户
          } else if (errType === 'permission' && !silent401) {
            // 权限不足：页面级 / 全局弹窗给出路（复制权限信息发给管理员），不再只 toast
            showPermissionGuide(rawMsg)
          } else {
            uni.showToast({ title: err.message, icon: 'none', duration: errType === 'auth' ? 2500 : 2000 })
          }
          reject(err)
        }
      },
      fail: (err) => {
        const raw = (err && (err.errMsg || err.message)) || ''
        const e = new Error('网络异常，请检查网络后重试')
        e.errType = 'network'
        e.rawMessage = raw
        e.statusCode = 0
        e.url = url
        if (!silent) uni.showToast({ title: e.message, icon: 'none' })
        reject(e)
      }
    })
  })
}

export const get = (url, data, header) => request({ url, method: 'GET', data, header })
export const post = (url, data, header) => request({ url, method: 'POST', data, header })
/** 静默鉴权请求：401 不触发全局熔断（免登录白名单页用） */
export const getSilent = (url, data, header) => request({ url, method: 'GET', data, header, silent401: true })
export const postSilent = (url, data, header) => request({ url, method: 'POST', data, header, silent401: true })
/** 完全静默请求：业务失败也不弹提示（登录态互通换票等由调用方自行降级的场景） */
export const postQuiet = (url, data, header) => request({ url, method: 'POST', data, header, silent401: true, silent: true })

/**
 * 文件上传（multipart/form-data）
 * @param {String} url 相对路径，如 /admin/datacenter/upfile/upload
 * @param {String} filePath 本地临时文件路径
 * @param {Object} formData 附加表单字段
 * @param {String} fileKey 文件字段名，默认 file（发送小程序封面需传 thumb）
 * @param {String} fileName 带扩展名的原始文件名（临时路径无扩展名时后端靠它判类型）
 * @param {Function} onProgress 进度回调 (0-100)，不传则不上报
 * @returns {Promise<any>} 后端 data
 */
export function upload(url, filePath, formData = {}, fileKey = 'file', fileName = '', onProgress) {
  // 熔断态：拦截后续上传请求
  if (unauthorized) return Promise.reject(makeAuthError())
  const header = {}
  const token = pickToken(url)
  if (token) {
    const ts = Math.floor(Date.now() / 1000)
    header['Authorization'] = aesEncrypt(token + '#' + ts)
    header['apiverify'] = utf8ToBase64(md5(API_SECRET + ts) + '#' + ts)
  }

  return new Promise((resolve, reject) => {
    const task = uni.uploadFile({
      url: BASE_URL + url,
      filePath,
      name: fileKey,
      // 后端按 filename 扩展名判定 image/video/file；临时路径无扩展名时必须显式传原名
      ...(fileName ? { fileName } : {}),
      formData,
      header,
      success: (res) => {
        let body = null
        try {
          body = typeof res.data === 'string' ? JSON.parse(res.data) : res.data
        } catch (e) {
          body = null
        }
        if (is401(res, body)) {
          triggerUnauthorized((body && body.message) || '')
          reject(makeAuthError())
          return
        }
        if (res.statusCode >= 200 && res.statusCode < 300 && body && body.code === 0) {
          resolve(body.data)
        } else {
          const msg = (body && body.message) || ('上传失败 (' + res.statusCode + ')')
          uni.showToast({ title: msg, icon: 'none' })
          reject(new Error(msg))
        }
      },
      fail: (err) => {
        // 底层失败(超时/域名/证书等)的 errMsg 常是英文, 原样透出供页面展示/截图定位
        const detail = (err && (err.errMsg || err.message)) || ''
        const msg = detail ? `上传失败：${detail}` : '上传失败，请稍后重试'
        uni.showToast({ title: msg, icon: 'none' })
        reject(new Error(msg))
      }
    })
    // 进度上报：UploadTask 才支持，H5/小程序均有；部分端返回 undefined，忽略即可
    if (typeof onProgress === 'function' && task && typeof task.onProgressUpdate === 'function') {
      task.onProgressUpdate((e) => onProgress(e && e.progress))
    }
  })
}

export default { request, get, post, upload, BASE_URL, isUnauthorized, resetUnauthorized }
