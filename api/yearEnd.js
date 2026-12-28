/**
 * 客服人员年度趣味总结接口（H5 落地页专用）
 *
 * 数据来源：GET {BASE_URL}/common/kf/year-end
 * - 需登录：后端该路由挂 middleware.Token（noAuth/noValApi，不做 RBAC）；
 *   因此这里必须带 Authorization，且因为 /common 不在后端 DynamicToken(admin,wxapp)
 *   白名单内，只能传明文 Bearer，不能像 /admin 那样 AES-CBC 加密；
 * - 不走 utils/request.js：该封装会强制 AES 加密并附带 apiverify，本接口两者都不需要；
 * - 统计区间：year 年 10 月 1 日至实时（range_start / range_end 由后端下发）；
 * - admin_id=0 时返回客服名单，便于落地页切换查看；
 * - qrcode_data 为后端生成的小程序码 base64，用于海报导流。
 */
import { BASE_URL } from '@/utils/config'
import { getValidSession } from '@/utils/auth'

// 明文鉴权头：/common 段后端不解密动态 token，必须裸露 JWT
function authHeader() {
	const header = { Accept: 'application/json' }
	const s = getValidSession()
	const token = s ? s.token : uni.getStorageSync('admin_token') || uni.getStorageSync('token')
	if (token) header['Authorization'] = 'Bearer ' + token
	return header
}

/**
 * 拉取年度趣味总结
 * @param {Number} adminId 客服 ID，0 表示拉名单
 * @param {Number} year 起始年份，0 表示后端默认
 * @param {String} name 按姓名快照匹配（adminId=0 时可选）
 * @returns {Promise<Object>} YearEndSummary
 */
export function getKfYearEndSummary(adminId = 0, year = 0, name = '') {
	let qs = '?admin_id=' + adminId
	if (year > 0) qs += '&year=' + year
	if (name) qs += '&name=' + encodeURIComponent(name)

	return new Promise((resolve, reject) => {
		uni.request({
			url: BASE_URL + '/common/kf/year-end' + qs,
			method: 'GET',
			header: authHeader(),
			success: (res) => {
				if (res.statusCode !== 200) {
					reject(new Error('请求失败（' + res.statusCode + '）'))
					return
				}
				const body = res.data
				if (!body) {
					reject(new Error('总结数据为空'))
					return
				}
				if (body.code !== 0) {
					const err = new Error(body.message || '总结加载失败')
					err.code = body.code
					reject(err)
					return
				}
				if (!body.data) {
					reject(new Error('总结数据为空'))
					return
				}
				resolve(body.data)
			},
			fail: (res) => {
				reject(new Error((res && res.errMsg) || '网络异常'))
			}
		})
	})
}