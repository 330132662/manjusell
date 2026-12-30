<template>
	<page-shell>
	<view class="page gf-page ny-workbench" :class="{ 'ny-skin': nySkin }" :style="capsuleSafeStyle">
		<watermark-overlay />
		<view class="gf-topbar">
			<view class="gf-back" @click="goBack">‹</view>
			<view class="gf-topbar-mid">
				<text class="gf-title">客服工作台</text>
				<text class="gf-subtitle">会话列表 · {{ sessionTotal }} 位客户</text>
			</view>
			<view class="topbar-holder">
				<view class="more-btn" @click="toggleMore">···</view>
			</view>
		</view>

		<!-- 元旦限定节日横幅 -->
		<view v-if="nySkin" class="ny-strip">
			<text class="ny-strip-ico">🏮</text>
			<text class="ny-strip-text">元旦限定 · 2027 新年快乐</text>
			<text class="ny-strip-sub">愿每场沟通都温暖如春</text>
			<text class="ny-strip-ico">🏮</text>
		</view>

		<!-- 值班状态条：与 PC 后台共用后端状态源；临时关闭上下班功能，恢复时把 dutyFeatureEnable 改回 true -->
		<view v-if="dutyFeatureEnable" class="gf-duty-bar">
			<view class="gf-duty-left">
				<text class="gf-duty-label">值班</text>
				<text class="gf-duty-badge" :class="'is-' + dutyStatus">{{ dutyStatusText() }}</text>
				<text class="gf-duty-tip">{{ dutyStatus === 3 ? '客户来消息自动回下班提醒' : (dutyStatus === 2 ? '仅落库，暂停自动应答' : '自动应答正常') }}</text>
			</view>
			<view class="gf-duty-btns">
				<text class="gf-duty-btn" :class="{ on: dutyStatus === 1 }" @click="changeDuty(1)">上线</text>
				<text class="gf-duty-btn" :class="{ on: dutyStatus === 2 }" @click="changeDuty(2)">挂起</text>
				<text class="gf-duty-btn is-off" :class="{ on: dutyStatus === 3 }" @click="changeDuty(3)">下班</text>
			</view>
		</view>

		<!-- 标题栏下拉菜单 -->
		<view v-if="moreVisible" class="more-mask" @click="moreVisible = false">
			<view class="more-menu" @click.stop>
				<view class="more-menu-hd">快速切换</view>
				<scroll-view scroll-y class="more-menu-list" :style="{ maxHeight: '70vh' }">
					<view class="more-item" @click="goServicePage">
						<text class="more-item-ico ink">话</text>
						<view class="more-item-main">
							<text class="more-item-t">客户会话列表</text>
							<text class="more-item-d">当前 · 会话与消息处理</text>
						</view>
						<text v-if="isCurrentService" class="gf-tag gf-tag-red">当前</text>
					</view>
					<view class="more-item" @click="goDashboard">
						<view class="more-item-ico gold">数</view>
						<view class="more-item-main">
							<text class="more-item-t">客服数据看板</text>
							<text class="more-item-d">统计 · 趋势 · 排行</text>
						</view>
						<text class="more-item-go">›</text>
					</view>
					<view class="more-item" @click="goAccount">
						<view class="more-item-ico ink">号</view>
						<view class="more-item-main">
							<text class="more-item-t">客服账号管理</text>
							<text class="more-item-d">账号 · 接待人员 · 联系我链接</text>
						</view>
						<text class="more-item-go">›</text>
					</view>
					<view class="more-item" @click="goMessage">
						<view class="more-item-ico ink">消</view>
						<view class="more-item-main">
							<text class="more-item-t">访客消息</text>
							<text class="more-item-d">检索 · 整体分析 · AI 分析</text>
						</view>
						<text class="more-item-go">›</text>
					</view>
					<view class="more-item" @click="goCozeFallback">
						<view class="more-item-ico red">兜</view>
						<view class="more-item-main">
							<text class="more-item-t">扣子答不出</text>
							<text class="more-item-d">触发人工 · 安抚文案</text>
						</view>
						<text class="more-item-go">›</text>
					</view>
					<view class="more-divider"></view>
					<view class="more-item" @click="openFontScale">
						<view class="more-item-ico gold">字</view>
						<view class="more-item-main">
							<text class="more-item-t">字体大小</text>
							<text class="more-item-d">当前 · {{ fontScaleLevelLabel() }} · {{ fontScale.toFixed(2) }}x</text>
						</view>
						<text class="more-item-go">›</text>
					</view>
					<view class="more-item" @click="goSwitchIdentity">
						<view class="more-item-ico red">换</view>
						<view class="more-item-main">
							<text class="more-item-t">切换身份</text>
							<text class="more-item-d">返回中转页重新选择主播 / 客服</text>
						</view>
						<text class="more-item-go">›</text>
					</view>
					<view class="more-item danger" @click="doLogout">
						<view class="more-item-ico red">退</view>
						<view class="more-item-main">
							<text class="more-item-t">退出登录</text>
							<text class="more-item-d">清除本地登录态，返回身份选择页</text>
						</view>
						<text class="more-item-go">›</text>
					</view>
				</scroll-view>
			</view>
		</view>

		<!-- 运营公告栏（默认收起，点击展开） -->
		<!-- 列表操作弹层: 全局搜索 / 全部已读 / 刷新 -->
		<view v-if="actionSheetVisible" class="more-mask" @click="actionSheetVisible = false">
			<view class="more-menu" @click.stop>
				<view class="more-menu-hd">列表操作</view>
				<view class="more-item" @click="onListAction('search')">
					<view class="more-item-ico red">搜</view>
					<view class="more-item-main">
						<text class="more-item-t">全局搜索</text>
						<text class="more-item-d">跨全部客户搜索消息正文</text>
					</view>
					<text class="more-item-go">›</text>
				</view>
				<view class="more-item" @click="onListAction('readAll')">
					<view class="more-item-ico gold">读</view>
					<view class="more-item-main">
						<text class="more-item-t">全部标记已读</text>
						<text class="more-item-d">清空所有会话的红点</text>
					</view>
					<text class="more-item-go">›</text>
				</view>
				<view class="more-item" @click="onListAction('reload')">
					<view class="more-item-ico ink">刷</view>
					<view class="more-item-main">
						<text class="more-item-t">刷新会话列表</text>
						<text class="more-item-d">重新拉取最新客户与消息</text>
					</view>
					<text class="more-item-go">›</text>
				</view>
			</view>
		</view>

		<view class="kf-tip" :class="{ expanded: tipExpanded }">
			<view class="kf-tip-head" @click="toggleTip">
				<text class="kf-tip-icon">🌙</text>
				<text class="kf-tip-title">运营公告</text>
				<text v-if="!tipExpanded" class="kf-tip-summary">· 红线 6 条 · 高风险 6 条</text>
				<text class="kf-tip-arrow">{{ tipExpanded ? '收起' : '展开' }}</text>
			</view>
			<view v-if="tipExpanded" class="kf-tip-body">
				<view class="kf-tip-col">
					<text class="kf-tip-sub red">● 绝对红线〈触碰即重罚〉</text>
					<text v-for="(t, i) in redLines" :key="'r' + i" class="kf-tip-line">{{ i + 1 }}. {{ t }}</text>
				</view>
				<view class="kf-tip-col">
					<text class="kf-tip-sub orange">● 高风险行为〈容易拦截限流〉</text>
					<text v-for="(t, i) in riskLines" :key="'o' + i" class="kf-tip-line">{{ i + 1 }}. {{ t }}</text>
				</view>
			</view>
		</view>

		<!-- 操作条 -->
		<view class="action-bar">
			<view class="search-wrap">
				<text class="search-ico">🔍</text>
				<input class="search-input" v-model="nicknameKeyword" placeholder="搜索昵称 / ID" placeholder-class="ph" confirm-type="search" @input="onSearchInput" @confirm="applySearch" />
			</view>
			<view class="action-icons">
				<!-- 通知状态常驻; 搜索/全部已读/刷新收进「操作」弹层 -->
				<view class="act-btn" :class="{ on: notifyOn }" @click="toggleDesktopNotify">铃</view>
				<view class="act-btn" @click="toggleActionSheet">操作</view>
			</view>
		</view>

		<view class="session-filter-row">
			<view class="filter-tab" :class="{ on: !onlyMine }" @click="setOnlyMine(false)">全部会话</view>
			<view class="filter-tab" :class="{ on: onlyMine }" @click="setOnlyMine(true)">我接待中</view>
			<text class="filter-total">{{ sessionTotal }} 位</text>
		</view>

		<scroll-view scroll-y class="gf-scroll" refresher-enabled :refresher-triggered="refreshing" @refresherrefresh="onPullRefresh" @scrolltolower="loadMore">
			<view class="gf-pad list-pad">
				<view v-if="loading && !customers.length" class="gf-state">
					<text class="gf-state-text">加载中…</text>
				</view>
				<view v-else-if="!customers.length" class="gf-state">
					<text class="gf-state-ico">💬</text>
					<text class="gf-state-text">{{ nicknameKeyword ? '未找到客户' : (onlyMine ? '暂无我接待的会话' : '暂无会话') }}</text>
				</view>
				<view v-else class="gf-card customer-card" v-for="c in customers" :key="c.external_userid"
					@click="openChat(c)" @longpress="openCustomerMenu(c)">
					<view class="c-head">
						<view class="c-avatar" :style="{ background: avatarUrl(c) ? 'transparent' : avatarColor(c) }">
							<image v-if="avatarUrl(c)" class="c-avatar-img" :src="avatarUrl(c)" mode="aspectFill"></image>
							<text v-else>{{ avatarText(c) }}</text>
						</view>
						<view class="c-mid">
							<view class="c-name-row">
								<view class="c-name">
									<text class="c-name-nick">{{ c.nickname || briefRemark(c.remark) || '访客' }}</text>
									<text v-if="showRemark(c)" class="c-name-remark">（{{ briefRemark(c.remark) }}）</text>
								</view>
								<!-- 客户渠道标记: 未读角标左侧, 点图标直接改渠道; 图片由后端 base64 返回 -->
								<view v-if="channels.length" class="chan-badge" @click.stop="openChannel(c)">
									<image v-if="channelOf(c.channel_id)" class="chan-img" :src="channelOf(c.channel_id).icon" mode="aspectFill"></image>
									<text v-else class="chan-empty">+</text>
								</view>
								<text v-if="c.unread > 0" class="c-unread">{{ c.unread > 99 ? '99+' : c.unread }}</text>
							</view>
							<text class="c-preview">{{ c.last_msg_content || '暂无消息' }}</text>
						</view>
						<text class="c-time">{{ shortTime(c.last_msg_time) }}</text>
					</view>
					<view class="c-foot">
						<!-- 付费标记真源 gf_wxchannel_kf_user_map.is_paid，按 external_userid 由 session/list 注入 -->
						<text v-if="c.is_paid === 1" class="gf-tag gf-tag-gold">已付费</text>
						<text v-if="c.claim_status !== undefined" class="gf-tag" :class="claimTagClass(c)">{{ claimTagText(c) }}</text>
						<text v-if="c.session_count > 1" class="gf-tag gf-tag-ink">{{ c.session_count }} 个会话</text>
						<text v-if="c.auto_reply === false" class="gf-tag gf-tag-gray">自动回复已关</text>
						<text v-if="c.order_check_status" class="gf-tag" :class="orderStatusClass(c.order_check_status)">{{ orderStatusLabel(c.order_check_status) }}</text>
						<text class="c-admin">{{ c.last_msg_admin_name || c.last_admin_name || '' }}</text>
					</view>
				</view>
				<view v-if="loadingMore" class="list-state">加载中…</view>
				<view v-else-if="!hasMore" class="list-state">没有更多了</view>
			</view>
		</scroll-view>

		<!-- 客户备注弹窗 -->
		<view v-if="remarkVisible" class="gf-mask" @click="remarkVisible = false">
			<view class="gf-sheet" @click.stop>
				<view class="gf-sheet-hd"><text>客户备注 · 完整</text><text class="gf-sheet-x" @click="remarkVisible = false">✕</text></view>
				<view class="gf-sheet-bd">
					<text class="remark-full-label">当前完整备注</text>
					<text class="remark-full-text">{{ remarkCustomer && remarkCustomer.remark ? remarkCustomer.remark : '（暂无备注）' }}</text>
					<textarea class="gf-textarea" v-model="remarkText" placeholder="填写备注，留空清除" placeholder-class="ph" />
				</view>
				<view class="gf-sheet-ft">
					<view class="gf-btn gf-btn-ghost" @click="remarkVisible = false">取消</view>
					<view class="gf-btn gf-btn-primary" @click="saveRemark">保存</view>
				</view>
			</view>
		</view>

		<!-- 自定义长按菜单（替代后台右键） -->
		<view v-if="menuVisible" class="ctx-mask" @click="menuVisible = false">
			<view class="ctx-menu" :style="{ left: menuX + 'px', top: menuY + 'px' }" @click.stop>
				<view class="ctx-item" @click="openChat(menuCustomer)">进入会话</view>
				<view class="ctx-item" @click="onClickAddRemark">添加 / 编辑备注</view>
				<view class="ctx-item" @click="toggleAutoReply(menuCustomer)">{{ menuCustomer && menuCustomer.auto_reply === false ? '开启自动回复' : '关闭自动回复' }}</view>
				<view class="ctx-item" @click="openOrderStatus(menuCustomer)">标记订单状态</view>
				<view class="ctx-item" @click="togglePaid(menuCustomer)">{{ menuCustomer && menuCustomer.is_paid === 1 ? '关闭付费权益' : '开通付费权益' }}</view>
				<view v-if="channels.length" class="ctx-item" @click="openChannel(menuCustomer)">标记来源渠道</view>
			</view>
		</view>

		<!-- 客户渠道选择弹层(图标+名称, 4渠道+清除) -->
		<view v-if="channelVisible" class="gf-mask" @click="channelVisible = false">
			<view class="gf-sheet" @click.stop>
				<view class="gf-sheet-hd"><text>标记来源渠道</text><text class="gf-sheet-x" @click="channelVisible = false">✕</text></view>
				<scroll-view scroll-y class="gf-sheet-bd">
					<view class="chan-opt" @click="chooseChannel({ id: 0, name: '清除标记' })">
						<text class="chan-opt-empty">清除标记</text>
					</view>
					<view v-for="ch in channels" :key="ch.id" class="chan-opt"
						:class="{ on: channelCustomer && Number(channelCustomer.channel_id || 0) === Number(ch.id) }"
						@click="chooseChannel(ch)">
						<image class="chan-opt-img" :src="ch.icon" mode="aspectFill"></image>
						<text class="chan-opt-name">{{ ch.name }}</text>
					</view>
				</scroll-view>
			</view>
		</view>

		<!-- 订单状态选择弹层 -->
		<view v-if="orderStatusVisible" class="gf-mask" @click="orderStatusVisible = false">
			<view class="gf-sheet" @click.stop>
				<view class="gf-sheet-hd"><text>标记订单状态</text><text class="gf-sheet-x" @click="orderStatusVisible = false">✕</text></view>
				<scroll-view scroll-y class="gf-sheet-bd">
					<view v-for="opt in orderOptions" :key="opt.value" class="os-item"
						:class="{ on: orderStatusCustomer && (orderStatusCustomer.order_check_status || '') === opt.value }"
						@click="chooseOrderStatus(opt)">
						<text class="gf-tag" :class="'gf-tag-' + (opt.tone === 'orange' ? 'gold' : opt.tone === 'blue' ? 'ink' : opt.tone === 'green' ? 'ink' : opt.tone)">{{ opt.label }}</text>
					</view>
				</scroll-view>
			</view>
		</view>

		<!-- 全局对话搜索：跨全部客户，点结果进会话并高亮 -->
		<view v-if="globalVisible" class="gf-mask" @click="closeGlobalSearch">
			<view class="gf-sheet sheet-wide" @click.stop>
				<view class="gf-sheet-hd"><text>全局对话搜索</text><text class="gf-sheet-x" @click="closeGlobalSearch">✕</text></view>
				<view class="gf-sheet-bd">
					<view class="global-search-row">
						<input class="gf-input" v-model="globalKeyword" placeholder="跨全部客户搜索消息正文" placeholder-class="ph" @confirm="runGlobalSearch" />
						<view class="gf-btn gf-btn-primary global-search-btn" @click="runGlobalSearch">搜索</view>
					</view>
					<view v-if="!globalSearched" class="gf-state small">
						<text class="gf-state-text">输入关键词，搜索全部客户的对话内容。点击结果跳转至对应会话并高亮。</text>
					</view>
					<view v-else-if="globalSearching" class="gf-state small"><text class="gf-state-text">搜索中…</text></view>
					<view v-else-if="!globalResults.length" class="gf-state small">
						<text class="gf-state-text">未找到包含「{{ globalKeyword }}」的消息</text>
					</view>
					<view v-else class="global-list">
						<view v-for="hit in globalResults" :key="hit.id" class="global-item" @click="jumpToMessage(hit)">
							<view class="global-top">
								<text class="global-name">{{ hit.nickname || shortId(hit.external_userid) }}</text>
								<text v-if="hit.open_kfid_label" class="gf-tag gf-tag-gray">{{ hit.open_kfid_label }}</text>
								<text class="global-time">{{ shortTime(hit.created_at) }}</text>
							</view>
							<text class="global-preview">{{ hit.preview || hit.content || '' }}</text>
							<text class="global-go">跳转 ›</text>
						</view>
					</view>
				</view>
			</view>
		</view>

		<!-- 字体大小设置弹窗 -->
		<view v-if="fontScaleVisible" class="gf-mask" @click="fontScaleVisible = false">
			<view class="gf-sheet" @click.stop>
				<view class="gf-sheet-hd"><text>字体大小</text><text class="gf-sheet-x" @click="fontScaleVisible = false">✕</text></view>
				<view class="gf-sheet-bd font-scale-bd">
					<!-- 预览区 -->
					<view class="fs-preview">
						<text class="fs-preview-name" :style="{ fontSize: scaleRpx(27) }">高手（鼎耀老师客服）</text>
						<text class="fs-preview-msg" :style="{ fontSize: scaleRpx(22) }">同学你好，请看一下这段文字效果。</text>
						<text class="fs-preview-time" :style="{ fontSize: scaleRpx(19) }">当前档位 · {{ fontScaleLevelLabel() }} · {{ fontScale.toFixed(2) }}x</text>
					</view>
					<!-- 横向 5 档 -->
					<view class="fs-slider">
						<view
							v-for="(lv, i) in fontScaleLevels()"
							:key="i"
							class="fs-dot"
							:class="{ on: fontScaleLevelIndex() === i }"
							@click="chooseFontScaleLevel(i)"
						>
							<view class="fs-circle">
								<text :class="'fs-circle-text-' + i" :style="{ fontSize: scaleRpx(14 + i * 2) }">A</text>
							</view>
							<text class="fs-dot-label">{{ lv.label }}</text>
						</view>
					</view>
					<!-- 恢复默认 -->
					<view class="fs-reset" @click="chooseFontScaleLevel(0)">恢复默认（标准 1.0x）</view>
				</view>
				<view class="gf-sheet-ft">
					<view class="gf-btn gf-btn-ghost" @click="fontScaleVisible = false">完成</view>
				</view>
			</view>
		</view>
	</view>
	</page-shell>
