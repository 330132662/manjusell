/**
 * 系统公告接口（uni 端）
 *
 * 与 PC 端共用后端公开接口 /common/announcement/list（noLogin/noAuth/noValApi）。
 * 请求头（apiverify）由 utils/request.js 统一注入；get 已解包 code===0 的 data。
 */
import { get } from '@/utils/request'

/**
 * 有效公告列表（后端已按优先级 + 时间排序并过滤有效期）
 * @returns {Promise<{ list: Array<{id,title,content,link_url,priority,start_at,end_at,created_at}> }>}
 */
export const getAnnouncementList = () => get('/common/announcement/list', { limit: 50 })

export default { getAnnouncementList }
