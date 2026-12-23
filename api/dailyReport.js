/**
 * 工作汇报（主播日报 / 简洁日报 / 周报 / 月报）接口层。
 *
 * 后端：dingyao-core-backend api/admin/dailyreport/dailyreport.go，挂在 /admin 组
 * （AdminToken + RBAC，非超管角色需要在角色权限里分配这 6 个接口权限点，
 *  主播角色授权脚本见 dingyao-core-backend/sql/daily_report_anchor_grant.sql）。
 */
import { get, post, upload } from '@/utils/request'

/** 我的汇报状态（按 期间锚点日期 + 模板 查询）；不存在返回 { exists: false, ... } */
export function getMyDailyReport({ report_date, template_key = '' }) {
	return get('/admin/dailyreport/mine', { report_date, template_key })
}

/** 组别（部门）下拉：来自部门表，按 weigh 升序，首项 0=未分组 */
export function getDailyReportDeptOptions() {
	return get('/admin/dailyreport/deptOptions')
}

/** 保存草稿（已提交不可再改） */
export function saveDailyDraft({ report_date, template_key, name, team, other = '', data_json }) {
	return post('/admin/dailyreport/saveDraft', { report_date, template_key, name, team, other, data_json })
}

/** 正式提交（提交后锁定，不可修改 / 重复提交） */
export function submitDailyReport({ report_date, template_key, name, team, other = '', data_json }) {
	return post('/admin/dailyreport/submit', { report_date, template_key, name, team, other, data_json })
}

/** 汇报列表（数据权限内：自己草稿+已提交；他人仅已提交） */
export function getDailyReportList(params = {}) {
	return get('/admin/dailyreport/list', params)
}

/** 汇报详情（他人草稿不可查看） */
export function getDailyReportDetail(id) {
	return get('/admin/dailyreport/detail', { id })
}

/** 主管退回已提交的汇报（不能退回自己的；需在数据权限范围内） */
export function returnDailyReport(id, reason = '') {
	return post('/admin/dailyreport/return', { id, reason })
}

/**
 * 上传汇报附件（复用后台通用上传接口）
 * 返回 data 含 id / name / url / full_url / filesize / mimetype 等，回显优先 full_url
 */
export function uploadDailyReportAttachment(filePath, filetype = 'file', fileName = '', onProgress) {
	return upload('/admin/datacenter/upfile/upload', filePath, { pid: 0, filetype }, 'file', fileName, onProgress)
}