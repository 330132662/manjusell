// 全局配置
// TODO: 替换为你的真实后端域名（微信小程序需在后台配置 request 合法域名）  https://wwwapi.dingyaoai.com http://localhost:8600
export const BASE_URL = 'https://wwwapi.dingyaoai.com'
// export const BASE_URL = 'http://localhost:8600'
// 后端未就绪时设为 true，接口直接返回本地假数据，方便先看 UI；
// 接入真实后端后改为 false 即可走真实网络请求。
export const USE_MOCK = false

// 主播模块(直播间/办公室下拉、开播签到、下播签退、主播登录)单独开关：
// 后台已在 localhost:8600 跑起来时置为 false，让这几个接口走真实后端。
export const USE_LIVE_API_MOCK = false

// 主播工作台 M0–M9：业绩 / 工资 / 违规 / OKR / 制度签收等模块后端尚未提供接口，
// 置 true 时读本地演示数据（含排班、场次、订单），便于真机联调界面与跳转。
// 后端对应接口就绪后置 false，页面无需改动。
export const USE_MP_DEMO = true

// ===== 后端接口对称加密验证(与 backend_web 的 .env / 后端 app.yaml 一致) =====
// 接口对称解密验证密钥（app.apisecret / VITE_ENCRYPT）
export const API_SECRET = 'gofly@888'
// 动态 token 的 AES-CBC 密钥与偏移量（后端 cryptojs/cryptojs.go 与 web CryptoJS.ts 一致）
export const AES_KEY = 'eI2lI3zL0qD0hY7m'
export const AES_IV = '6289984834922396'

// ===== 联系技术老师（微信客服） =====
// 微信客服「客服链接」（企业微信管理后台-微信客服-客服账号-客服链接）
export const TECH_TEACHER_KF_URL = 'https://work.weixin.qq.com/ca/cawcde33e0cd000110'
// 企业 ID：企业微信管理后台「我的企业-企业信息」处复制。
// 注意：必须先在小程序管理后台「功能-客服-微信客服」填写同一主体的企业 ID 完成绑定，
// 否则 wx.openCustomerServiceChat 会报错（corpId 为空时页面会自动降级为"复制链接"）。
export const WXKF_CORP_ID = 'wwbc693dcd005ee5b9'

// 企业微信「联系我」插件 plugid（首页"联系技术老师"入口，点击展示企微二维码）。
// 来源：企业微信管理后台「客户联系-加客户-联系我」的联系方式 ID（即 /ca/ 链接尾段）。
// 前提：小程序管理后台「设置-第三方设置-插件管理」添加「联系我」插件(wx104a1a20c3f81ec2)并开通使用。
export const WECOM_CONTACT_PLUGID = '43bf9a55b275c5efd5971fb9fbb5ba08'

// ===== 未登录页底部视频播放器（COS 视频） =====
// 填入腾讯云 COS 的视频文件地址（需为 https，且小程序端需把该域名加入 downloadFile 合法域名）
// 留空时页面显示「视频地址未配置」占位，填好后自动渲染播放器
export const COS_VIDEO_URL = 'https://dywww-1258673263.cos.ap-guangzhou.myqcloud.com/uploads/20260903/4d24f6cb5c13fc2877b76e8c653927f6.mp4'
// 可选：视频封面图地址（COS 图片），留空则不显示封面
export const COS_VIDEO_POSTER = '鼎耀AI'
// 视频标题（显示在播放器卡片顶部）
export const COS_VIDEO_TITLE = '鼎耀AI'

// ===== 首页「学员中心」：跳转独立学员端小程序 =====
// 目标小程序 AppID：微信公众平台 → 开发管理 → 开发设置 → AppID(小程序ID)。
// 【待填】留空时点击入口只提示"学员中心小程序未配置"，不会跳转；填好后重新编译即可生效。
export const STUDENT_MINI_APP_ID = 'wxdac5af4d16bbd6fc'
// 目标页面路径：留空则打开目标小程序首页；如需指定页面写成 'pages/index/index'（可带 ?from=xxx 参数）。
// 登录态互通需要把票据拼进 path，留空则无法带参数，因此这里显式写目标小程序首页（与留空等效）。
export const STUDENT_MINI_APP_PATH = 'pages/index/index'
// 目标版本：develop=开发版 / trial=体验版 / release=正式版。
// 注意：仅当本工作台是开发版或体验版时该参数有效；本工作台为正式版时微信强制打开目标正式版。
export const STUDENT_MINI_APP_ENV_VERSION = 'release'
// 跳转来源标识，会同时写入 path query（from）与 extraData.source，便于目标小程序区分入口。
export const STUDENT_MINI_APP_SOURCE = 'workbench'
// 若跳转报"appId 不在列表"类错误，需在 manifest.json 的 mp-weixin 节点增加：
// "navigateToMiniProgramAppIdList": ["这里填同一个 AppID"]，然后重新编译。
