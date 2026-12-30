/**
 * 节日限定皮肤开关（元旦国潮版）
 *
 * 作用范围：工作台三个页面
 *   - pages/anchor-login/index.vue（登录页）
 *   - pages/wxkf-workbench/index.vue（消息列表）
 *   - pages/wxkf-chat/index.vue（会话详情）
 *
 * 取消方式（任选其一即可立即生效）：
 *   1. 把 NEWYEAR_SKIN_ENABLED 改成 false（手动总开关）；
 *   2. 保持默认，活动期（NEWYEAR_SKIN_START ~ NEWYEAR_SKIN_END）结束后自动下线；
 *   3. 如要彻底移除，可删除本文件、styles/newyear.scss、App.vue 中的引入，
 *      以及三个页面里的 ny- 前缀节点与样式。
 */

export const NEWYEAR_SKIN_ENABLED = true

// 本地时间窗口（活动期结束后自动取消，无需重新发版）
export const NEWYEAR_SKIN_START = '2026-12-29 00:00:00'
export const NEWYEAR_SKIN_END = '2027-01-04 00:00:00'

function parseLocalTime(str) {
  // 兼容 iOS / 小程序：把 "YYYY-MM-DD HH:mm:ss" 转成可解析格式
  if (!str) return NaN
  const normalized = String(str).replace(/-/g, '/')
  return new Date(normalized).getTime()
}

export function isNewYearSkinOn(now = Date.now()) {
  if (!NEWYEAR_SKIN_ENABLED) return false
  // 时间窗口留空 = 不自动下线，只看总开关
  if (!NEWYEAR_SKIN_START || !NEWYEAR_SKIN_END) return true
  const start = parseLocalTime(NEWYEAR_SKIN_START)
  const end = parseLocalTime(NEWYEAR_SKIN_END)
  if (isNaN(start) || isNaN(end)) return true
  return now >= start && now < end
}