</template>

<script>
	import {
		getSessionList, readAllSessions, setAutoReply, setOrderStatus, setCustomerRemark, searchGlobal,
		getKfDutyStatus, setKfDutyStatus,
		getKfChannelList, setCustomerChannel, grantPaidStatus, revokePaidStatus
	} from '@/api/wxkf'
	import {
		backToEntry,
		enterWorkspace,
		clearLoginSession,
		SERVICE_PAGE,
		SERVICE_DASHBOARD_PAGE,
		SERVICE_ACCOUNT_PAGE,
		SERVICE_MESSAGE_PAGE,
		SERVICE_COZE_FALLBACK_PAGE
	} from '@/utils/auth'
	import { kfOrderStatusLabel, kfOrderStatusGfClass, KF_ORDER_STATUS_OPTIONS } from '@/utils/wxkf-order'
	import { isNewYearSkinOn } from '@/utils/festival'

	export default {
		data() {
			return {
				// 元旦限定皮肤开关（取消方式见 utils/festival.js）
				nySkin: isNewYearSkinOn(),
				customers: [],
				sessionPage: 1,
				sessionPageSize: 20,
				sessionTotal: 0,
				hasMore: false,
				loadingMore: false,
				onlyMine: false,
				appliedKeyword: '',
				loadSeq: 0,
				searchTimer: null,
				loading: false,
				refreshing: false,
				nicknameKeyword: '',
				moreVisible: false,
				actionSheetVisible: false,
				// 值班状态(与 PC 后台共用): 1=上线 2=挂起 3=下班
				// 2026-12-24 临时关闭小程序上下班功能: 改回 true 即恢复状态条与切换
				dutyFeatureEnable: false,
				dutyStatus: 1,
				dutySaving: false,
				isCurrentService: true,
				tipExpanded: false,
				notifyOn: false,
				timer: null,
				remarkVisible: false,
				remarkText: '',
				remarkCustomer: null,
				menuVisible: false,
				menuX: 0,
				menuY: 0,
				menuCustomer: null,
				orderOptions: KF_ORDER_STATUS_OPTIONS,
				orderStatusVisible: false,
				orderStatusCustomer: null,
				globalVisible: false,
				globalKeyword: '',
				globalResults: [],
				globalSearching: false,
				globalSearched: false,
				fontScaleVisible: false,
				autoReplyPending: {},
				orderStatusPending: {},
				// 客户渠道字典(会话列表项渠道标记): 进页面拉一次, 图标 base64 由后端返回
				channels: [],
				channelVisible: false,
				channelCustomer: null,
				channelPending: {},
				// 客户「是否付费」开关：真源 gf_wxchannel_kf_user_map.is_paid，会话列表已注入 is_paid
				paidPending: {},
				// 运营公告静态文案（后台 index.vue 原样迁移）
				redLines: [
					'引导站外：私发微信/企微、群二维码、外网链接、收款码，引导脱离平台交易、私下转账',
					'敏感内容：涉黄赌毒、暴力、政治敏感、造谣、诋毁平台/竞品',
					'侵权违规：发送盗版资料、扫描件、无授权素材',
					'资质越界：擅自提供医疗、法律、金融等无资质咨询',
					'隐私泄露：外传客户手机号、地址、订单信息',
					'冒充官方：谎称微信、小店平台工作人员'
				],
				riskLines: [
					'利诱好评：索要好评截图、用福利换好评',
					'虚假宣传：夸大课程效果、承诺超出商品范围的服务',
					'乱发小程序：非订单交付场景、非同主体小程序卡片主动推送',
					'骚扰群发：批量发送广告、无关营销消息',
					'冲突激化：和客户争吵、言语过激，不按标准话术应对负面情绪',
					'违规素材：随意发送无关图片、视频'
				]
			}
		},
		onLoad() {
			this.loadChannels()
			this.loadDutyStatus()
		},
		onShow() {
			this.loadDutyStatus()
			this.load(true)
			if (this.timer) clearInterval(this.timer)
			this.timer = setInterval(() => this.load(true), 10000)
		},
		onHide() {
			if (this.timer) clearInterval(this.timer)
			this.timer = null
		},
		onUnload() {
			if (this.timer) clearInterval(this.timer)
			if (this.searchTimer) clearTimeout(this.searchTimer)
		},
		methods: {
			// ===== 值班状态：上线 / 挂起 / 下班 =====
			dutyStatusText() {
				return ({ 1: '上线', 2: '挂起', 3: '下班' })[this.dutyStatus] || '上线'
			},
			async loadDutyStatus() {
				if (!this.dutyFeatureEnable) return
				try {
					const res = await getKfDutyStatus()
					if (res && res.status) this.dutyStatus = Number(res.status)
				} catch (e) {
					// 查询失败保留当前显示，不打断工作台
				}
			},
			async changeDuty(status) {
				if (!this.dutyFeatureEnable || this.dutySaving || status === this.dutyStatus) return
				if (status === 3) {
					const ok = await new Promise((resolve) => {
						uni.showModal({
							title: '确认切换为下班？',
							content: '下班后客户消息仍会存入工作台，但不再自动应答；系统会回复一条下班提醒（服务时间 8:30~22:00）。',
							confirmText: '确认下班',
							cancelText: '取消',
							success: (r) => resolve(!!r.confirm)
						})
					})
					if (!ok) return
				}
				this.dutySaving = true
				try {
					await setKfDutyStatus({ status })
					this.dutyStatus = status
					uni.showToast({ title: '已切换为「' + this.dutyStatusText() + '」', icon: 'none' })
				} catch (e) {
					uni.showToast({ title: '切换值班状态失败', icon: 'none' })
				} finally {
					this.dutySaving = false
				}
			},

			// 服务端分页：搜索/筛选变化回到第一页；轮询只刷新当前已加载页，保留乐观值。
			async load(silent = false) {
				const seq = ++this.loadSeq
				if (!silent) this.loading = true
				try {
					const res = await getSessionList({
						page: this.sessionPage,
						page_size: this.sessionPageSize,
						keyword: this.appliedKeyword,
						only_mine: this.onlyMine ? 1 : 0
					})
					if (seq !== this.loadSeq) return
					const items = (res && res.items) || []
					this.sessionTotal = Number((res && res.total) || 0)
					// 最后一条被移出当前页时自动退一页，避免轮询后出现空白列表。
					if (!items.length && this.sessionPage > 1) {
						this.sessionPage--
						return this.load(silent)
					}
					const oldMap = {}
					this.customers.forEach((c) => { oldMap[c.external_userid] = c })
					this.customers = items.map((it) => {
						const old = oldMap[it.external_userid]
						const local = {}
						if (old && this.autoReplyPending[it.external_userid]) local.auto_reply = old.auto_reply
						if (old && this.orderStatusPending[it.external_userid]) local.order_check_status = old.order_check_status
						if (old && this.channelPending[it.external_userid]) local.channel_id = old.channel_id
						if (old && this.paidPending[it.external_userid]) local.is_paid = old.is_paid
						return Object.assign({}, it, local)
					})
					this.hasMore = this.sessionPage * this.sessionPageSize < this.sessionTotal
				} catch (e) {
				} finally {
					if (seq === this.loadSeq) {
						this.loading = false
						this.refreshing = false
					}
				}
			},
			async loadMore() {
				if (this.loading || this.loadingMore || !this.hasMore) return
				const seq = this.loadSeq
				this.loadingMore = true
				try {
					const res = await getSessionList({
						page: this.sessionPage + 1,
						page_size: this.sessionPageSize,
						keyword: this.appliedKeyword,
						only_mine: this.onlyMine ? 1 : 0
					})
					if (seq !== this.loadSeq) return
					const items = (res && res.items) || []
					const ids = new Set(this.customers.map((c) => c.external_userid))
					this.customers = this.customers.concat(items.filter((c) => !ids.has(c.external_userid)))
					this.sessionPage++
					this.sessionTotal = Number((res && res.total) || this.sessionTotal)
					this.hasMore = this.sessionPage * this.sessionPageSize < this.sessionTotal
				} catch (e) {
				} finally {
					this.loadingMore = false
				}
			},
			onSearchInput() {
				if (this.searchTimer) clearTimeout(this.searchTimer)
				this.searchTimer = setTimeout(() => this.applySearch(), 350)
			},
			applySearch() {
				if (this.searchTimer) clearTimeout(this.searchTimer)
				this.appliedKeyword = (this.nicknameKeyword || '').trim()
				this.sessionPage = 1
				this.customers = []
				this.load()
			},
			setOnlyMine(value) {
				if (this.onlyMine === value) return
				this.onlyMine = value
				this.sessionPage = 1
				this.customers = []
				this.load()
			},
			reload() { this.sessionPage = 1; this.load() },
			onPullRefresh() { this.refreshing = true; this.reload() },
			toggleTip() { this.tipExpanded = !this.tipExpanded },
			shortTime(t) {
				if (!t) return ''
				return String(t).slice(5, 16)
			},
			// 认领归属标签：与 session/list 的 claim_* 保持一致
			claimTagClass(c) {
				if (!c || c.claim_status == 0 || c.claim_is_public) return 'gf-tag-gold'
				return c.claim_is_owner ? 'gf-tag-ink' : 'gf-tag-gray'
			},
			claimTagText(c) {
				if (!c || c.claim_status == 0 || c.claim_is_public) return '未认领'
				if (c.claim_is_owner) return '我服务中'
				return (c.claim_owner_admin_name || '其他管理员') + ' 服务中'
			},
			avatarText(c) {
				const n = c.remark || c.nickname || c.external_userid || '客'
				return String(n).slice(-2)
			},
			/** 微信头像：http 升级为 https，避免混合内容被拦截；无头像返回空串走文字兜底 */
			avatarUrl(c) {
				const s = c && c.avatar ? String(c.avatar).trim() : ''
				if (!s) return ''
				return s.indexOf('http://') === 0 ? 'https://' + s.slice(7) : s
			},
			/** 会话列表备注最多显示 5 个字，超出省略；完整备注在长按菜单「编辑备注」里查看 */
			briefRemark(remark) {
				const s = (remark || '').trim()
				if (!s) return ''
				return s.length > 5 ? s.slice(0, 5) + '…' : s
			},
			/** 昵称在前、备注在后：两者都存在且不一致时才附带备注，避免重复 */
			showRemark(c) {
				return !!(c && c.remark && c.nickname && c.remark !== c.nickname)
			},
			avatarColor(c) {
				const id = c.external_userid || ''
				let h = 0
				for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 360
				return `hsl(${h}, 32%, 42%)`
			},
			orderStatusLabel(code) { return kfOrderStatusLabel(code) },
			orderStatusClass(code) {
				return kfOrderStatusGfClass(code)
			},
			openChat(c) {
				this.menuVisible = false
				uni.navigateTo({
					url: '/pages/wxkf-chat/index?external_userid=' + encodeURIComponent(c.external_userid) +
						'&nickname=' + encodeURIComponent(c.remark || c.nickname || '访客')
				})
			},
			// 长按打开菜单（替代右键），取触摸坐标
			openCustomerMenu(c) {
				this.menuCustomer = c
				// 长按事件在 uni 端无坐标参数，默认居中显示
				this.menuX = (uni.getSystemInfoSync().windowWidth - 200) / 2
				this.menuY = uni.getSystemInfoSync().windowHeight / 2
				this.menuVisible = true
			},
			onClickAddRemark() {
				this.menuVisible = false
				this.remarkCustomer = this.menuCustomer
				this.remarkText = this.menuCustomer.remark || ''
				this.remarkVisible = true
			},
			async saveRemark() {
				const c = this.remarkCustomer
				if (!c) return
				try {
					await setCustomerRemark({ external_userid: c.external_userid, remark: this.remarkText })
					c.remark = this.remarkText
					this.remarkVisible = false
					uni.showToast({ title: '已保存', icon: 'success' })
				} catch (e) {}
			},
			// 自动回复开关：乐观更新 + 失败回滚
			async toggleAutoReply(c) {
				this.menuVisible = false
				if (!c || this.autoReplyPending[c.external_userid]) return
				const prev = c.auto_reply !== false
				const next = !prev
				c.auto_reply = next
				this.autoReplyPending[c.external_userid] = true
				try {
					await setAutoReply({ external_userid: c.external_userid, enabled: next })
					uni.showToast({ title: next ? '已开启自动回复' : '已关闭自动回复', icon: 'none' })
				} catch (e) {
					c.auto_reply = prev // 失败回滚
				} finally {
					setTimeout(() => { delete this.autoReplyPending[c.external_userid] }, 2000)
				}
			},
			openOrderStatus(c) {
				this.menuVisible = false
				this.orderStatusCustomer = c
				this.orderStatusVisible = true
			},
			// 订单状态标记：乐观更新 + 失败回滚
			async chooseOrderStatus(opt) {
				const c = this.orderStatusCustomer
				this.orderStatusVisible = false
				if (!c || this.orderStatusPending[c.external_userid]) return
				const prev = c.order_check_status || ''
				const next = opt.value
				c.order_check_status = next
				this.orderStatusPending[c.external_userid] = true
				try {
				const res = await setOrderStatus({ external_userid: c.external_userid, status: next })
				// 后端按退款状态联动付费权益，用服务端真值就地同步，避免开关显示滞后。
				if (res && typeof res.is_paid !== 'undefined') c.is_paid = Number(res.is_paid) === 1 ? 1 : 0
				const paidTip = res && res.paid_auto_synced
					? (Number(res.is_paid) === 1 ? '，已自动开通付费' : '，已自动停用付费') : ''
				uni.showToast({ title: (next ? '已标记：' + opt.label : '已清除标记') + paidTip, icon: 'none' })
				} catch (e) {
					c.order_check_status = prev // 失败回滚
				} finally {
					setTimeout(() => { delete this.orderStatusPending[c.external_userid] }, 2000)
				}
			},
			// ===== 客户渠道(会话列表项来源渠道标记) =====
			// 权限口径: uni 端登录态不携带 btnroles, 入口对所有客服管理员开放,
			// 真正鉴权由后端 RBAC 按 /admin/wxkf/session/channel(9297节点)兜底, 无权限者点击后端拒绝并 toast。
			channelOf(id) {
				const n = Number(id || 0)
				return this.channels.find((ch) => Number(ch.id) === n) || null
			},
			async loadChannels() {
				try {
					const res = await getKfChannelList()
					this.channels = (res && res.items) || []
				} catch (e) {
					this.channels = []
				}
			},
			openChannel(c) {
				this.menuVisible = false
				this.channelCustomer = c
				this.channelVisible = true
			},
			// 设置客户渠道: 乐观更新 + 失败回滚; id=0 为清除标记
			async chooseChannel(ch) {
				const c = this.channelCustomer
				this.channelVisible = false
				if (!c || this.channelPending[c.external_userid]) return
				const ext = c.external_userid
				const prev = Number(c.channel_id || 0)
				const next = Number(ch.id || 0)
				if (prev === next) return
				c.channel_id = next
				this.channelPending[ext] = true
				try {
					await setCustomerChannel({ external_userid: ext, channel_id: next })
					uni.showToast({ title: next === 0 ? '已清除渠道标记' : '已设为：' + (ch.name || next), icon: 'none' })
				} catch (e) {
					c.channel_id = prev // 失败回滚(含后端无 9297 权限)
				} finally {
					setTimeout(() => { delete this.channelPending[ext] }, 2000)
				}
			},
			// ===== 客户「是否付费」开关 =====
			// 与后台 /system/paid-access、客服工作台/客户列表复用同一套开通/停用接口；
			// 2026-12-11 起「付费即全通」，不做接口授权留档。后端 RBAC 按
			// /admin/paid/status/grant|revoke 兜底，无权限者返回业务错误并 toast。
			// 乐观更新 + 失败回滚，轮询期间保留本地值避免闪回。
			async togglePaid(c) {
				this.menuVisible = false
				if (!c) return
				const ext = c.external_userid
				if (!ext || this.paidPending[ext]) return
				const prev = c.is_paid === 1
				const next = !prev
				c.is_paid = next ? 1 : 0
				this.paidPending[ext] = true
				const remark = `客服工作台uni-${ext}`
				try {
					if (next) {
						await grantPaidStatus({
							external_userid: ext,
							user_id: Number(c.member_id || 0),
							is_paid: 1,
							source: 'manual',
							remark
						})
					} else {
						await revokePaidStatus({
							external_userid: ext,
							user_id: Number(c.member_id || 0),
							remark
						})
					}
					uni.showToast({ title: next ? '已开通付费权益' : '已关闭付费权益', icon: 'none' })
				} catch (e) {
					c.is_paid = prev ? 1 : 0 // 失败回滚（含后端无 paid 权限）
				} finally {
					setTimeout(() => { delete this.paidPending[ext] }, 2000)
				}
			},
			async readAll() {
				try {
					await readAllSessions()
					uni.showToast({ title: '已全部已读', icon: 'success' })
					this.load(true)
				} catch (e) {}
			},
			// uni 端无 Web Notification，降级为本地开关提示（不确定项，见迁移规格第三节）
			toggleDesktopNotify() {
				this.notifyOn = !this.notifyOn
				uni.showToast({
					title: this.notifyOn ? '已开启提醒（依赖 App 推送）' : '已关闭提醒',
					icon: 'none'
				})
			},
			/** 标题栏下拉 */
			toggleMore() {
				this.actionSheetVisible = false
				this.moreVisible = !this.moreVisible
			},
			/** 列表操作弹层: 只做分发, 逻辑复用原有方法 */
			toggleActionSheet() {
				this.moreVisible = false
				this.actionSheetVisible = !this.actionSheetVisible
			},
			onListAction(key) {
				this.actionSheetVisible = false
				if (key === 'search') this.openGlobalSearch()
				else if (key === 'readAll') this.readAll()
				else if (key === 'reload') this.reload()
			},
			/** 客服其他页面：会话列表（当前页） */
			goServicePage() {
				this.moreVisible = false
				if (this.isCurrentService) return
				enterWorkspace(SERVICE_PAGE)
			},
			/** 客服其他页面：数据看板 */
			goDashboard() {
				this.moreVisible = false
				enterWorkspace(SERVICE_DASHBOARD_PAGE)
			},
			/** 客服其他页面：账号与接待人员 */
			goAccount() {
				this.moreVisible = false
				enterWorkspace(SERVICE_ACCOUNT_PAGE)
			},
			/** 客服其他页面：访客消息检索与分析 */
			goMessage() {
				this.moreVisible = false
				enterWorkspace(SERVICE_MESSAGE_PAGE)
			},
			/** 客服其他页面：扣子答不出触发人工 */
			goCozeFallback() {
				this.moreVisible = false
				enterWorkspace(SERVICE_COZE_FALLBACK_PAGE)
			},
			// ---- 全局对话搜索（跨全部客户，点结果跳转具体消息） ----
			openGlobalSearch() {
				this.globalVisible = true
				this.globalSearched = false
				this.globalResults = []
			},
			closeGlobalSearch() { this.globalVisible = false },
			shortId(id) {
				const s = String(id || '')
				return s.length > 18 ? s.slice(0, 10) + '…' + s.slice(-6) : s
			},
			async runGlobalSearch() {
				const kw = (this.globalKeyword || '').trim()
				if (!kw) { uni.showToast({ title: '请输入关键词', icon: 'none' }); return }
				if (this.globalSearching) return
				this.globalSearching = true
				try {
					const res = await searchGlobal({ keyword: kw })
					this.globalResults = (res && res.items) || []
				} catch (e) {
					this.globalResults = []
				} finally {
					this.globalSearching = false
					this.globalSearched = true
				}
			},
			jumpToMessage(hit) {
				this.globalVisible = false
				// 目标消息属于哪个 open_kfid 由聊天页按「全部会话」加载，确保一定可见
				uni.navigateTo({
					url: '/pages/wxkf-chat/index?external_userid=' + encodeURIComponent(hit.external_userid || '') +
						'&nickname=' + encodeURIComponent(hit.nickname || '访客') +
						'&highlight_id=' + encodeURIComponent(hit.id || '')
				})
			},
			/** 切换身份：回中转页重新选择 */
			goSwitchIdentity() {
				this.moreVisible = false
				backToEntry()
			},
			/** 退出登录：清除缓存 + 回身份选择页（not-logged） */
			doLogout() {
				this.moreVisible = false
				uni.showModal({
					title: '退出登录',
					content: '确认要退出登录吗？',
					success: (r) => {
						if (!r.confirm) return
						try { clearLoginSession() } catch (e) {}
						uni.reLaunch({ url: '/pages/not-logged/index' })
					}
				})
			},
			/** 打开字体大小设置 */
			openFontScale() {
				this.moreVisible = false
				this.fontScaleVisible = true
			},
			/** 选择字体档位：实时生效 + 持久化 */
			chooseFontScaleLevel(idx) {
				this.setFontScaleLevel(idx)
			},
			goBack() { backToEntry() }
		}
	}
