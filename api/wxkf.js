/**
 * 微信客服模块接口（uni 端）
 *
 * 由后台 dyvue/src/api/wxkf.ts 与 wxkfdash.ts 迁移而来。
 * 关键差异：后台 defHttp 会自动拼接 apiUrl(域名 + /admin)，
 * uni 端 BASE_URL 不含 /admin，故这里所有路径显式带 /admin 前缀。
 *
 * 请求头（动态 token + apiverify）由 utils/request.js 统一注入，
 * get/post 已解包 code===0 的 data；upload 同样返回 data。
 */
import { get, post, upload, BASE_URL } from '@/utils/request'

const P = '/admin/wxkf'

// ===================== 会话与消息 =====================

// 会话列表：一个客户(external_userid)一行，行内 sessions[] 标明各客服账号会话。
// 传 page/page_size 启用服务端分页；支持 keyword、only_mine=1，避免全量拉取。
export const getSessionList = (params = {}) => get(`${P}/session/list`, params)

// 消息记录：scope='all' 按客户取全部账号消息；limit/before_id 分页(默认最新 300 条)
export const getSessionMessages = (params) => get(`${P}/session/messages`, params)

// 发送文本 → { msgid, sensitive_alert? }
export const sendSessionMessage = (params) => post(`${P}/session/send`, params)

// 发送文件/图片（服务端判定 image/video/file，含 2M/10M/20M 限制）
export const sendSessionFile = (filePath, formData, fileName) => upload(`${P}/session/sendFile`, filePath, formData, 'file', fileName)

// 发送图文链接
export const sendSessionLink = (params) => post(`${P}/session/sendLink`, params)

// 发送菜单消息
export const sendSessionMenu = (params) => post(`${P}/session/sendMenu`, params)

// 发送小程序消息（封面随表单上传）
export const sendSessionMiniprogram = (filePath, formData) =>
	upload(`${P}/session/sendMiniprogram`, filePath, formData, 'thumb')

// 发送地理位置
export const sendSessionLocation = (params) => post(`${P}/session/sendLocation`, params)

// 撤回消息（仅 2 分钟内可撤）
export const recallSessionMessage = (params) => post(`${P}/session/recall`, params)

// 转人工接入
export const takeoverSession = (params) => post(`${P}/session/takeover`, params)

// 标记已读 / 全部已读
export const readSession = (params) => post(`${P}/session/read`, params)
export const readAllSessions = () => post(`${P}/session/readAll`)

// 标记未读（回退已读水位线，会话列表未读红点同步 +N）
export const unreadSession = (params) => post(`${P}/session/unread`, params)

// ===== 会话认领 / 公海 / 转接（与 PC 后台同一套接口）=====
// 认领：并发时服务端随机抽签，失败响应 data 带 won=false + claim
export const claimKfSession = (params) => post(`${P}/session/claim`, params)
// 放回公海：仅当前服务管理员可操作
export const releaseKfSession = (params) => post(`${P}/session/release`, params)
// 申请转接：非服务管理员发起，60 秒内由服务管理员处理，超时默认同意并自动转接
export const applyKfTransfer = (params) => post(`${P}/session/transferApply`, params)
// 查询转接提醒：pending=我待处理的申请；my_request=我在当前会话发起的申请
export const getKfTransferPending = (params) => get(`${P}/session/transferPending`, params)
// 处理转接：action = approve | reject
export const handleKfTransfer = (params) => post(`${P}/session/transferHandle`, params)

// 客服值班状态（PC 后台 / uni 工作台共用同一状态源）
// 1=上线(正常自动应答) 2=挂起(消息仅落库) 3=下班(仅落库+回一条下班提醒)
export const getKfDutyStatus = () => get(`${P}/duty/status`)
export const setKfDutyStatus = (params) => post(`${P}/duty/set`, params)

