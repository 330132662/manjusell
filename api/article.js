/**
 * 文章管理接口（uni 端）
 *
 * 与后台 dyvue 文章模块共用同一套接口：后端路径 /admin/article/*，
 * uni 端 BASE_URL 不含 /admin，所以这里显式带 /admin 前缀。
 * 请求头（动态 token + apiverify）由 utils/request.js 统一注入，get 已解包 code===0 的 data。
 *
 * 权限：接口走管理员 RBAC。超级管理员直接可读；普通角色需在后台
 * 「权限管理」里勾选「文章详情」(gf_auth_rule.id=9927) 才能访问。
 */
import { get } from '@/utils/request'

const P = '/admin/article'

/**
 * 文章详情
 * @param {Number|String} id 文章 id
 * @returns {Promise<{ id, title, summary, cover_url, content, status, created_at, updated_at }>}
 */
export const getArticleDetail = (id) => get(`${P}/detail`, { id })

export default { getArticleDetail }