</script>

<style lang="scss" scoped>
	@import '../../styles/guofeng-vars.scss';

	.page { height: 100vh; display: flex; flex-direction: column; overflow: hidden; }
	.topbar-holder { width: 64rpx; display: flex; align-items: center; justify-content: flex-end; }
	.more-btn {
		width: 56rpx; height: 56rpx; line-height: 48rpx; text-align: center;
		font-size: calc(var(--fs-title) - 10rpx); font-weight: 700; letter-spacing: 2rpx;
		color: $gf-cinnabar; border: 1rpx solid $gf-line; border-radius: 10rpx;
		background: $gf-card;
		&:active { background: rgba(178, 58, 46, 0.06); }
	}

	/* 值班状态条 */
	.gf-duty-bar {
		flex-shrink: 0;
		display: flex; align-items: center; justify-content: space-between;
		gap: 12rpx; flex-wrap: wrap;
		margin: 8rpx 20rpx 4rpx; padding: 12rpx 16rpx;
		background: $gf-card; border: 1rpx solid $gf-line-soft; border-radius: 12rpx;
	}
	.gf-duty-left { display: flex; align-items: center; gap: 10rpx; flex-wrap: wrap; min-width: 0; }
	.gf-duty-label { font-size: var(--fs-caption); color: $gf-ink-3; }
	.gf-duty-badge {
		padding: 4rpx 14rpx; border-radius: 999rpx; font-size: var(--fs-caption);
		color: $gf-indigo; background: rgba(58, 74, 82, 0.10);
		&.is-2 { color: $gf-cinnabar; background: $gf-cinnabar-soft; }
		&.is-3 { color: #fff; background: $gf-cinnabar; }
	}
	.gf-duty-tip { font-size: var(--fs-caption); color: $gf-ink-3; }
	.gf-duty-btns { display: flex; gap: 8rpx; }
	.gf-duty-btn {
		padding: 8rpx 18rpx; font-size: var(--fs-caption); line-height: 1.2;
		color: $gf-ink-2; border: 1rpx solid $gf-line; border-radius: 8rpx;
		&.on { color: #fff; background: $gf-indigo; border-color: $gf-indigo; }
		&.is-off.on { background: $gf-cinnabar; border-color: $gf-cinnabar; }
		&:active { opacity: 0.75; }
	}

	/* 标题栏下拉 */
	.more-mask {
		position: fixed; left: 0; right: 0; top: 0; bottom: 0; z-index: 90;
	}
	.more-menu {
		position: fixed; right: 20rpx;
		top: calc(var(--gf-capsule-safe, 96rpx) + 96rpx);
		width: 480rpx;
		background: $gf-card; border: 1rpx solid $gf-line; border-radius: 14rpx;
		box-shadow: 0 12rpx 36rpx rgba(26, 24, 21, 0.16);
		padding: 8rpx 0; overflow: hidden;
	}
	.more-menu-hd {
		padding: 16rpx 24rpx 12rpx;
		font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', serif;
		font-size: var(--fs-subtitle); font-weight: 700; color: $gf-ink; letter-spacing: 2rpx;
	}
	.more-item {
		display: flex; align-items: center; gap: 16rpx;
		padding: 20rpx 24rpx;
		&:active { background: rgba(201, 162, 75, 0.08); }
	}
	.more-item-ico {
		flex-shrink: 0; width: 52rpx; height: 52rpx; line-height: 52rpx; text-align: center;
		border-radius: 8rpx; font-size: var(--fs-subtitle); font-weight: 700;
		font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', serif;
		&.ink { color: $gf-indigo; border: 2rpx solid $gf-indigo; background: rgba(58, 74, 82, 0.06); }
		&.gold { color: #8a6a1f; border: 2rpx solid $gf-gold; background: rgba(201, 162, 75, 0.1); }
		&.red { color: $gf-cinnabar; border: 2rpx solid $gf-cinnabar; background: rgba(178, 58, 46, 0.06); }
	}
	.more-item-main { flex: 1; display: flex; flex-direction: column; gap: 6rpx; }
	.more-item-t { font-size: var(--fs-body); font-weight: 600; color: $gf-ink; }
	.more-item-d { font-size: var(--fs-caption); color: $gf-ink-3; }
	.more-item-go { font-size: calc(var(--fs-title) - 2rpx); color: $gf-ink-3; }
	.more-divider { height: 1rpx; background: $gf-line-soft; margin: 8rpx 24rpx; }

	/* 运营公告 */
	.kf-tip {
		flex-shrink: 0;
		margin: 16rpx 28rpx 0;
		background: $gf-card;
		border: 1rpx solid $gf-line;
		border-radius: 12rpx;
		overflow: hidden;
	}
	.kf-tip-head { display: flex; align-items: center; gap: 10rpx; padding: 18rpx 20rpx; }
	.kf-tip-icon { font-size: calc(var(--fs-subtitle) + 2rpx); }
	.kf-tip-title { font-size: calc(var(--fs-subtitle) + 2rpx); font-weight: 700; color: $gf-ink; }
	.kf-tip-summary { flex: 1; font-size: var(--fs-caption); color: $gf-ink-3; }
	.kf-tip-arrow { font-size: var(--fs-caption); color: $gf-cinnabar; }
	.kf-tip-body { padding: 0 20rpx 20rpx; }
	.kf-tip-col { margin-top: 16rpx; }
	.kf-tip-sub { display: block; font-size: calc(var(--fs-caption) + 2rpx); font-weight: 700; margin-bottom: 8rpx; }
	.kf-tip-sub.red { color: $gf-cinnabar; }
	.kf-tip-sub.orange { color: #c97a1e; }
	.kf-tip-line { display: block; font-size: var(--fs-caption); line-height: 1.7; color: $gf-ink-2; }

	/* 操作条 */
	.action-bar { flex-shrink: 0; display: flex; gap: 14rpx; align-items: center; padding: 16rpx 28rpx; }
	.search-wrap {
		flex: 1; display: flex; align-items: center; gap: 10rpx; height: 72rpx;
		background: $gf-card; border: 1rpx solid $gf-line-soft; border-radius: 10rpx; padding: 0 18rpx;
	}
	.search-ico { font-size: var(--fs-subtitle); }
	.search-input { flex: 1; font-size: calc(var(--fs-body) - 2rpx); color: $gf-ink; }
	.ph { color: $gf-ink-3; }
	.action-icons { display: flex; gap: 8rpx; }
	.act-btn {
		width: 64rpx; height: 64rpx; line-height: 64rpx; text-align: center;
		font-size: var(--fs-subtitle); color: $gf-ink-2; border: 1rpx solid $gf-line;
		border-radius: 10rpx; background: $gf-card;
	}
	.act-btn.on { color: #fdf6e6; background: $gf-cinnabar; border-color: $gf-gold; }

	.session-filter-row { flex-shrink: 0; display: flex; align-items: center; gap: 12rpx; padding: 0 28rpx 14rpx; }
	.filter-tab { padding: 10rpx 22rpx; font-size: var(--fs-caption); color: $gf-ink-2; border: 1rpx solid $gf-line; border-radius: 999rpx; background: $gf-card; }
	.filter-tab.on { color: $gf-paper; background: $gf-indigo; border-color: $gf-indigo; }
	.filter-total { margin-left: auto; font-size: var(--fs-caption); color: $gf-ink-3; }
	.list-state { padding: 24rpx 0; text-align: center; font-size: var(--fs-caption); color: $gf-ink-3; }

	.list-pad { padding-top: 4rpx; }
	.customer-card { padding: 22rpx 20rpx; }
	.c-head { display: flex; align-items: center; gap: 16rpx; }
	.c-avatar {
		flex-shrink: 0; width: 76rpx; height: 76rpx; border-radius: 12rpx;
		display: flex; align-items: center; justify-content: center;
		color: #fdf6e6; font-size: var(--fs-subtitle); font-weight: 700;
		overflow: hidden;
	}
	.c-avatar-img { width: 100%; height: 100%; display: block; }
	.c-mid { flex: 1; min-width: 0; }
	.c-name-row { display: flex; align-items: center; gap: 12rpx; }
	.c-name { flex: 1; min-width: 0; font-size: var(--fs-body); font-weight: 600; color: $gf-ink; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.c-name-nick { color: $gf-ink; }
	.c-name-remark { margin-left: 6rpx; font-size: calc(var(--fs-caption) + 2rpx); font-weight: 400; color: $gf-ink-3; }
	.c-unread {
		flex-shrink: 0; min-width: 34rpx; height: 34rpx; line-height: 34rpx; text-align: center;
		padding: 0 8rpx; font-size: var(--fs-caption); color: #fdf6e6; background: $gf-cinnabar; border-radius: 999rpx;
	}
	/* 客户渠道标记(未读角标左侧): 有渠道显示图标, 未设置显示 + 号, 点击弹出选择 */
	.chan-badge {
		flex-shrink: 0; width: 40rpx; height: 40rpx; border-radius: 50%; overflow: hidden;
		display: flex; align-items: center; justify-content: center;
		background: rgba(58, 74, 82, 0.06); border: 1rpx solid $gf-line;
	}
	.chan-img { width: 100%; height: 100%; display: block; }
	.chan-empty { font-size: 26rpx; line-height: 1; color: $gf-ink-3; }
	.c-preview { display: block; margin-top: 8rpx; font-size: calc(var(--fs-caption) + 2rpx); color: $gf-ink-3; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.c-time { flex-shrink: 0; font-size: calc(var(--fs-caption) - 1rpx); color: $gf-ink-3; }
	.c-foot { display: flex; align-items: center; flex-wrap: wrap; gap: 10rpx; margin-top: 16rpx; }
	.c-admin { margin-left: auto; font-size: calc(var(--fs-caption) - 1rpx); color: $gf-ink-3; }

	/* 备注弹窗 */
	.gf-sheet { width: 84vw; }
	.gf-sheet-bd { padding: 10rpx 0 20rpx; }
	.remark-full-label { display: block; margin-bottom: 6rpx; font-size: var(--fs-caption); color: $gf-ink-3; }
	.remark-full-text { display: block; margin-bottom: 18rpx; font-size: var(--fs-body); line-height: 1.5; color: $gf-ink; word-break: break-all; }
	.gf-sheet-ft { display: flex; gap: 16rpx; }
	.gf-sheet-ft .gf-btn { flex: 1; }

	/* 长按菜单 */
	.ctx-mask { position: fixed; inset: 0; z-index: 99; }
	.ctx-menu {
		position: absolute; width: 200rpx; background: $gf-card;
		border: 1rpx solid $gf-line; border-radius: 12rpx; overflow: hidden;
		box-shadow: 0 8rpx 30rpx rgba(26, 24, 21, 0.18);
	}
	.ctx-item { padding: 22rpx 24rpx; font-size: calc(var(--fs-body) - 2rpx); color: $gf-ink; border-bottom: 1rpx solid $gf-line-soft; }
	.ctx-item:last-child { border-bottom: none; }

	/* 订单状态选择 */
	.os-item { padding: 18rpx 20rpx; margin-bottom: 8rpx; border: 1rpx solid $gf-line-soft; border-radius: 8rpx; }
	.os-item.on { border-color: $gf-cinnabar; background: rgba(178, 58, 46, 0.05); }

	/* 客户渠道选择 */
	.chan-opt {
		display: flex; align-items: center; gap: 16rpx;
		padding: 16rpx 20rpx; margin-bottom: 8rpx;
		border: 1rpx solid $gf-line-soft; border-radius: 8rpx;
	}
	.chan-opt.on { border-color: $gf-cinnabar; background: rgba(178, 58, 46, 0.05); }
	.chan-opt-img { width: 48rpx; height: 48rpx; flex-shrink: 0; border-radius: 8rpx; display: block; }
	.chan-opt-empty { width: 48rpx; flex-shrink: 0; text-align: center; font-size: 26rpx; color: $gf-ink-3; }
	.chan-opt-name { font-size: var(--fs-body); color: $gf-ink; }

	/* 全局搜索 */
	.sheet-wide { width: calc(100% - 40rpx); }
	.global-search-row { display: flex; gap: 12rpx; margin-bottom: 16rpx; }
	.global-search-btn { flex-shrink: 0; height: 72rpx; line-height: 72rpx; padding: 0 28rpx; }
	.global-item {
		padding: 18rpx 20rpx; margin-bottom: 12rpx;
		background: rgba(58, 74, 82, 0.04); border: 1rpx solid $gf-line-soft; border-radius: 10rpx;
	}
	.global-top { display: flex; align-items: center; gap: 12rpx; }
	.global-name { flex: 1; min-width: 0; font-size: calc(var(--fs-body) - 2rpx); font-weight: 600; color: $gf-ink; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.global-time { flex-shrink: 0; font-size: calc(var(--fs-caption) - 1rpx); color: $gf-ink-3; }
	.global-preview { display: block; margin-top: 10rpx; font-size: calc(var(--fs-caption) + 2rpx); line-height: 1.6; color: $gf-ink-2; word-break: break-all; }
	.global-go { display: block; margin-top: 8rpx; font-size: var(--fs-caption); color: $gf-cinnabar; text-align: right; }

	/* ============================================================
	 * 适老化 CSS 变量覆盖（所有字号引用 var(--fs-body / --fs-subtitle / --fs-caption / --fs-title)）
	 * 根容器 page-shell 挂 .a11y.a11y-lvN 类 → a11y.scss 注入对应档位 CSS 变量
	 * ============================================================ */
	.page.gf-page {
		.gf-title { font-size: var(--fs-title); }
		.gf-subtitle { font-size: calc(var(--fs-caption) - 1rpx); }
		.gf-tag { font-size: var(--fs-caption); }
		.gf-state-text { font-size: calc(var(--fs-body) - 2rpx); }

		/* 运营公告 */
		.kf-tip-title { font-size: calc(var(--fs-subtitle) + 2rpx); }
		.kf-tip-summary { font-size: var(--fs-caption); }
		.kf-tip-sub { font-size: calc(var(--fs-caption) + 2rpx); }
		.kf-tip-line { font-size: var(--fs-caption); }
		.kf-tip-arrow { font-size: var(--fs-caption); }

		/* 操作条 */
		.search-ico { font-size: var(--fs-subtitle); }
		.search-input { font-size: calc(var(--fs-body) - 2rpx); }
		.act-btn { font-size: var(--fs-subtitle); }

		/* 客户卡片 */
		.c-avatar { font-size: var(--fs-subtitle); }
		.c-name { font-size: var(--fs-body); }
		.c-name-nick { font-size: calc(var(--fs-caption) + 2rpx); }
		.c-unread { font-size: var(--fs-caption); }
		.c-preview { font-size: calc(var(--fs-caption) + 2rpx); }
		.c-time { font-size: calc(var(--fs-caption) - 1rpx); }
		.c-admin { font-size: calc(var(--fs-caption) - 1rpx); }

		/* 更多菜单 */
		.more-menu-hd { font-size: var(--fs-subtitle); }
		.more-item-ico { font-size: var(--fs-subtitle); }
		.more-item-t { font-size: var(--fs-body); }
		.more-item-d { font-size: var(--fs-caption); }
		.more-item-go { font-size: calc(var(--fs-title) - 2rpx); }

		/* 长按菜单 */
		.ctx-item { font-size: calc(var(--fs-body) - 2rpx); }

		/* 全局搜索结果 */
		.global-name { font-size: calc(var(--fs-body) - 2rpx); }
		.global-time { font-size: calc(var(--fs-caption) - 1rpx); }
		.global-preview { font-size: calc(var(--fs-caption) + 2rpx); }
		.global-go { font-size: var(--fs-caption); }
	}

	/* ---------- 字体设置弹窗 ---------- */
	.font-scale-bd { padding-top: 32rpx; }
	.fs-preview {
		background: rgba(253, 246, 230, 0.7);
		border: 1rpx solid $gf-line-soft;
		border-radius: 14rpx;
		padding: 24rpx 26rpx;
		margin-bottom: 32rpx;
		display: flex;
		flex-direction: column;
		gap: 10rpx;
	}
	.fs-preview-name {
		font-weight: 700;
		color: $gf-ink;
		font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', serif;
	}
	.fs-preview-msg { color: $gf-ink-2; line-height: 1.6; }
	.fs-preview-time { color: $gf-ink-3; letter-spacing: 1rpx; }

	.fs-slider {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		position: relative;
		padding: 0 8rpx;
	}
	.fs-slider::before {
		/* 横向连接线 */
		content: '';
		position: absolute;
		left: 40rpx;
		right: 40rpx;
		top: 34rpx;
		height: 2rpx;
		background: $gf-line;
		z-index: 0;
	}
	.fs-dot {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 12rpx;
		position: relative;
		z-index: 1;
		cursor: pointer;
	}
	.fs-circle {
		width: 68rpx;
		height: 68rpx;
		border-radius: 50%;
		border: 2rpx solid $gf-line;
		background: #fffdf7;
		display: flex;
		align-items: center;
		justify-content: center;
		font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', serif;
		font-weight: 700;
		color: $gf-ink-3;
		transition: all 0.18s ease;
	}
	.fs-dot.on .fs-circle {
		background: $gf-cinnabar;
		border-color: $gf-cinnabar;
		color: #fffdf7;
		box-shadow: 0 6rpx 18rpx rgba(178, 58, 46, 0.3);
		transform: scale(1.08);
	}
	.fs-dot-label {
		font-size: var(--fs-caption);
		color: $gf-ink-3;
		letter-spacing: 1rpx;
	}
	.fs-dot.on .fs-dot-label {
		color: $gf-cinnabar;
		font-weight: 700;
	}
	.fs-reset {
		text-align: center;
		padding: 24rpx 0 8rpx;
		font-size: calc(var(--fs-caption) + 2rpx);
		color: $gf-ink-3;
		letter-spacing: 1rpx;
	}

	/* ============================================================
	 * 元旦限定皮肤 · 消息列表（根节点带 .ny-skin 时生效）
	 * ============================================================ */
	.ny-skin.ny-workbench .gf-topbar {
		position: relative;
		overflow: hidden;
		padding-bottom: 24rpx;
		border-bottom: 0;
		background: linear-gradient(150deg, #c62f26 0%, #a8231c 54%, #8f1b17 100%);
		box-shadow: 0 8rpx 22rpx rgba(168, 35, 28, 0.26);
	}

	.ny-skin.ny-workbench .gf-topbar::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		bottom: 0;
		background:
			radial-gradient(circle at 82% 24%, rgba(255, 220, 140, 0.42) 0%, rgba(255, 220, 140, 0) 34%),
			radial-gradient(circle at 12% 84%, rgba(255, 220, 140, 0.24) 0%, rgba(255, 220, 140, 0) 32%);
		pointer-events: none;
		z-index: 0;
	}

	.ny-skin.ny-workbench .gf-topbar::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 5rpx;
		background-image: linear-gradient(90deg, #d8a550 0%, #fff0c8 24%, #d8a550 50%, #fff0c8 76%, #d8a550 100%);
		opacity: 1;
		z-index: 1;
	}

	.ny-skin.ny-workbench .gf-topbar-mid,
	.ny-skin.ny-workbench .gf-back,
	.ny-skin.ny-workbench .topbar-holder {
		position: relative;
		z-index: 2;
	}

	.ny-skin.ny-workbench .gf-title {
		color: #fff3d6;
		letter-spacing: 8rpx;
		text-shadow: 0 3rpx 10rpx rgba(80, 10, 8, 0.42);
	}

	.ny-skin.ny-workbench .gf-subtitle {
		color: rgba(255, 240, 214, 0.86);
	}

	.ny-skin.ny-workbench .gf-back {
		color: #fff0cf;
		border-color: rgba(255, 224, 160, 0.72);
		background: rgba(255, 240, 214, 0.14);
	}

	.ny-skin.ny-workbench .more-btn {
		color: #ffe9b8;
		border-color: rgba(255, 224, 160, 0.72);
		background: rgba(255, 240, 214, 0.14);
	}

	.ny-skin.ny-workbench .gf-duty-bar {
		background: #fffbf2;
		border-color: rgba(216, 165, 80, 0.55);
		border-radius: 16rpx;
		box-shadow: 0 4rpx 12rpx rgba(168, 35, 28, 0.06);
	}

	.ny-skin.ny-workbench .gf-duty-badge.is-2 {
		background: #f7dcd2;
	}

	.ny-skin.ny-workbench .kf-tip {
		background: #fffbf2;
		border-color: rgba(216, 165, 80, 0.55);
		border-radius: 18rpx;
		box-shadow: 0 4rpx 12rpx rgba(168, 35, 28, 0.06);
	}

	.ny-skin.ny-workbench .kf-tip-title {
		color: #8f2d24;
	}

	.ny-skin.ny-workbench .search-wrap {
		background: #fffbf2;
		border-color: rgba(216, 165, 80, 0.55);
		border-radius: 14rpx;
	}

	.ny-skin.ny-workbench .act-btn {
		background: #fffbf2;
		border-color: rgba(216, 165, 80, 0.6);
		border-radius: 14rpx;
		color: #8f2d24;
	}

	.ny-skin.ny-workbench .act-btn.on {
		color: #ffe9b8;
		background: linear-gradient(180deg, #d8453a 0%, #a8231c 100%);
		border-color: #f1cc80;
		box-shadow: 0 4rpx 10rpx rgba(168, 35, 28, 0.24);
	}

	.ny-skin.ny-workbench .filter-tab {
		background: #fffbf2;
		border-color: rgba(216, 165, 80, 0.6);
		color: #7a5a44;
	}

	.ny-skin.ny-workbench .filter-tab.on {
		color: #fff3d6;
		background: linear-gradient(180deg, #d8453a 0%, #a8231c 100%);
		border-color: #f1cc80;
		box-shadow: 0 4rpx 10rpx rgba(168, 35, 28, 0.22);
		font-weight: 700;
	}

	.ny-skin.ny-workbench .filter-total {
		color: #a07c4a;
		font-weight: 600;
	}

	.ny-skin.ny-workbench .customer-card {
		border: 1rpx solid rgba(216, 165, 80, 0.62);
		border-radius: 22rpx;
		background: linear-gradient(180deg, #fffdf7 0%, #fff8ec 100%);
		box-shadow: 0 6rpx 18rpx rgba(168, 35, 28, 0.08);
	}

	.ny-skin.ny-workbench .customer-card::before {
		width: 8rpx;
		background: linear-gradient(180deg, #c22e25 0%, #d8a550 100%);
	}

	.ny-skin.ny-workbench .c-avatar {
		border: 2rpx solid #e3bc7c;
		border-radius: 16rpx;
		box-sizing: border-box;
	}

	.ny-skin.ny-workbench .c-name {
		color: #3b2a1f;
	}

	.ny-skin.ny-workbench .c-unread {
		background: linear-gradient(180deg, #e04a3c 0%, #b0231c 100%);
		border: 1rpx solid #f1cc80;
		color: #fff6e6;
	}

	.ny-skin.ny-workbench .c-preview {
		color: #8a7562;
	}

	.ny-skin.ny-workbench .c-time {
		color: #b08a54;
	}

	.ny-skin.ny-workbench .chan-badge {
		border-color: rgba(216, 165, 80, 0.65);
		background: #fff7e8;
	}

	.ny-skin.ny-workbench .gf-tag-gold {
		color: #8a5a18;
		background: rgba(216, 165, 80, 0.18);
		border-color: rgba(216, 165, 80, 0.55);
	}

	.ny-skin.ny-workbench .list-state {
		color: #a2835c;
	}

	.ny-skin.ny-workbench .gf-state-ico {
		color: rgba(194, 46, 37, 0.55);
	}

	.ny-skin.ny-workbench .gf-state-text {
		color: #9a7d5d;
	}
</style>