// 客户设置：自动回复 / 订单状态 / 备注
export const setAutoReply = (params) => post(`${P}/session/autoReply`, params)
export const setOrderStatus = (params) => post(`${P}/session/orderStatus`, params)
export const setCustomerRemark = (params) => post(`${P}/session/remark`, params)

// 客户渠道：字典(含图标 base64) + 设置客户渠道
// 字典 GET /wxkf/channel/list → { items: [{ id, name, icon(data:image/png;base64,...), sort, status }] }
export const getKfChannelList = () => get(`${P}/channel/list`)
// channel_id: 0=清除 1=微信 2=抖音 3=小红书 4=视频号
export const setCustomerChannel = (params) => post(`${P}/session/channel`, params)

// ===================== 客户「是否付费」（与后台 /system/paid-access 同一套接口）=====
// 2026-12-11 起鉴权口径为「付费即全通」：默认所有接口只要付费都可访问，
// 故 uni 端只做付费开关，不做接口授权留档（auth/* 接口暂不接入）。
// 付费标记真源 gf_wxchannel_kf_user_map.is_paid，身份键 external_userid，
// user_id 仅作审计兼容参数。会话列表 session/list 已按 external_userid 注入 is_paid。
export const grantPaidStatus = (params) => post('/admin/paid/status/grant', params)
export const revokePaidStatus = (params) => post('/admin/paid/status/revoke', params)

// 手动全量同步 → { fetched }
export const manualSync = () => post(`${P}/session/manualSync`)

// 客户订单 → { items, total, finished_count, unconfirmed_count, matched_by, last_sync_time, ... }
export const getSessionOrders = (params) => get(`${P}/session/orders`, params)

// 客户外部视频：学员小程序「视频上传页」上传的作业视频（落 gf_attachment，按 union_id 关联）
// → { items:[{id, msg_key, title, name, url, cover_url, filesize, createtime, uploader}], union_id, matched_by }
export const getCustomerVideos = (params) => get(`${P}/customer/videos`, params)

// 视频 AI 分析（外部视频复用视频消息同一条链路，msg_key = student_video_<附件id>）
// GET 只读已有结果（不触发 AI）；POST 先查缓存再抽帧+视觉分析并落库（20-60 秒）
export const getVideoAnalysis = (params) => get(`${P}/video/analysis`, params)
export const analyzeVideo = (params) => post(`${P}/video/analyze`, params)

// ===================== 接待人员 =====================

export const getServicerList = (params) => get(`${P}/servicer/list`, params)

// ===================== 快捷回复 =====================

// 仅取启用条目(enabled=1): 停用的话术不在发送面板里展示
export const getQuickReplyList = () => get(`${P}/quickReply/list`, { enabled: 1 })
export const saveQuickReply = (params) => post(`${P}/quickReply/save`, params)
export const deleteQuickReply = (params) => post(`${P}/quickReply/delete`, params)
// 聚合发送: 后端按「先文本后图片」顺序发给当前访客, 文本可为空只发图片
export const sendQuickReply = (params) => post(`${P}/quickReply/send`, params)

// ===================== 全局搜索 =====================

export const searchGlobal = (params) => get(`${P}/search/global`, params)

// ===================== 客户画像 =====================

export const getCustomerProfile = (params) => get(`${P}/customerProfile/get`, params)
export const analyzeCustomerProfile = (params) => post(`${P}/customerProfile/analyze`, params)

// ===================== 语音分析 / 媒体 =====================

// mode: asr(转文字) / intent(分析意愿) / reply(生成回复)
export const analyzeVoice = (params) => post(`${P}/voice/analyze`, params)

// 取媒体二进制：uni 端用 uni.request responseType 自行处理，这里仅暴露 URL
export const mediaGetUrl = (params) => {
	// _v=2 与后台一致：服务端装 ffmpeg 后换缓存 key，避免客户端仍用旧的 AMR 响应
	const query = Object.assign({ _v: 2 }, params || {})
	const qs = Object.keys(query)
		.map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(query[k])}`)
		.join('&')
	return `${BASE_URL}${P}/media/get${qs ? '?' + qs : ''}`
}

// ===================== 知识库（注入客服问答） =====================

// 后台 /knowledge/save，uni 端补 /admin 前缀
export const saveKnowledge = (params) => post('/admin/knowledge/save', params)

// ===================== 客服账号 / 接待人员 / 联系我链接 =====================

export const getAccountList = () => get(`${P}/account/list`)
export const addAccount = (params) => post(`${P}/account/add`, params)
export const updateAccount = (params) => post(`${P}/account/update`, params)
export const deleteAccount = (params) => post(`${P}/account/delete`, params)
export const addServicer = (params) => post(`${P}/servicer/add`, params)
export const deleteServicer = (params) => post(`${P}/servicer/delete`, params)
export const addContactWay = (params) => post(`${P}/contact/add`, params)

// 客服头像上传：后端 media/upload 按 multipart 收 file + type=image，返回 { media_id }
export const uploadKfMedia = (filePath, formData = {}, fileKey = 'file') =>
	upload(`${P}/media/upload`, filePath, formData, fileKey)

// ===================== 访客消息列表 / 整体分析 / AI 分析 =====================

// 列表：page/pageSize + visitor/keyword/direction/msg_type/intent/open_kfid/admin_name/
// start_time/end_time/recalled/sort_by/sort_order/with_options
export const getMessageList = (params) => get(`${P}/message/list`, params)

// 整体分析：同一套筛选(不分页/不排序)，按用户分组还原对话轮次
export const getMessageAnalysis = (params) => get(`${P}/message/analysis`, params)

// AI 分析：POST，工作流通常 10~60 秒（后端已放宽超时）
export const analyzeMessagesAI = (params) => post(`${P}/message/aiAnalysis`, params)

// ===================== 扣子答不出 · 触发人工 =====================

export const getCozeFallbackList = (params) => get(`${P}/cozeFallback/list`, params)

// ===================== 数据看板 =====================

// 一次拿到概览 + 趋势 + 管理员回复排行 + 访客消息排行
// days: 1=今日 / 7/30/90=近N天 / 3650=全部时间（>90 视为全部时间）
export const getDashboardStat = (params) => get(`${P}/dashboard/stat`, params)

// 多维度统计分析：周几活跃/时段热力/响应时效/AI人工分流/并发峰值/等待时长/效率等
export const getDashboardAnalysis = (params) => get(`${P}/dashboard/analysis`, params)

export default {
	getSessionList,
	getSessionMessages,
	sendSessionMessage,
	sendSessionFile,
	sendSessionLink,
	sendSessionMenu,
	sendSessionMiniprogram,
	sendSessionLocation,
	recallSessionMessage,
	takeoverSession,
	readSession,
	readAllSessions,
	unreadSession,
	claimKfSession,
	releaseKfSession,
	applyKfTransfer,
	getKfTransferPending,
	handleKfTransfer,
	setAutoReply,
	setOrderStatus,
	setCustomerRemark,
	getKfChannelList,
	setCustomerChannel,
	grantPaidStatus,
	revokePaidStatus,
	manualSync,
	getSessionOrders,
	getServicerList,
	getQuickReplyList,
	saveQuickReply,
	deleteQuickReply,
	searchGlobal,
	getCustomerProfile,
	analyzeCustomerProfile,
	analyzeVoice,
	mediaGetUrl,
	saveKnowledge,
	getDashboardStat,
	getAccountList,
	addAccount,
	updateAccount,
	deleteAccount,
	addServicer,
	deleteServicer,
	addContactWay,
	uploadKfMedia,
	getMessageList,
	getMessageAnalysis,
	analyzeMessagesAI,
	getCozeFallbackList,
	getDashboardAnalysis
}
