<template>
	<page-shell>
		<view class="page gf-page ny-chat" :class="{ 'ny-skin': nySkin }" :style="capsuleSafeStyle">
			<watermark-overlay />
			<!-- 聊天头 -->
			<view class="chat-head">
				<view class="gf-back" @click="goBack">‹</view>
				<view class="ch-avatar">
					<image v-if="avatar" class="ch-avatar-img" :src="avatarUrl(avatar)" mode="aspectFill"></image>
					<text v-else class="ch-avatar-txt">{{ avatarText }}</text>
				</view>
				<view class="ch-mid">
					<view class="ch-name-row">
						<text class="ch-name">{{ displayName }}</text>
						<text v-if="claimIsPublic" class="ch-claim-tag gray">未认领</text>
						<text v-else-if="claimIsOwner" class="ch-claim-tag green">我服务中</text>
						<text v-else class="ch-claim-tag blue">{{ claimOwnerName }} 服务中</text>
						<text v-if="!autoReply" class="ch-off-tag">自动回复已关</text>
					</view>
					<text class="ch-id">ID {{ shortId }}</text>
				</view>
				<view class="ch-acts">
					<!-- 客户资料 / 会话操作 两个弹层入口; 备注入口在下方客户状态栏 -->
					<view class="ch-act" @click="openCustomerSheet">资</view>
					<view class="ch-act" @click="openSessionSheet">操作</view>
				</view>
			</view>

			<!-- 元旦限定节日横幅 -->
			<view v-if="nySkin" class="ny-strip compact">
				<text class="ny-strip-ico">🏮</text>
				<text class="ny-strip-text">元旦限定 · 2027 新年快乐</text>
				<text class="ny-strip-ico">🏮</text>
			</view>

			<!-- 客户状态栏：自动回复开关 + 备注 -->
			<view class="cust-bar">
				<view class="cust-bar-item">
					<text class="cust-bar-label">自动</text>
					<switch class="cust-switch" :checked="autoReply" :disabled="autoReplyPending" color="#b23a2e"
						@change="toggleAutoReply" />
				</view>
				<view class="cust-bar-sep"></view>
				<view class="cust-bar-item grow" @click="openRemark">
					<text class="cust-bar-label">用户备注</text>
					<text class="cust-bar-value">{{ remark || '未设置，点击添加' }}</text>
					<text class="cust-bar-go">›</text>
				</view>
			</view>

			<!-- 转接申请提醒：常驻横幅，不弹窗、不挡输入框；60 秒不处理后端默认同意并转接 -->
			<view v-if="incomingTransfer && incomingRemain > 0" class="transfer-banner">
				<text class="tb-ico">🔁</text>
				<view class="tb-main">
					<text class="tb-title">{{ incomingTransfer.to_admin_name || '管理员' }} 申请接手会话</text>
					<text class="tb-sub">{{ incomingTargetName }} · 剩余 {{ incomingRemain }} 秒，超时将自动同意并转接 ·
						不影响继续回复</text>
				</view>
				<view class="tb-acts">
					<text class="tb-btn primary"
						@click="handleTransfer('approve')">{{ transferHandlingId ? '…' : '同意' }}</text>
					<text class="tb-btn" @click="handleTransfer('reject')">拒绝</text>
				</view>
			</view>
			<view v-else-if="myTransferStatusText" class="transfer-banner mine">
				<text class="tb-ico">⏳</text>
				<view class="tb-main"><text class="tb-title">{{ myTransferStatusText }}</text></view>
			</view>

			<!-- 会话切换条 -->
			<scroll-view scroll-x class="session-bar" v-if="sessions.length > 1">
				<view class="sess-chip" :class="{ on: activeKey === ALL_KEY }" @click="switchSession(ALL_KEY)">全部会话
				</view>
				<view v-for="s in sessions" :key="s.session_key" class="sess-chip"
					:class="{ on: activeKey === s.session_key }" @click="switchSession(s.session_key)">
					{{ s.open_kfid_label || s.open_kfid }}
					<text v-if="s.unread > 0" class="sess-unread">{{ s.unread }}</text>
				</view>
			</scroll-view>

			<!-- 会话内搜索 -->
			<view class="msg-search">
				<text class="search-ico">🔍</text>
				<input class="msg-search-input" v-model="contentKeyword" placeholder="搜索本客户消息" placeholder-class="ph"
					:adjust-position="false" />
				<text v-if="contentKeyword" class="search-clear" @click="contentKeyword = ''">✕</text>
			</view>

			<!-- 消息区 -->
			<scroll-view scroll-y class="msg-scroll" :scroll-into-view="scrollAnchor" scroll-with-animation>
			<view class="msg-pad">
				<view v-if="hasMoreMessages" class="load-earlier" @click="loadEarlier">
					<text>{{ loadingEarlier ? '加载中…' : '↑ 加载更早消息' }}</text>
				</view>
				<view v-if="loading && !displayMessages.length" class="gf-state">
						<text class="gf-state-text">加载中…</text>
					</view>
					<view v-else-if="!displayMessages.length" class="gf-state">
						<text class="gf-state-text">{{ contentKeyword ? '未找到匹配消息' : '暂无消息' }}</text>
					</view>

					<view v-for="(m, i) in displayMessages" :key="m.id || m.msgid || i" :id="'msg-' + i" class="msg-row"
						:class="{ right: m.direction == 2, hit: m._isHit, highlight: m._highlight }">
						<!-- 会话分隔条 -->
						<view v-if="m._divider" class="session-divider">{{ m._dividerText }}</view>

						<view class="msg-bubble" :class="{ mine: m.direction == 2 }" @longpress="onMsgLongPress(m)">
							<!-- 引用回复: 只认后端下发的 manual_quote(客服手动点「引用」发出的消息);
							reply_to_id 还被 AI/系统回复借用作轮次关联, 不能拿它判断是不是引用 -->
							<view v-if="m.manual_quote" class="msg-quote" @click.stop="jumpToQuote(m)">
								<text class="msg-quote-who">{{ quoteWhoOf(quotedMessageOf(m)) }}</text>
								<text class="msg-quote-text">{{ quoteSummaryOf(quotedMessageOf(m)) }}</text>
							</view>
							<!-- 文本 -->
							<view v-if="m._isText" class="msg-text" v-html="m._html"></view>
							<!-- 图片 -->
							<view v-else-if="m.msg_type === 'image'" class="msg-media" @click="previewImage(m)">
								<image class="msg-img" :src="mediaSrc(m)" mode="widthFix" />
							</view>
							<!-- 语音：点击播放，三个处理动作（转文字 / 分析意愿 / 生成回答）与后台一致 -->
							<view v-else-if="m.msg_type === 'voice'" class="msg-voice">
								<view class="voice-play" @click="toggleVoice(m)">
									<text
										class="voice-ico">{{ voiceLoadingKey === m._mediaKey ? '…' : (voicePlayingKey === m._mediaKey ? '⏸' : '▶') }}</text>
									<text>{{ voiceLoadingKey === m._mediaKey ? '加载中…' : (voicePlayingKey === m._mediaKey ? '播放中' : '语音 · 点击播放') }}</text>
								</view>
								<text class="voice-asr" @click.stop="analyzeVoiceMsg(m, 'asr')">转文字</text>
								<text class="voice-asr" @click.stop="analyzeVoiceMsg(m, 'intent')">意愿</text>
								<text class="voice-asr" @click.stop="analyzeVoiceMsg(m, 'reply')">回答</text>
							</view>
							<!-- 视频 -->
							<view v-else-if="m.msg_type === 'video'" class="msg-media">
								<view class="video-play" @click="previewVideo(m)">▶ 视频 · 点击播放</view>
								<text class="voice-asr video-ai-btn" :class="{ disabled: msgVideoLoading }"
									@click.stop="openMsgVideoAnalysis(m)">
									{{ msgVideoLoading === m._videoKey ? '分析中…' : 'AI分析' }}
								</text>
							</view>
							<!-- 文件 -->
							<view v-else-if="m.msg_type === 'file'" class="msg-file" @click="openFile(m)">
								<text class="file-ico">📄</text>
								<view><text class="file-name">{{ m._fileName }}</text><text
										class="file-size">{{ m._fileSize }}</text></view>
							</view>
							<!-- 图文链接 -->
							<view v-else-if="m.msg_type === 'link'" class="msg-link" @click="openLink(m)">
								<text class="link-title">{{ m._c.title || '链接' }}</text>
								<text
									class="link-desc">{{ m._c.desc || m._c.description || '' }}</text>
								<text class="link-url">{{ m._c.url || '' }}</text>
							</view>
							<!-- 菜单 -->
							<view v-else-if="m.msg_type === 'msgmenu'" class="msg-menu">
								<text v-if="m._c.head_content"
									class="menu-head">{{ m._c.head_content }}</text>
								<text v-for="(it, ix) in m._c.list || m._c.items || []" :key="ix"
									class="menu-item">{{ it.name || it.content }}</text>
								<text v-if="m._c.tail_content"
									class="menu-tail">{{ m._c.tail_content }}</text>
							</view>
							<!-- 小程序 -->
							<view v-else-if="m.msg_type === 'miniprogram'" class="msg-link" @click="openMini(m)">
								<text class="link-title">[小程序] {{ m._c.title || '' }}</text>
								<text class="link-desc">{{ m._c.appid || '' }}</text>
							</view>
							<!-- 位置 -->
							<view v-else-if="m.msg_type === 'location'" class="msg-link" @click="openLocation(m)">
								<text class="link-title">📍 {{ m._c.name || '位置' }}</text>
								<text class="link-desc">{{ m._c.address || '' }}</text>
							</view>
							<!-- 卡片/富文本 -->
							<view v-else class="msg-text" v-html="m._html"></view>
						</view>

						<view class="msg-foot">
							<text class="msg-meta">{{ m.admin_name || (m.direction == 2 ? '客服' : '访客') }} ·
								{{ m._shortTime }}</text>
							<text v-if="m.recalled" class="msg-recalled">已撤回</text>
							<!-- 消息动作统一入口: 引用 / 标未读 / 撤回 / 注入知识库 / 复制 -->
							<text class="msg-more" @click.stop="onMsgLongPress(m)">···</text>
						</view>
					</view>
				</view>
			</scroll-view>

			<!-- 输入区：keyboardHeight 由 uni.onKeyboardHeightChange 实时下发，动态抬高整个输入栏 -->
			<view class="chat-foot" :style="chatFootStyle">
				<!-- 发件队列 -->
				<view v-if="outbox.length" class="outbox">
					<view v-for="task in outbox" :key="task.id" class="outbox-item">
						<text class="outbox-name">{{ task.name }}</text>
						<text
							class="outbox-state">{{ task.state === 'fail' ? '失败' : task.state === 'ok' ? '已发送' : task.progress + '%' }}</text>
						<text v-if="task.state === 'fail'" class="outbox-retry" @click="retryTask(task)">重试</text>
						<text class="outbox-x" @click="removeTask(task)">✕</text>
					</view>
				</view>
				<!-- 认领状态条：未认领/他人服务中就地提供「一键接手」快捷按钮；我服务中可放回公海 -->
				<view v-if="claimIsPublic" class="claim-bar">
					<text class="claim-tip">会话尚未认领，认领后即可回复客户</text>
					<text class="claim-btn primary" :class="{ disabled: quickClaimDisabled }"
						@click="onQuickClaim">{{ quickClaimLabel }}</text>
				</view>
				<view v-else-if="claimIsOwner" class="claim-bar">
					<text class="claim-tip">当前会话由你服务</text>
					<text class="claim-btn danger" @click="releaseSession">{{ releaseLoading ? '处理中…' : '放回公海' }}</text>
				</view>
				<view v-else class="claim-bar">
					<text class="claim-tip">当前服务人员：{{ claimOwnerName }}，你暂时不能回复；如需接手请点右侧按钮</text>
					<text class="claim-btn primary" :class="{ disabled: quickClaimDisabled }"
						@click="onQuickClaim">{{ quickClaimLabel }}</text>
				</view>

				<!-- 工具栏: 高频常驻, 低频卡片消息收进「更多」 -->
				<view class="tool-row" :class="{ locked: !canSend }">
					<view class="tool-btn" @click="chooseFile">文件</view>
					<view class="tool-btn" @click="openQuickPanel">快捷</view>
					<view class="tool-btn" @click="emojiVisible = !emojiVisible">表情</view>
					<view class="tool-btn" @click="openSendSheet">更多</view>
				</view>
				<!-- 表情面板 -->
				<scroll-view v-if="emojiVisible" scroll-y class="emoji-panel">
					<text v-for="(e, ix) in emojis" :key="ix" class="emoji-item" @click="insertEmoji(e)">{{ e }}</text>
				</scroll-view>
				<!-- 快捷回复面板 -->
				<scroll-view v-if="quickVisible" scroll-y class="quick-panel">
					<view v-if="!quickReplies.length" class="gf-state small"><text class="gf-state-text">加载中…</text>
					</view>
					<view v-for="q in quickReplies" :key="q.id" class="quick-item" @click="sendQuick(q)">
						<text class="quick-title">{{ q.title }}</text>
						<text class="quick-content">{{ q.content || '（仅图片）' }}</text>
						<image v-if="q.image" class="quick-image" :src="q.image" mode="aspectFill" />
					</view>
				</scroll-view>
				<!-- 引用回复条: 长按消息选「引用回复」后出现, 发送成功/取消后清空 -->
				<view v-if="replyingTo" class="replying-bar">
					<text class="replying-tag">引用{{ quoteWhoOf(replyingTo) }}</text>
					<text class="replying-text">{{ quoteSummaryOf(replyingTo) }}</text>
					<text class="replying-cancel" @click="cancelReply">✕</text>
				</view>
				<!-- 输入框：锁定时用同位置视图替换原生 textarea（原生组件层级盖不住覆盖层），就地一键接手 -->
				<view class="input-row">
					<textarea v-if="canSend" class="msg-input" v-model="inputText" confirm-type="send"
						placeholder="输入消息…" placeholder-class="ph" :auto-height="true" :adjust-position="false"
						@confirm="onInputConfirm" />
					<view v-else class="msg-input input-claim-overlay" @click="onQuickClaim">
						<text class="claim-btn primary" :class="{ disabled: quickClaimDisabled }">
							{{ claimIsPublic ? '一键认领会话' : '申请转接接手' }}
						</text>
						<text class="input-claim-hint">
							{{ claimIsPublic ? '认领后即可回复客户' : '向当前服务人员发起接手申请' }}
						</text>
					</view>
					<view class="send-btn" :class="{ disabled: !canSend || sending || !inputText.trim() }"
						@click="sendText">发送</view>
				</view>
			</view>

			<!-- ===== 弹层：订单信息 ===== -->
			<view v-if="orderVisible" class="gf-mask" @click="orderVisible = false">
				<view class="gf-sheet sheet-wide" @click.stop>
					<view class="gf-sheet-hd"><text>客户订单</text><text class="gf-sheet-x"
							@click="orderVisible = false">✕</text></view>
					<scroll-view scroll-y class="gf-sheet-bd">
						<view v-if="orderLoading" class="gf-state"><text class="gf-state-text">加载中…</text></view>
						<view v-else-if="!orderData.items || !orderData.items.length" class="gf-state"><text
								class="gf-state-text">暂无订单</text></view>
						<view v-else v-for="o in orderData.items" :key="o.id" class="order-item">
							<view class="order-line"><text class="order-no">{{ o.order_id }}</text><text class="gf-tag"
									:class="orderStatusClass(o.status)">{{ o.status_desc || o.status }}</text></view>
							<text class="order-product">{{ o.product_info }}</text>
							<text class="order-meta">¥{{ money(o.amount) }} · {{ o.pay_time || '未支付' }}</text>
						</view>
					</scroll-view>
				</view>
			</view>

			<!-- ===== 弹层：客户画像 ===== -->
			<view v-if="profileVisible" class="gf-mask" @click="profileVisible = false">
				<view class="gf-sheet sheet-wide" @click.stop>
					<view class="gf-sheet-hd"><text>客户分析</text><text class="gf-sheet-x"
							@click="profileVisible = false">✕</text></view>
					<scroll-view scroll-y class="gf-sheet-bd">
						<view v-if="profileLoading" class="gf-state"><text class="gf-state-text">扣子正在分析…（10-30秒）</text>
						</view>
						<template v-else>
							<view v-if="!profile.has_analysis" class="gf-state">
								<text class="gf-state-text">尚未生成画像</text>
								<view class="gf-btn gf-btn-primary analyze-btn" @click="triggerAnalyze">AI 分析</view>
							</view>
							<view v-else>
								<view v-for="row in analysisRows" :key="row.label" class="profile-row">
									<text class="profile-label">{{ row.label }}</text>
									<text class="profile-value">{{ row.value }}</text>
								</view>
								<view class="gf-btn-ghost analyze-btn" @click="triggerAnalyze">重新分析</view>
							</view>
						</template>
					</scroll-view>
				</view>
			</view>

			<!-- ===== 弹层：转人工 ===== -->
			<view v-if="takeoverVisible" class="gf-mask" @click="takeoverVisible = false">
				<view class="gf-sheet" @click.stop>
					<view class="gf-sheet-hd"><text>接入转人工</text><text class="gf-sheet-x"
							@click="takeoverVisible = false">✕</text></view>
					<scroll-view scroll-y class="gf-sheet-bd">
						<view v-if="!servicers.length" class="gf-state"><text class="gf-state-text">暂无可接待人员</text>
						</view>
						<view v-for="s in servicers" :key="s.userid" class="servicer-item"
							:class="{ on: selectedServicer === s.userid }" @click="selectedServicer = s.userid">
							<text class="servicer-name">{{ s.name }}</text>
							<text class="gf-tag"
								:class="s.status == 1 ? 'gf-tag-gold' : 'gf-tag-gray'">{{ s.status == 1 ? '正常' : '停用' }}</text>
						</view>
					</scroll-view>
					<view class="gf-sheet-ft">
						<view class="gf-btn gf-btn-ghost" @click="takeoverVisible = false">取消</view>
						<view class="gf-btn gf-btn-primary" @click="confirmTakeover">确认接入</view>
					</view>
				</view>
			</view>

			<!-- ===== 弹层：语音处理（转文字 / 分析意愿 / 生成回答 共用） ===== -->
			<view v-if="voiceVisible" class="gf-mask" @click="voiceVisible = false">
				<view class="gf-sheet sheet-wide" @click.stop>
					<view class="gf-sheet-hd"><text>{{ voiceModeTitle }}</text><text class="gf-sheet-x"
							@click="voiceVisible = false">✕</text></view>
					<scroll-view scroll-y class="gf-sheet-bd">
						<view class="voice-tags">
							<text class="gf-tag gf-tag-gold">{{ voiceModeLabel }}</text>
							<text v-if="voiceResult.source" class="gf-tag gf-tag-gray">{{ voiceSourceLabel }}</text>
						</view>
						<view v-if="voiceMediaUrl" class="voice-media-path" @click="copyText(voiceMediaUrl)">
							音频地址：{{ voiceMediaUrl }}（点击复制）
						</view>
						<view v-if="voiceResult.note" class="gf-notice">
							<text class="gf-notice-main">{{ voiceResult.note }}</text>
						</view>
						<view v-if="voiceLoading" class="gf-state">
							<text
								class="gf-state-text">{{ voiceMode === 'reply' ? '正在生成回答…（最长约 60 秒）' : '处理中…（最长约 60 秒）' }}</text>
						</view>
						<template v-else>
							<view v-if="voiceError" class="gf-state"><text class="gf-state-text">{{ voiceError }}</text>
							</view>
							<template v-else>
								<view v-if="voiceResult.text" class="voice-block">
									<text class="voice-block-title">识别到的文字</text>
									<text class="voice-result">{{ voiceResult.text }}</text>
								</view>
								<view v-if="voiceMode !== 'asr' && voiceResult.result" class="voice-block">
									<text class="voice-block-title">{{ voiceModeResultTitle }}</text>
									<text class="voice-result primary">{{ voiceResult.result }}</text>
								</view>
								<view v-if="!voiceResult.result && !voiceResult.text" class="gf-state">
									<text class="gf-state-text">{{ voiceModeEmptyText }}</text>
								</view>
							</template>
						</template>
					</scroll-view>
					<view class="gf-sheet-ft voice-ft">
						<view class="gf-btn gf-btn-ghost voice-btn"
							@click="copyText(voiceResult.result || voiceResult.text)">复制结果</view>
						<view v-if="voiceMode === 'reply'" class="gf-btn gf-btn-ghost voice-btn"
							@click="fillVoiceReply">填入输入框</view>
						<view v-if="voiceMode === 'reply'" class="gf-btn gf-btn-primary voice-btn"
							@click="sendVoiceReply">发给访客</view>
						<view class="gf-btn gf-btn-ghost voice-btn" @click="rehandleVoice">重新处理</view>
					</view>
				</view>
			</view>

			<!-- ===== 弹层：视频播放 ===== -->
			<view v-if="videoVisible" class="video-mask" @click="closeVideo">
				<view class="video-box" @click.stop>
					<video v-if="videoSrc" class="video-player" :src="videoSrc" :autoplay="true" :controls="true"
						:show-fullscreen-btn="true" object-fit="contain"></video>
					<view v-else class="video-tip"><text>{{ videoLoading ? '视频加载中…' : '视频加载失败' }}</text></view>
				</view>
				<view class="video-close" @click.stop="closeVideo">✕</view>
			</view>

			<!-- ===== 弹层：发送链接/菜单/小程序/位置（通用表单） ===== -->
			<view v-if="sendModal" class="gf-mask" @click="sendModal = ''">
				<view class="gf-sheet sheet-wide" @click.stop>
					<view class="gf-sheet-hd"><text>{{ sendModalTitle }}</text><text class="gf-sheet-x"
							@click="sendModal = ''">✕</text></view>
					<scroll-view scroll-y class="gf-sheet-bd">
						<template v-if="sendModal === 'link'">
							<view class="gf-field"><text class="gf-label">标题</text><input class="gf-input"
									v-model="linkForm.title" placeholder="链接标题" /></view>
							<view class="gf-field"><text class="gf-label">描述</text><input class="gf-input"
									v-model="linkForm.desc" placeholder="描述（可选）" /></view>
							<view class="gf-field"><text class="gf-label">链接地址</text><input class="gf-input"
									v-model="linkForm.url" placeholder="https://" /></view>
						</template>
						<template v-else-if="sendModal === 'menu'">
							<view class="gf-field"><text class="gf-label">开头语</text><input class="gf-input"
									v-model="menuForm.head_content" placeholder="可选" /></view>
							<view v-for="(it, ix) in menuForm.items" :key="ix" class="gf-field menu-edit">
								<input class="gf-input" v-model="it.content" :placeholder="'菜单项 ' + (ix + 1)" />
								<text class="menu-del" @click="removeMenuItem(ix)">✕</text>
							</view>
							<view class="gf-btn-ghost add-menu" @click="addMenuItem">+ 添加菜单项</view>
							<view class="gf-field"><text class="gf-label">结尾语</text><input class="gf-input"
									v-model="menuForm.tail_content" placeholder="可选" /></view>
						</template>
						<template v-else-if="sendModal === 'miniprogram'">
							<view class="gf-field"><text class="gf-label">appid</text><input class="gf-input"
									v-model="miniForm.appid" placeholder="小程序 appid" /></view>
							<view class="gf-field"><text class="gf-label">标题</text><input class="gf-input"
									v-model="miniForm.title" placeholder="可选" /></view>
							<view class="gf-field"><text class="gf-label">页面路径</text><input class="gf-input"
									v-model="miniForm.pagepath" placeholder="pages/index/index" /></view>
							<view class="gf-field"><text class="gf-label">封面图</text>
								<view class="gf-btn-ghost" @click="chooseMiniThumb">
									{{ miniForm.thumbPath ? '已选择封面' : '选择封面图' }}</view>
							</view>
						</template>
						<template v-else-if="sendModal === 'location'">
							<view class="gf-field"><text class="gf-label">名称</text><input class="gf-input"
									v-model="locationForm.name" placeholder="位置名称" /></view>
							<view class="gf-field"><text class="gf-label">地址</text><input class="gf-input"
									v-model="locationForm.address" placeholder="详细地址" /></view>
							<view class="gf-field"><text class="gf-label">纬度</text><input class="gf-input"
									v-model="locationForm.latitude" placeholder="latitude" /></view>
							<view class="gf-field"><text class="gf-label">经度</text><input class="gf-input"
									v-model="locationForm.longitude" placeholder="longitude" /></view>
						</template>
					</scroll-view>
					<view class="gf-sheet-ft">
						<view class="gf-btn gf-btn-ghost" @click="sendModal = ''">取消</view>
						<view class="gf-btn gf-btn-primary" @click="confirmSend">发送</view>
					</view>
				</view>
			</view>

			<!-- 消息长按菜单 -->
			<!-- 客户资料弹层: 订单 / 客户分析 / 外部视频, 角标保留在菜单项上 -->
			<view v-if="customerSheetVisible" class="kf-sheet-mask" @click="customerSheetVisible = false">
				<view class="kf-sheet-menu" @click.stop>
					<view class="kf-sheet-hd">客户资料</view>
					<view class="kf-sheet-item" @click="onCustomerAction('order')">
						<text class="kf-sheet-ico">单</text><text class="kf-sheet-t">订单信息</text>
						<text v-if="orderCount" class="kf-sheet-badge">{{ orderCount }}</text>
						<text class="kf-sheet-go">›</text>
					</view>
					<view class="kf-sheet-item" @click="onCustomerAction('profile')">
						<text class="kf-sheet-ico gold">析</text><text class="kf-sheet-t">客户分析</text>
						<text v-if="profile && profile.has_analysis" class="kf-sheet-dot">● 已分析</text>
						<text class="kf-sheet-go">›</text>
					</view>
					<view class="kf-sheet-item" @click="onCustomerAction('video')">
						<text class="kf-sheet-ico ink">片</text><text class="kf-sheet-t">外部视频</text>
						<text v-if="extVideos.length" class="kf-sheet-badge">{{ extVideos.length }}</text>
						<text class="kf-sheet-go">›</text>
					</view>
					<!-- 是否付费：与后台客服工作台同一套 grant/revoke 接口；付费即全通，不做接口授权留档 -->
					<view class="kf-sheet-item" @click.stop>
						<text class="kf-sheet-ico gold">￥</text><text class="kf-sheet-t">是否付费</text>
						<switch class="kf-sheet-switch" :checked="isPaid" :disabled="paidPending" color="#b23a2e"
							@change="togglePaid" />
					</view>
				</view>
			</view>

			<!-- 会话操作弹层: 认领 / 放回公海 / 申请转接 / 拉取 / 转人工 / 刷新 -->
			<view v-if="sessionSheetVisible" class="kf-sheet-mask" @click="sessionSheetVisible = false">
				<view class="kf-sheet-menu" @click.stop>
					<view class="kf-sheet-hd">会话操作</view>
					<view v-if="claimIsPublic" class="kf-sheet-item" :class="{ disabled: claimLoading }"
						@click="onSessionAction('claim')">
						<text class="kf-sheet-ico red">认</text><text
							class="kf-sheet-t">{{ claimLoading ? '认领中…' : '认领会话' }}</text>
						<text class="kf-sheet-go">›</text>
					</view>
					<view v-else-if="claimIsOwner" class="kf-sheet-item" :class="{ disabled: releaseLoading }"
						@click="onSessionAction('release')">
						<text class="kf-sheet-ico ink">放</text><text
							class="kf-sheet-t">{{ releaseLoading ? '处理中…' : '放回公海' }}</text>
						<text class="kf-sheet-go">›</text>
					</view>
					<view v-else class="kf-sheet-item" :class="{ disabled: transferApplying }"
						@click="onSessionAction('transfer')">
						<text class="kf-sheet-ico red">转</text><text
							class="kf-sheet-t">{{ transferApplying ? '申请中…' : '申请转接' }}</text>
						<text class="kf-sheet-go">›</text>
					</view>
					<view class="kf-sheet-item" :class="{ disabled: manualSyncing }" @click="onSessionAction('sync')">
						<text class="kf-sheet-ico gold">同</text><text
							class="kf-sheet-t">{{ manualSyncing ? '拉取中…' : '手动拉取消息' }}</text>
						<text class="kf-sheet-go">›</text>
					</view>
					<view class="kf-sheet-item" :class="{ disabled: !sendTargetKfid }"
						@click="onSessionAction('takeover')">
						<text class="kf-sheet-ico ink">接</text><text class="kf-sheet-t">接入（转人工）</text>
						<text class="kf-sheet-go">›</text>
					</view>
					<view class="kf-sheet-item" @click="onSessionAction('refresh')">
						<text class="kf-sheet-ico">刷</text><text class="kf-sheet-t">刷新当前会话</text>
						<text class="kf-sheet-go">›</text>
					</view>
				</view>
			</view>

			<!-- 发送更多弹层: 低频卡片消息 -->
			<view v-if="sendSheetVisible" class="kf-sheet-mask" @click="sendSheetVisible = false">
				<view class="kf-sheet-menu" @click.stop>
					<view class="kf-sheet-hd">发送更多</view>
					<view class="kf-sheet-item" :class="{ disabled: !sendTargetKfid }" @click="onSendAction('link')">
						<text class="kf-sheet-ico">链</text><text class="kf-sheet-t">图文链接卡片</text><text
							class="kf-sheet-go">›</text>
					</view>
					<view class="kf-sheet-item" :class="{ disabled: !sendTargetKfid }" @click="onSendAction('menu')">
						<text class="kf-sheet-ico gold">单</text><text class="kf-sheet-t">菜单消息</text><text
							class="kf-sheet-go">›</text>
					</view>
					<view class="kf-sheet-item" :class="{ disabled: !sendTargetKfid }"
						@click="onSendAction('miniprogram')">
						<text class="kf-sheet-ico ink">小</text><text class="kf-sheet-t">小程序卡片</text><text
							class="kf-sheet-go">›</text>
					</view>
					<view class="kf-sheet-item" :class="{ disabled: !sendTargetKfid }"
						@click="onSendAction('location')">
						<text class="kf-sheet-ico red">位</text><text class="kf-sheet-t">地理位置卡片</text><text
							class="kf-sheet-go">›</text>
					</view>
				</view>
			</view>

			<view v-if="msgMenuVisible" class="ctx-mask" @click="msgMenuVisible = false">
				<view class="ctx-menu" @click.stop>
					<view v-if="msgMenuCanQuote" class="ctx-item" @click="quoteMsg">引用回复</view>
					<view v-if="msgMenuCanRecall" class="ctx-item" @click="recallMsg">撤回</view>
					<view v-if="msgMenuCanKb" class="ctx-item" @click="injectKb">注入知识库</view>
					<view v-if="msgMenuCanUnread" class="ctx-item" @click="markUnread(msgMenuMsg)">标未读</view>
					<view class="ctx-item" @click="copyText(msgMenuText)">复制文本</view>
				</view>
			</view>

			<!-- 用户备注弹窗 -->
			<view v-if="remarkVisible" class="gf-mask" @click="remarkVisible = false">
				<view class="gf-sheet" @click.stop>
					<view class="gf-sheet-hd"><text>用户备注</text><text class="gf-sheet-x"
							@click="remarkVisible = false">✕</text></view>
					<view class="gf-sheet-bd">
						<text class="remark-tip">备注会优先显示在会话列表与聊天头部；留空保存可清除备注。</text>
						<textarea class="gf-textarea" v-model="remarkText" placeholder="例如：已付款待发货 / 老客户优先处理"
							placeholder-class="ph" maxlength="512" />
					</view>
					<view class="gf-sheet-ft">
						<view class="gf-btn gf-btn-ghost" @click="remarkVisible = false">取消</view>
						<view class="gf-btn gf-btn-main" :class="{ disabled: remarkSaving }" @click="saveRemark">
							{{ remarkSaving ? '保存中…' : '保存' }}</view>
					</view>
				</view>
			</view>

			<!-- ===== 弹层：外部视频（学员小程序上传，按 union_id 关联） ===== -->
			<view v-if="extVideosVisible" class="gf-mask" @click="extVideosVisible = false">
				<view class="gf-sheet sheet-wide" @click.stop>
					<view class="gf-sheet-hd"><text>外部视频</text><text class="gf-sheet-x"
							@click="extVideosVisible = false">✕</text></view>
					<scroll-view scroll-y class="gf-sheet-bd">
						<view v-if="extVideosLoading" class="gf-state"><text class="gf-state-text">加载中…</text></view>
						<view v-else-if="!extVideos.length" class="gf-state"><text
								class="gf-state-text">该客户还没有上传视频</text></view>
						<view v-else v-for="v in extVideos" :key="v.id" class="extv-item">
							<view class="extv-main" @click="playExtVideo(v)">
								<image v-if="v.cover_url" class="extv-cover" :src="v.cover_url" mode="aspectFill">
								</image>
								<view v-else class="extv-cover extv-cover-ph"><text class="extv-cover-ico">▶</text>
								</view>
								<view class="extv-meta">
									<text class="extv-title">{{ v.title || v.name || ('视频 ' + v.id) }}</text>
									<text class="extv-sub">{{ fmtBytes(v.filesize) }} ·
										{{ (v.createtime || '').slice(0, 16) }}</text>
								</view>
								<text class="extv-play">播放</text>
							</view>
							<view class="extv-acts">
								<view class="extv-btn" :class="{ doing: analyzingId === v.id }"
									@click.stop="analyzeExtVideo(v)">
									{{ analyzingId === v.id ? '分析中…' : 'AI分析' }}
								</view>
							</view>
						</view>
					</scroll-view>
				</view>
			</view>

			<!-- ===== 弹层：普通视频消息 / 外部作业视频 AI 分析结果（共用） ===== -->
			<view v-if="extAnalysisVisible" class="gf-mask" @click="extAnalysisVisible = false">
				<view class="gf-sheet sheet-wide" @click.stop>
					<view class="gf-sheet-hd"><text>视频 AI 分析</text><text class="gf-sheet-x"
							@click="extAnalysisVisible = false">✕</text></view>
					<scroll-view scroll-y class="gf-sheet-bd">
						<view v-if="extAnalysisLoading" class="gf-state">
							<text class="gf-state-text">抽帧 + 视觉分析中…（约 20-60 秒，请勿关闭）</text>
						</view>
						<template v-else>
							<view v-if="extAnalysisError" class="gf-state"><text
									class="gf-state-text">{{ extAnalysisError }}</text></view>
							<view v-if="extAnalysis.answer" class="extv-answer">{{ extAnalysis.answer }}</view>
							<view v-if="extAnalysis.has_analysis && extAnalysis.answer" class="gf-notice">
								<text
									class="gf-notice-main">{{ extAnalysis.cached ? '已读取历史分析结果' : '分析完成' }}{{ extAnalysis.frame_count ? ' · 抽帧 ' + extAnalysis.frame_count + ' 张' : '' }}{{ extAnalysis.duration ? ' · 时长 ' + Number(extAnalysis.duration).toFixed(1) + ' 秒' : '' }}</text>
							</view>
							<view v-if="!extAnalysisError && !extAnalysis.answer" class="gf-state"><text
									class="gf-state-text">暂无分析结果</text></view>
						</template>
					</scroll-view>
					<view class="gf-sheet-ft">
						<view class="gf-btn gf-btn-ghost" @click="extAnalysisVisible = false">关闭</view>
						<view v-if="!extAnalysisLoading && !extAnalysisError" class="gf-btn gf-btn-primary"
							@click="rerunCurrentVideoAnalysis">{{ extAnalysis.answer ? '重新分析' : '开始分析' }}</view>
					</view>
				</view>
			</view>
		</view>
	</page-shell>
</template>

<script>
	import {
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
		getServicerList,
		getSessionOrders,
		manualSync,
		getQuickReplyList,
		sendQuickReply,
		getCustomerProfile,
		analyzeCustomerProfile,
		analyzeVoice,
		mediaGetUrl,
		saveKnowledge,
		setAutoReply,
		setCustomerRemark,
		grantPaidStatus,
		revokePaidStatus,
		getCustomerVideos,
		getVideoAnalysis,
		analyzeVideo,
		unreadSession,
		claimKfSession,
		releaseKfSession,
		applyKfTransfer,
		getKfTransferPending,
		handleKfTransfer
	} from '@/api/wxkf'
	import {
		authHeader,
		BASE_URL
	} from '@/utils/request'
	import {
		kfOrderStatusGfClass
	} from '@/utils/wxkf-order'
	import { isNewYearSkinOn } from '@/utils/festival'

	const ALL_KEY = '__all__'
	const SEARCH_CONTEXT = 2
	const EMOJIS = ['😀', '😂', '🥰', '😍', '😎', '🤔', '😭', '😡', '👍', '👏', '🙏', '💪', '❤️', '🎉', '🔥', '✨', '🌸',
		'🍀', '☀️', '🌙', '⭐', '💯', '✅', '❌', '📌', '📎', '📞', '💬', '🛒', '💰'
	]

	export default {
		data() {
			return {
				// 元旦限定皮肤开关（取消方式见 utils/festival.js）
				nySkin: isNewYearSkinOn(),
				ALL_KEY,
				externalUserId: '',
				nickname: '访客',
				// 全局搜索跳转：定位并高亮的目标消息 id（4 秒后自动取消）
				highlightMsgId: 0,
				manualSyncing: false,
				avatar: '',
				remark: '',
				autoReply: true,
				autoReplyPending: false,
				// 客户「是否付费」：真源 gf_wxchannel_kf_user_map.is_paid，由 session/list 注入
				isPaid: false,
				paidPending: false,
				remarkVisible: false,
				remarkText: '',
				remarkSaving: false,
				customers: [],
				activeKey: ALL_KEY,
				// 认领/公海/转接：以 session/list 下发的 claim_* 为准，前端只做禁用与引导
				currentClaim: null,
				myAdminId: 0,
				myAdminName: '',
				claimLoading: false,
				releaseLoading: false,
				transferApplying: false,
				transferHandlingId: 0,
				incomingTransfer: null,
				myTransfer: null,
				nowTick: Date.now(),
				transferTimer: null,
				loading: false,
				messages: [],
				// 消息分页：首屏只取最新 N 条，「加载更早」按 before_id 向前追加
				hasMoreMessages: false, allHistoryLoaded: false, loadingEarlier: false,
				recallEnabled: false,
				inputText: '',
				sending: false,
				// 键盘高度(px)：由 uni.onKeyboardHeightChange 实时下发，用于把输入栏顶到键盘之上
				keyboardHeight: 0,
				contentKeyword: '',
				scrollAnchor: '',
				timer: null,
				// 弹层
				customerSheetVisible: false,
				sessionSheetVisible: false,
				sendSheetVisible: false,
				orderVisible: false,
				orderLoading: false,
				orderData: {},
				profileVisible: false,
				profileLoading: false,
				profile: {},
				takeoverVisible: false,
				servicers: [],
				selectedServicer: '',
				voiceVisible: false,
				voiceLoading: false,
				voiceResult: {},
				voiceMsg: null,
				voiceMode: 'asr',
				voiceError: '',
				// 语音播放 / 视频播放
				voicePlayingKey: '',
				voiceLoadingKey: '',
				videoVisible: false,
				videoLoading: false,
				videoSrc: '',
				sendModal: '',
				linkForm: {
					title: '',
					desc: '',
					url: ''
				},
				menuForm: {
					head_content: '',
					items: [{
						type: 'click',
						content: ''
					}],
					tail_content: ''
				},
				miniForm: {
					appid: '',
					title: '',
					pagepath: '',
					thumbPath: ''
				},
				locationForm: {
					name: '',
					address: '',
					latitude: '',
					longitude: ''
				},
				// 表情/快捷
				emojiVisible: false,
				quickVisible: false,
				quickReplies: [],
				emojis: EMOJIS,
				// 发件队列
				outbox: [],
				sendChainRunning: false,
				// 消息长按
				msgMenuVisible: false,
				msgMenuMsg: null,
				// 引用回复(临时状态, 不落库)
				replyingTo: null,
				// 媒体本地缓存 media_id -> 本地临时路径
				mediaCache: {},
				// 外部视频（学员小程序上传）+ AI 分析
				extVideosVisible: false,
				extVideosLoading: false,
				extVideos: [],
				analyzingId: 0,
				extAnalysisVisible: false,
				extAnalysisLoading: false,
				extAnalysisError: '',
				extAnalysis: {},
				// 普通视频消息与外部作业视频共用分析弹层；按 msgid > media_id > URL hash 隔离结果。
				videoAnalysisSource: {},
				msgVideoLoading: '',
				videoAnalysisRequestSeq: 0
			}
		},
		onLoad(options) {
			this.externalUserId = decodeURIComponent(options.external_userid || '')
			this.nickname = decodeURIComponent(options.nickname || '访客')
			// 全局搜索跳转：固定用「全部会话」视图，避免目标消息被某个账号的会话过滤掉
			this.highlightMsgId = Number(decodeURIComponent(options.highlight_id || 0)) || 0
			if (this.highlightMsgId) {
				this.activeKey = ALL_KEY
				this.contentKeyword = ''
			}
			// 键盘高度监听：拉起/收起时动态抬高/复原输入栏。
			// textarea 与搜索 input 均已设 adjust-position=false，避免微信自带推页与本机制叠加造成跳动。
			this._kbOpen = false
			this._onKeyboardHeightChange = (res) => {
				const h = Number((res && res.height) || 0)
				this.keyboardHeight = h > 0 ? h : 0
				const open = h > 0
				if (open && !this._kbOpen) {
					// 键盘弹起后消息区收缩，滚到底部保持最新消息可见
					this.$nextTick(() => this.scrollToBottom())
				}
				this._kbOpen = open
			}
			uni.onKeyboardHeightChange(this._onKeyboardHeightChange)
			this.loadMessages()
			this.loadCustomer()
			this.timer = setInterval(() => {
				this.loadMessages(true)
				this.loadCustomer(true)
			}, 10000)
			// 转接申请 60 秒窗口，5 秒轮询一次；只拉申请状态，不拉消息，不打断对话
			this.loadClaimTransfer()
			this.transferTimer = setInterval(() => {
				// 没有转接申请时不更新 nowTick：Vue 2 的 data 变化会重跑整个 render，
				// 无谓地让整条消息列表跟着重新 diff。
				if (this.incomingTransfer || this.myTransfer) this.nowTick = Date.now()
				this.loadClaimTransfer()
			}, 5000)
		},
		onUnload() {
			if (this.timer) clearInterval(this.timer)
			if (this.transferTimer) clearInterval(this.transferTimer)
			this.timer = null
			this.transferTimer = null
			if (this._onKeyboardHeightChange) {
				uni.offKeyboardHeightChange(this._onKeyboardHeightChange)
				this._onKeyboardHeightChange = null
			}
			this.stopVoice()
		},
		computed: {
			/**
			 * 输入区底部内边距：把键盘高度叠加到原有 safe-area 之上。
			 * 页面根节点是 height:100vh + overflow:hidden 的 flex 列布局，iOS 微信拉起键盘时
			 * 100vh 不会收缩，靠 textarea 自带 adjust-position 推页在此布局下失效；
			 * 这里用键盘高度主动抬高 .chat-foot，保证输入框/发送按钮始终在键盘之上。
			 */
			chatFootStyle() {
				return 'padding-bottom: calc(12rpx + env(safe-area-inset-bottom) + ' + this.keyboardHeight + 'px)'
			},
			shortId() {
				const id = this.externalUserId || ''
				return id.length > 8 ? id.slice(0, 4) + '…' + id.slice(-4) : id
			},
			/** 头部名字：备注在前，微信昵称跟后；两者一致或缺失时取其一 */
			displayName() {
				const r = (this.remark || '').trim()
				const n = (this.nickname || '').trim()
				if (r && n && r !== n) return r + '（' + n + '）'
				return r || n || '访客'
			},
			avatarText() {
				const n = this.remark || this.nickname || this.externalUserId || '客'
				return String(n).slice(-2)
			},
			sessions() {
				const set = {}
				this.messages.forEach((m) => {
					if (m.open_kfid) {
						if (!set[m.open_kfid]) set[m.open_kfid] = {
							session_key: m.open_kfid,
							open_kfid: m.open_kfid,
							open_kfid_label: m.open_kfid_label || m.open_kfid,
							msg_count: 0,
							unread: 0
						}
						set[m.open_kfid].msg_count++
					}
				})
				return Object.values(set)
			},
			sendTargetKfid() {
				if (this.activeKey !== ALL_KEY) return this.activeKey
				for (let i = this.messages.length - 1; i >= 0; i--) {
					if (this.messages[i].open_kfid) return this.messages[i].open_kfid
				}
				return ''
			},
			// ---- 认领状态：服务端字段是权威，这里只负责界面表达 ----
			claimIsPublic() {
				const c = this.currentClaim
				return !c || c.claim_status == 0 || !!c.claim_is_public
			},
			claimIsOwner() {
				const c = this.currentClaim
				return !!(c && c.claim_is_owner)
			},
			claimOwnerName() {
				const c = this.currentClaim
				return String((c && c.claim_owner_admin_name) || '')
			},
			orderCount() {
				const items = (this.orderData && this.orderData.items) || []
				return items.length
			},
			canSend() {
				return this.claimIsOwner
			},
			// 服务权锁下「一键接手」快捷入口: 公海=认领会话, 他人服务中=申请转接
			// (后端权限模型不允许他人服务中直接认领, 故用转接申请接手)。状态条与禁用输入框两处共用。
			quickClaimLabel() {
				if (this.claimIsPublic) return this.claimLoading ? '认领中…' : '一键认领'
				if (this.transferApplying) return '申请中…'
				return this.myTransfer && this.myTransfer.status === 0 ? '已申请，等待响应' : '申请转接'
			},
			quickClaimDisabled() {
				if (this.claimIsPublic) return this.claimLoading
				return this.transferApplying || !!(this.myTransfer && this.myTransfer.status === 0)
			},
			incomingRemain() {
				return this.transferRemainOf(this.incomingTransfer)
			},
			myTransferRemain() {
				return this.transferRemainOf(this.myTransfer)
			},
			incomingTargetName() {
				const t = this.incomingTransfer
				if (!t) return ''
				const c = this.customers.find((x) => x.external_userid === t.external_userid)
				return (c && (c.remark || c.nickname)) || t.external_userid || ''
			},
			myTransferStatusText() {
				const t = this.myTransfer
				if (!t) return ''
				if (t.status === 0) return '已向 ' + (t.from_admin_name || '服务管理员') + ' 申请转接，等待处理（剩余 ' + this
					.myTransferRemain + ' 秒，超时将自动同意并转接）'
				if (t.status === 1) return '转接已同意，你现在是该会话的服务管理员'
				return '转接申请已拒绝或超时，可重新申请'
			},
			msgMenuCanUnread() {
				const m = this.msgMenuMsg
				return !!(m && m.direction == 1 && !m.recalled && m.id)
			},
			filteredRaw() {
				if (this.activeKey === ALL_KEY) return this.messages
				return this.messages.filter((m) => m.open_kfid === this.activeKey || (!m.open_kfid && m.direction == 1))
			},
			/**
			 * 渲染用消息：在这里一次性预计算气泡模板要用的派生字段。
			 * Vue 2 中任何 data 变化都会重跑 render；若把 contentObj/renderText 等
			 * 留在 v-for 模板里，每条消息每次重渲染都会重复解析 JSON 和拼 HTML。
			 */
			displayMessages() {
				const kw = (this.contentKeyword || '').trim().toLowerCase()
				const raw = this.filteredRaw
				const hitIdx = {}
				if (kw) {
					raw.forEach((m, i) => {
						if (this.messageSearchText(m).toLowerCase().indexOf(kw) !== -1) hitIdx[i] = true
					})
				}
				const keep = {}
				if (kw) {
					Object.keys(hitIdx).forEach((k) => {
						const i = Number(k)
						for (let j = Math.max(0, i - SEARCH_CONTEXT); j <= Math.min(raw.length - 1, i +
							SEARCH_CONTEXT); j++) keep[j] = true
					})
				}
				const list = []
				for (let i = 0; i < raw.length; i++) {
					if (kw && !keep[i]) continue
					const m = raw[i]
					const obj = this.contentObj(m)
					const hit = !!hitIdx[i]
					list.push(Object.assign({}, m, {
						_isHit: hit,
						_c: obj,
						_isText: this.isText(m),
						_html: this.renderText(m, obj, hit),
						_mediaKey: this.mediaKeyOf(m),
						_videoKey: this.videoMsgKeyOf(m),
						_fileName: this.fileNameOf(m),
						_fileSize: this.fileSizeOf(m),
						_shortTime: this.shortTime(m.send_time || m.created_at),
						_highlight: !!this.highlightMsgId && String(m.id) === String(this.highlightMsgId)
					}))
				}
				// 分隔条按渲染后列表判断，与既有 showDivider 行为一致
				for (let i = 0; i < list.length; i++) {
					const prev = list[i - 1]
					const cur = list[i]
					cur._divider = this.activeKey === ALL_KEY && (!prev || prev.open_kfid !== cur.open_kfid)
					cur._dividerText = cur.open_kfid_label || cur.open_kfid || '会话'
				}
				return list
			},
			analysisRows() {
				const p = this.profile
				let obj = p.analysis
				if (typeof obj === 'string') {
					try {
						obj = JSON.parse(obj)
					} catch (e) {
						obj = {}
					}
				}
				obj = obj || {}
				const labels = {
					core_demand: '核心需求',
					kb_collect: '知识库命中',
					risk_tag: '风险标签',
					sentiment: '情感倾向',
					service_suggest: '服务建议',
					user_profile: '用户画像'
				}
				return Object.keys(labels).filter((k) => obj[k] != null).map((k) => ({
					label: labels[k],
					value: typeof obj[k] === 'string' ? obj[k] : JSON.stringify(obj[k])
				}))
			},
			msgMenuCanQuote() {
				const m = this.msgMenuMsg
				return !!(m && !m.recalled)
			},
			msgMenuCanRecall() {
				const m = this.msgMenuMsg
				return !!(m && m.can_recall && this.recallEnabled)
			},
			msgMenuCanKb() {
				const m = this.msgMenuMsg
				return !!(m && m.direction == 1 && (m.msg_type === 'text' || m.msg_type === 'voice'))
			},
			msgMenuText() {
				const m = this.msgMenuMsg
				return m ? this.messageSearchText(m) : ''
			},
			sendModalTitle() {
				return {
					link: '发送图文链接',
					menu: '发送菜单消息',
					miniprogram: '发送小程序',
					location: '发送地理位置'
				} [this.sendModal] || ''
			},
			// ---- 语音处理三种动作（与后台 VOICE_MODE_META 一致） ----
			voiceModeTitle() {
				return {
					asr: '语音转文字',
					intent: '语音意愿分析',
					reply: '生成回答（现有客服应答机制）'
				} [this.voiceMode] || '语音处理'
			},
			voiceModeLabel() {
				return {
					asr: '转文字',
					intent: '分析意愿',
					reply: '生成回答'
				} [this.voiceMode] || '转文字'
			},
			voiceModeResultTitle() {
				return {
					intent: '意愿分析',
					reply: '建议回答'
				} [this.voiceMode] || '转写文字'
			},
			voiceModeEmptyText() {
				return {
					asr: '智能体没有返回文字，请检查工作流里的语音识别节点是否输出了文本',
					intent: '智能体没有返回可读的意愿分析，请检查工作流的输出节点',
					reply: '没有生成可用回答，请检查扣子配置或客户上下文'
				} [this.voiceMode] || '无结果'
			},
			voiceSourceLabel() {
				return {
					kb: '内部知识库命中',
					gate: '订单闸门拦截',
					coze: '扣子答疑',
					fallback: 'AI 答不出(兜底)'
				} [this.voiceResult.source] || this.voiceResult.source || ''
			},
			voiceMediaUrl() {
				return this.voiceResult.media_url || this.voiceResult.media_path || ''
			},
			voiceReplyText() {
				return this.voiceResult.result || this.voiceResult.text || ''
			}
		},
		methods: {
			async loadMessages(silent = false) {
				if (!this.externalUserId) return
				if (!silent) this.loading = true
				try {
					const res = await getSessionMessages({
						external_userid: this.externalUserId,
						scope: 'all',
						limit: 300
					})
					const items = (res && res.items) || []
					// 已追加的更早历史段要保留，只让最新 N 条跟服务端对齐
					const firstId = items.length ? Number(items[0].id || 0) : 0
					const older = firstId ? this.messages.filter((m) => {
						const id = Number(m.id || 0)
						return id > 0 && id < firstId
					}) : []
					const merged = older.concat(items)
					// 轮询结果无变化时不替换数组，避免整条消息列表无意义重渲染
					if (!this.sameMessages(merged, this.messages)) this.messages = merged
					this.hasMoreMessages = !this.allHistoryLoaded && !!(res && res.has_more)
					this.recallEnabled = !!(res && res.recall_enabled)
					if (!silent) {
						// 打开会话只加载消息，不再自动标记已读：未读只由人工客服发送回复时后端清零
						this.$nextTick(() => {
							if (this.highlightMsgId) this.locateHighlighted()
							else this.scrollToBottom()
						})
					}
				} catch (e) {} finally {
					this.loading = false
				}
			},
			// 只比对会改变气泡展示的字段；300 条纯 JS 循环远低于一次全量 DOM patch
			messageSignature(list) {
				let s = ''
				for (let i = 0; i < list.length; i++) {
					const m = list[i]
					const c = typeof m.content === 'string' ? m.content : ''
					s += (m.id || m.msgid || '') + '|' + (m.recalled ? 1 : 0) + '|' +
						(m.can_recall ? 1 : 0) + '|' + (m.admin_name || '') + '|' + c + ';'
				}
				return list.length + ':' + s
			},
			sameMessages(a, b) {
				return this.messageSignature(a) === this.messageSignature(b)
			},
			/** 加载更早消息：按当前最早一条的 id 向前翻页，并保持视口位置 */
			async loadEarlier() {
				if (this.loadingEarlier || !this.hasMoreMessages || !this.messages.length) return
				const first = this.messages[0]
				const beforeId = Number(first.id || 0)
				if (!beforeId) return
				this.loadingEarlier = true
				try {
					const res = await getSessionMessages({
						external_userid: this.externalUserId,
						scope: 'all',
						limit: 300,
						before_id: beforeId
					})
					const older = (res && res.items) || []
					const more = !!(res && res.has_more)
					this.hasMoreMessages = more
					this.allHistoryLoaded = !more
					if (older.length) {
						const seen = {}
						this.messages.forEach((m) => { seen[String(m.id || m.msgid)] = true })
						const add = older.filter((m) => !seen[String(m.id || m.msgid)])
						const anchor = String(first.id || first.msgid)
						this.messages = add.concat(this.messages)
						this.$nextTick(() => {
							const idx = this.displayMessages.findIndex((m) => String(m.id || m.msgid) === anchor)
							if (idx >= 0) this.scrollAnchor = 'msg-' + idx
						})
					}
				} catch (e) {} finally {
					this.loadingEarlier = false
				}
			},
			scrollToBottom() {
				const len = this.displayMessages.length
				if (len > 0) this.scrollAnchor = 'msg-' + (len - 1)
			},
			/** 全局搜索跳转：定位目标消息并高亮 4 秒 */
			locateHighlighted() {
				const idx = this.displayMessages.findIndex((m) => String(m.id) === String(this.highlightMsgId))
				if (idx < 0) return
				// scroll-into-view 设同一个值不会再次滚动，先清空再设
				this.scrollAnchor = ''
				this.$nextTick(() => {
					this.scrollAnchor = 'msg-' + idx
				})
				setTimeout(() => {
					this.highlightMsgId = 0
				}, 4000)
			},
			switchSession(key) {
				this.activeKey = key
				this.contentKeyword = ''
				this.$nextTick(() => this.scrollToBottom())
			},

			// ===== 按钮收纳: 弹层只做分发, 业务逻辑复用原有方法 =====
			openCustomerSheet() {
				this.customerSheetVisible = true
			},
			openSessionSheet() {
				this.sessionSheetVisible = true
			},
			openSendSheet() {
				if (this.ensureCanSend()) this.sendSheetVisible = true
			},
			onCustomerAction(key) {
				this.customerSheetVisible = false
				if (key === 'order') this.openOrders()
				else if (key === 'profile') this.openProfile()
				else if (key === 'video') this.openExtVideos()
			},
			onSessionAction(key) {
				this.sessionSheetVisible = false
				if (key === 'claim') this.claimSession()
				else if (key === 'release') this.releaseSession()
				else if (key === 'transfer') this.applyTransfer()
				else if (key === 'sync') this.handleManualSync()
				else if (key === 'takeover') {
					if (this.sendTargetKfid) this.openTakeover()
				} else if (key === 'refresh') this.loadMessages(true)
			},
			onSendAction(key) {
				this.sendSheetVisible = false
				if (!this.ensureCanSend() || !this.sendTargetKfid) return
				if (key === 'link') this.openLinkModal()
				else if (key === 'menu') this.openMenuModal()
				else if (key === 'miniprogram') this.openMiniModal()
				else if (key === 'location') this.openLocationModal()
			},

			// ===== 认领 / 公海 / 转接申请 =====
			/** 后端 expire_at 是 DATETIME 本地时间，按本地时区解析成剩余秒数 */
			transferRemainOf(t) {
				if (!t || !t.expire_at) return 0
				const ms = new Date(String(t.expire_at).replace(' ', 'T')).getTime()
				return Number.isFinite(ms) ? Math.max(0, Math.ceil((ms - this.nowTick) / 1000)) : 0
			},
			/** 3-5 秒轮询：pending=我待处理的申请；my_request=我在当前会话发起的申请 */
			async loadClaimTransfer() {
				try {
					const d = await getKfTransferPending({
						external_userid: this.externalUserId
					})
					if (!d) return
					this.myAdminId = Number(d.admin_id || 0)
					this.myAdminName = d.admin_name || ''
					this.incomingTransfer = d.pending || null
					this.myTransfer = d.my_request || null
				} catch (e) {
					// 请求层已提示；轮询静默重试，不打扰正在对话的管理员
				}
			},
			/** 所有出站入口统一守卫（后端也有同一套校验，这里只拦住明显无效的操作） */
			ensureCanSend() {
				if (this.claimIsOwner) return true
				uni.showToast({
					title: this.claimIsPublic ?
						'会话未认领，请在「会话操作」里认领' :
						'当前由 ' + (this.claimOwnerName || '其他管理员') + ' 服务，请在「会话操作」里申请转接',
					icon: 'none'
				})
				return false
			},
			claimSession() {
				if (!this.claimIsPublic || this.claimLoading) return
				uni.showModal({
					title: '确认认领会话',
					content: '认领后由你负责回复该客户，其他管理员将不能发送。确定认领吗？',
					confirmText: '确认认领',
					success: async (r) => {
						if (!r.confirm) return
						this.claimLoading = true
						try {
							await claimKfSession({
								external_userid: this.externalUserId
							})
							uni.showToast({
								title: '认领成功，现在可以回复客户',
								icon: 'success'
							})
						} catch (e) {
							// 并发抢输：请求层已提示"会话已由 XX 认领"，立即刷新归属
						} finally {
							await this.loadCustomer(true)
							await this.loadClaimTransfer()
							this.claimLoading = false
						}
					}
				})
			},
			releaseSession() {
				if (!this.claimIsOwner || this.releaseLoading) return
				uni.showModal({
					title: '放回公海',
					content: '放回后你将失去该会话的回复权限，任何管理员都可以重新认领。确定放回吗？',
					confirmText: '确认放回',
					success: async (r) => {
						if (!r.confirm) return
						this.releaseLoading = true
						try {
							await releaseKfSession({
								external_userid: this.externalUserId
							})
							uni.showToast({
								title: '已放回公海',
								icon: 'success'
							})
						} catch (e) {} finally {
							await this.loadCustomer(true)
							await this.loadClaimTransfer()
							this.releaseLoading = false
						}
					}
				})
			},
			async applyTransfer() {
				if (this.claimIsPublic || this.claimIsOwner || this.transferApplying) return
				this.transferApplying = true
				try {
					const d = await applyKfTransfer({
						external_userid: this.externalUserId
					})
					this.myTransfer = (d && d.request) || null
					uni.showToast({
						title: '转接申请已发送，等待处理',
						icon: 'none'
					})
				} catch (e) {} finally {
					this.transferApplying = false
				}
			},
			// 快捷入口统一分发: 公海=认领, 他人服务中=申请转接; 与「会话操作」弹层同一方法
			onQuickClaim() {
				if (this.quickClaimDisabled) return
				if (this.claimIsPublic) this.claimSession()
				else this.applyTransfer()
			},
			async handleTransfer(action) {
				const t = this.incomingTransfer
				if (!t || !t.id || this.transferHandlingId) return
				this.transferHandlingId = t.id
				try {
					await handleKfTransfer({
						id: t.id,
						action
					})
					uni.showToast({
						title: action === 'approve' ? '已同意转接' : '已拒绝转接',
						icon: 'success'
					})
					this.incomingTransfer = null
					await this.loadCustomer(true)
					await this.loadClaimTransfer()
				} catch (e) {} finally {
					this.transferHandlingId = 0
				}
			},
			/** 标未读：回退已读水位线，左侧列表红点同步 +N */
			async markUnread(m) {
				this.msgMenuVisible = false
				if (!m || m.direction != 1 || !m.id) return
				try {
					await unreadSession({
						external_userid: this.externalUserId,
						msg_id: m.id
					})
					uni.showToast({
						title: '已标为未读',
						icon: 'success'
					})
					await this.loadMessages(true)
					await this.loadCustomer(true)
				} catch (e) {}
			},
			shortTime(t) {
				return t ? String(t).slice(5, 16) : ''
			},
			isHighlighted(m) {
				return !!this.highlightMsgId && String(m.id) === String(this.highlightMsgId)
			},
			isText(m) {
				return !m.msg_type || m.msg_type === 'text' || m.msg_type === 'card' || m.msg_type === 'rich'
			},
			escapeHtml(s) {
				return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g,
					'&quot;')
			},
			// c/hit 由 displayMessages 预计算传入，避免 render 阶段每条消息重复解析 JSON
			renderText(m, c, hit) {
				let text = typeof m.content === 'string' ? m.content : (c && c.content) || ''
				text = this.escapeHtml(text).replace(/\n/g, '<br/>')
				const kw = (this.contentKeyword || '').trim()
				if (kw && hit) {
					const re = new RegExp(kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')
					text = text.replace(re, (x) => '<mark>' + x + '</mark>')
				}
				return text
			},
			messageSearchText(m) {
				if (this.isText(m)) return typeof m.content === 'string' ? m.content : (m.content && m.content.content) ||
					''
				const c = this.contentObj(m)
				return [c.title, c.desc, c.description, c.content, c.name, c.address, c.url].filter(Boolean).join(' ')
			},
			contentObj(m) {
				if (m.content && typeof m.content === 'object') return m.content
				if (typeof m.content === 'string') {
					try {
						return JSON.parse(m.content)
					} catch (e) {
						return {}
					}
				}
				return {}
			},
			showDivider(m, i) {
				if (this.activeKey !== ALL_KEY) return false
				const prev = this.displayMessages[i - 1]
				return !prev || prev.open_kfid !== m.open_kfid
			},
			dividerText(m) {
				return m.open_kfid_label || m.open_kfid || '会话'
			},
			mediaSrc(m) {
				const mid = m.media_id || (this.contentObj(m).media_id)
				return (mid && this.mediaCache[mid]) || m.media_url || ''
			},
			mediaKeyOf(m) {
				return m.media_id || this.contentObj(m).media_id || m.msgid || String(m.id || '')
			},
			/**
			 * 取可播放的本地/公网地址：
			 * 1. 已有地址(自己发出的消息 media_url / 已转码 MP3 / 已下载缓存)直接用；
			 * 2. 客户发来的语音/视频只有 media_id，带鉴权头下载到临时文件后再播放。
			 */
			async ensurePlayableSrc(m) {
				const cached = this.mediaSrc(m)
				if (cached) return cached
				const mid = m.media_id || this.contentObj(m).media_id
				if (!mid) return ''
				const tempFilePath = await new Promise((resolve, reject) => {
					uni.downloadFile({
						url: mediaGetUrl({
							media_id: mid,
							msg_type: m.msg_type
						}),
						header: authHeader(),
						success: (res) => {
							if (res.statusCode === 200 && res.tempFilePath) resolve(res
								.tempFilePath)
							else reject(new Error('媒体下载失败 (' + res.statusCode + ')'))
						},
						fail: reject
					})
				})
				this.mediaCache[mid] = tempFilePath
				return tempFilePath
			},
			previewImage(m) {
				const src = this.mediaSrc(m)
				if (src) uni.previewImage({
					urls: [src],
					current: src,
					fail: (err) => {
						uni.showToast({
							title: "" + err.errMsg,
							icon: "none"
						})
					}
				})
			},
			async previewVideo(m) {
				this.videoVisible = true
				this.videoSrc = ''
				this.videoLoading = true
				try {
					const src = await this.ensurePlayableSrc(m)
					if (!src) {
						uni.showToast({
							title: '视频地址不可用',
							icon: 'none'
						});
						this.videoVisible = false;
						return
					}
					this.videoSrc = src
				} catch (e) {
					uni.showToast({
						title: '视频加载失败',
						icon: 'none'
					})
					this.videoVisible = false
				} finally {
					this.videoLoading = false
				}
			},
			closeVideo() {
				this.videoVisible = false;
				this.videoSrc = '';
				this.videoLoading = false
			},
			// ---- 语音播放 ----
			async toggleVoice(m) {
				const key = this.mediaKeyOf(m)
				if (this.voicePlayingKey === key) {
					this.stopVoice();
					return
				}
				if (this.voiceLoadingKey) return
				this.voiceLoadingKey = key
				try {
					const src = await this.ensurePlayableSrc(m)
					if (!src) {
						uni.showToast({
							title: '语音地址不可用',
							icon: 'none'
						});
						return
					}
					this.stopVoice()
					// 音频实例放在非响应式属性上，避免被 Vue 代理后调用原生方法异常
					const ctx = uni.createInnerAudioContext()
					ctx.src = src
					ctx.onEnded(() => {
						this.voicePlayingKey = '';
						this._audioCtx = null
					})
					ctx.onError(() => {
						this.voicePlayingKey = ''
						this._audioCtx = null
						uni.showToast({
							title: '语音播放失败',
							icon: 'none'
						})
					})
					ctx.play()
					this._audioCtx = ctx
					this.voicePlayingKey = key
				} catch (e) {
					uni.showToast({
						title: '语音加载失败',
						icon: 'none'
					})
				} finally {
					this.voiceLoadingKey = ''
				}
			},
			stopVoice() {
				if (this._audioCtx) {
					try {
						this._audioCtx.stop()
					} catch (e) {}
					try {
						this._audioCtx.destroy()
					} catch (e) {}
					this._audioCtx = null
				}
				this.voicePlayingKey = ''
			},
			fileNameOf(m) {
				const c = this.contentObj(m);
				return c.filename || c.file_name || m.media_url?.split('/').pop() || '文件'
			},
			fileSizeOf(m) {
				const s = (this.contentObj(m).filesize || this.contentObj(m).file_size || 0);
				return s ? (s / 1024).toFixed(1) + ' KB' : ''
			},
			openFile(m) {
				const src = this.mediaSrc(m)
				if (!src) return
				uni.setClipboardData({
					data: src,
					success: () => uni.showToast({
						title: '文件地址已复制',
						icon: 'none'
					}),
					fail: (err) => {
						uni.showToast({
							title: "" + err.errMsg,
							icon: "none"
						})
					}
				})
			},
			openLink(m) {
				const u = this.contentObj(m).url;
				if (u) uni.setClipboardData({
					data: u,
					success: () => uni.showToast({
						title: '链接已复制',
						icon: 'none'
					}),
					fail: (err) => {
						uni.showToast({
							title: "" + err.errMsg,
							icon: "none"
						})
					}
				})
			},
			// 小程序卡片：移动端不能直接打开，复制 appid / pagepath 供技术人员排查
			openMini(m) {
				const c = this.contentObj(m)
				const text = [c.appid, c.pagepath].filter(Boolean).join(' / ')
				if (!text) {
					uni.showToast({
						title: '小程序卡片无可用字段',
						icon: 'none'
					});
					return
				}
				this.copyText(text)
			},
			openLocation(m) {
				const c = this.contentObj(m)
				if (c.latitude && c.longitude) uni.openLocation({
					latitude: Number(c.latitude),
					longitude: Number(c.longitude),
					name: c.name,
					address: c.address,
					fail: (err) => {
						uni.showToast({
							title: "" + err.errMsg,
							icon: "none"
						})
					}
				})
			},

			// ---- 发送文本 ----
			// 键盘「发送」按钮触发（confirm-type=send 只改按钮文案，必须绑 @confirm 才会执行发送）
			onInputConfirm(e) {
				// 个别平台 confirm 先于 input/v-model 同步，用事件值兜底，避免把空串当成正文中转
				const value = (e && e.detail && typeof e.detail.value === 'string') ? e.detail.value : this.inputText
				this.inputText = value
				this.sendText()
			},
			sendText() {
				const text = this.inputText.trim()
				if (!text || this.sending) return
				this.doSendText(text)
			},
			async doSendText(content) {
				if (!this.ensureCanSend()) return
				this.sending = true
				const replyToId = (this.replyingTo && this.replyingTo.id) ? Number(this.replyingTo.id) : 0
				try {
					const res = await sendSessionMessage({
						open_kfid: this.sendTargetKfid,
						external_userid: this.externalUserId,
						content,
						reply_to_id: replyToId
					})
					this.inputText = ''
					this.replyingTo = null
					this.showSensitive(res && res.sensitive_alert)
					await this.loadMessages(true)
					this.scrollToBottom()
				} catch (e) {} finally {
					this.sending = false
				}
			},
			showSensitive(alert) {
				if (!alert) return
				uni.showModal({
					title: '敏感词已打码',
					content: `${alert.category || ''}（命中 ${alert.hit_count || 0} 条，${alert.action || ''}）。敏感词已用 * 代替，其余内容照常发送，无需重发。`,
					showCancel: false
				})
			},

			// ---- 表情 ----
			insertEmoji(e) {
				this.inputText += e
			},

			// ---- 快捷回复 ----
			async openQuickPanel() {
				this.quickVisible = !this.quickVisible
				this.emojiVisible = false
				if (this.quickVisible && !this.quickReplies.length) {
					try {
						const r = await getQuickReplyList();
						this.quickReplies = (r && r.list) || []
					} catch (e) {}
				}
			},
			// 快捷回复: 后端按「先文本后图片」发送, 文本可为空只发图片
			async sendQuick(q) {
				if (!q || this.sending) return
				if (!this.ensureCanSend()) return
				if (!this.sendTargetKfid || !this.externalUserId) {
					uni.showToast({
						title: '请先选择会话',
						icon: 'none'
					})
					return
				}
				this.sending = true
				this.quickVisible = false
				try {
					const res = await sendQuickReply({
						id: q.id,
						open_kfid: this.sendTargetKfid,
						external_userid: this.externalUserId,
						reply_to_id: (this.replyingTo && this.replyingTo.id) ? Number(this.replyingTo.id) : 0
					})
					this.replyingTo = null
					this.showSensitive(res && res.sensitive_alert)
				} catch (e) {
					// 文本可能已发出(图片失败), 下面照样刷新, 避免客服重复发送
				} finally {
					await this.loadMessages(true)
					this.scrollToBottom()
					this.sending = false
				}
			},

			// ---- 文件发送（先询问类型，再按类型选择并进入串行队列） ----
			chooseFile() {
				if (!this.ensureCanSend()) return
				uni.showActionSheet({
					itemList: ['图片', '视频', '其他文件'],
					success: (r) => {
						if (r.tapIndex === 0) {
							this.pickKfImage()
						} else if (r.tapIndex === 1) {
							this.pickKfVideo()
						} else if (r.tapIndex === 2) {
							this.pickKfOtherFile()
						}
					},
					fail: (err) => this.onKfPickFail('选择发送类型', err)
				})
			},
			// 1 图片：相册 / 拍照；后端按扩展名判定图片，chooseImage 无文件名时补 .jpg
			pickKfImage() {
				if (typeof uni.chooseImage !== 'function') {
					this.kfPickToast('当前端暂不支持选择图片')
					return
				}
				uni.chooseImage({
					count: 1,
					sourceType: ['album', 'camera'],
					success: (res) => {
						const f = (res.tempFiles || [])[0]
						const path = (f && f.path) || (res.tempFilePaths || [])[0]
						if (!path) {
							this.kfPickToast('未获取到图片')
							return
						}
						const name = (f && f.name && /\.[a-z0-9]+$/i.test(f.name))
							? f.name : ('wxkf_' + Date.now() + '.jpg')
						this.onFilePicked({ path, name, size: f && f.size }, 'image')
					},
					fail: (err) => this.onKfPickFail('选择图片', err)
				})
			},
			// 2 视频：chooseMedia 优先，低版本 / 非小程序回退 chooseVideo
			// 后端仅把 .mp4 识别为视频消息，其余扩展名会退化为普通文件，故统一补 .mp4
			pickKfVideo() {
				const done = (path, size, name) => {
					if (!path) {
						this.kfPickToast('未获取到视频')
						return
					}
					const finalName = (name && /\.mp4$/i.test(name))
						? name : ('wxkf_' + Date.now() + '.mp4')
					this.onFilePicked({ path, name: finalName, size }, 'video')
				}
				if (typeof uni.chooseMedia === 'function') {
					uni.chooseMedia({
						count: 1,
						mediaType: ['video'],
						sourceType: ['album', 'camera'],
						success: (res) => {
							const f = (res.tempFiles || [])[0]
							done((f && f.tempFilePath) || '', f && f.size, f && f.name)
						},
						fail: (err) => this.onKfPickFail('选择视频', err)
					})
				} else if (typeof uni.chooseVideo === 'function') {
					uni.chooseVideo({
						sourceType: ['album', 'camera'],
						success: (res) => done(res.tempFilePath || '', res.size, ''),
						fail: (err) => this.onKfPickFail('选择视频', err)
					})
				} else {
					this.kfPickToast('当前端暂不支持选择视频')
				}
			},
			// 3 其他文件：微信小程序从聊天会话选取（type=file 排除图片/视频），其余端用 chooseFile
			pickKfOtherFile() {
				// #ifdef MP-WEIXIN
				if (typeof uni.chooseMessageFile !== 'function') {
					this.kfPickToast('当前端暂不支持选择文件')
					return
				}
				uni.chooseMessageFile({
					count: 1,
					type: 'file',
					success: (res) => this.onFilePicked((res.tempFiles || [])[0], 'file'),
					fail: (err) => this.onKfPickFail('选择文件', err)
				})
				// #endif
				// #ifndef MP-WEIXIN
				if (typeof uni.chooseFile !== 'function') {
					this.kfPickToast('当前端暂不支持选择文件')
					return
				}
				uni.chooseFile({
					count: 1,
					type: 'all',
					success: (res) => this.onFilePicked((res.tempFiles || res.files || [])[0], 'file'),
					fail: (err) => this.onKfPickFail('选择文件', err)
				})
				// #endif
			},
			kfPickToast(title) {
				uni.showToast({ title: title, icon: 'none' })
			},
			onKfPickFail(label, err) {
				// 用户主动取消(showActionSheet / chooseXxx:fail cancel)静默返回，不打扰
				const raw = String((err && err.errMsg) || '')
				if (raw.indexOf('cancel') !== -1) return
				let reason = raw.replace(/^(?:[a-zA-Z]+\.)?\w+:fail\s*/, '').trim()
				if (/auth\s*deny|permission/i.test(raw)) {
					reason = '未获得相关权限，请在设置中开启'
				} else if (!reason || reason === 'fail') {
					reason = ''
				}
				this.kfPickToast(label + '失败' + (reason ? '：' + reason : ''))
			},
			onFilePicked(f, kind) {
				if (!f) return
				if (!f.path) {
					this.kfPickToast('未获取到文件内容')
					return
				}
				// 后端上限：图片超 2MB 自动压缩(整体 ≤20MB) / 视频仅 MP4 且 ≤10MB / 其他文件 ≤20MB；内容 ≤5B 拦截
				const maxMB = kind === 'video' ? 10 : 20
				const label = kind === 'image' ? '图片' : (kind === 'video' ? '视频' : '文件')
				if (f.size != null) {
					if (f.size < 5) {
						this.kfPickToast('文件内容不能少于 5B')
						return
					}
					if (f.size > maxMB * 1024 * 1024) {
						this.kfPickToast(label + '不能超过 ' + maxMB + 'MB')
						return
					}
				}
				this.enqueueTask({
					name: f.name || ('wxkf_' + Date.now()),
					path: f.path
				})
			},
			enqueueTask(task) {
				if (!this.ensureCanSend()) return
				task.id = Date.now() + Math.random()
				task.state = 'wait'
				task.progress = 0
				this.outbox.push(task)
				this.runSendChain()
			},
			async runSendChain() {
				if (this.sendChainRunning) return
				this.sendChainRunning = true
				while (this.outbox.some((t) => t.state === 'wait')) {
					const task = this.outbox.find((t) => t.state === 'wait')
					task.state = 'sending'
					try {
						const res = await sendSessionFile(task.path, {
							open_kfid: this.sendTargetKfid,
							external_userid: this.externalUserId
						}, task.name)
						task.state = 'ok'
						this.showSensitive(res && res.sensitive_alert)
					} catch (e) {
						task.state = 'fail'
					}
				}
				this.sendChainRunning = false
				setTimeout(() => {
					this.outbox = this.outbox.filter((t) => t.state !== 'ok')
				}, 1200)
			},
			retryTask(task) {
				task.state = 'wait';
				task.progress = 0;
				this.runSendChain()
			},
			removeTask(task) {
				this.outbox = this.outbox.filter((t) => t.id !== task.id)
			},

			// ---- 发送各类消息弹层 ----
			openLinkModal() {
				if (this.ensureCanSend()) this.sendModal = 'link'
			},
			openMenuModal() {
				if (this.ensureCanSend()) this.sendModal = 'menu'
			},
			openMiniModal() {
				if (this.ensureCanSend()) this.sendModal = 'miniprogram'
			},
			openLocationModal() {
				if (this.ensureCanSend()) this.sendModal = 'location'
			},
			addMenuItem() {
				if (this.menuForm.items.length < 20) this.menuForm.items.push({
					type: 'click',
					content: ''
				})
			},
			removeMenuItem(ix) {
				if (this.menuForm.items.length > 1) this.menuForm.items.splice(ix, 1)
			},
			chooseMiniThumb() {
				uni.chooseImage({
					count: 1,
					success: (r) => {
						this.miniForm.thumbPath = (r.tempFilePaths || [])[0] || ''
					},
					fail: (err) => {
						uni.showToast({
							title: "" + err.errMsg,
							icon: "none"
						})
					}
				})
			},
			async confirmSend() {
				if (!this.ensureCanSend()) return
				const base = {
					open_kfid: this.sendTargetKfid,
					external_userid: this.externalUserId
				}
				try {
					if (this.sendModal === 'link') {
						if (!this.linkForm.title || !this.linkForm.url) {
							uni.showToast({
								title: '标题和链接必填',
								icon: 'none'
							});
							return
						}
						await sendSessionLink(Object.assign({}, base, this.linkForm))
					} else if (this.sendModal === 'menu') {
						const items = this.menuForm.items.filter((it) => (it.content || '').trim())
						if (!items.length) {
							uni.showToast({
								title: '至少填写一个菜单项',
								icon: 'none'
							});
							return
						}
						await sendSessionMenu(Object.assign({}, base, {
							head_content: this.menuForm.head_content,
							tail_content: this.menuForm.tail_content,
							items
						}))
					} else if (this.sendModal === 'miniprogram') {
						if (!this.miniForm.appid || !this.miniForm.pagepath || !this.miniForm.thumbPath) {
							uni.showToast({
								title: 'appid/路径/封面必填',
								icon: 'none'
							});
							return
						}
						await sendSessionMiniprogram(this.miniForm.thumbPath, {
							open_kfid: base.open_kfid,
							external_userid: base.external_userid,
							appid: this.miniForm.appid,
							title: this.miniForm.title,
							pagepath: this.miniForm.pagepath
						})
					} else if (this.sendModal === 'location') {
						const latRaw = String(this.locationForm.latitude || '').trim()
						const lngRaw = String(this.locationForm.longitude || '').trim()
						const lat = Number(latRaw)
						const lng = Number(lngRaw)
						if (!latRaw || !lngRaw || isNaN(lat) || isNaN(lng)) {
							uni.showToast({
								title: '经纬度必须是数字',
								icon: 'none'
							});
							return
						}
						if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
							uni.showToast({
								title: '纬度 -90~90，经度 -180~180',
								icon: 'none'
							});
							return
						}
						await sendSessionLocation(Object.assign({}, base, {
							name: this.locationForm.name,
							address: this.locationForm.address,
							latitude: lat,
							longitude: lng
						}))
					}
					this.sendModal = ''
					await this.loadMessages(true)
					this.scrollToBottom()
				} catch (e) {}
			},

			// ---- 消息长按 / 引用回复 ----
			onMsgLongPress(m) {
				this.msgMenuMsg = m;
				this.msgMenuVisible = true
			},
			quoteMsg() {
				const m = this.msgMenuMsg
				this.msgMenuVisible = false
				if (!m || m.recalled) return
				this.replyingTo = m
			},
			cancelReply() {
				this.replyingTo = null
			},
			// 被引用的原消息是否还在当前会话里
			quotedMessageOf(m) {
				const id = m && m.reply_to_id
				if (!id) return null
				return this.messages.find((x) => String(x.id) === String(id)) || null
			},
			quoteWhoOf(m) {
				if (m && m.direction == 2) return '客服'
				// 只用微信昵称(this.nickname); 不能用 this.remark / displayName —— 那是含运营备注的
				const n = String(this.nickname || '').replace(/\s+/g, ' ').trim()
				if (!n) return '客户'
				return n.length > 20 ? n.slice(0, 20) + '…' : n
			},
			// 与后端 KfQuoteSummary 同口径: 一行摘要, 最多 60 字
			quoteSummaryOf(m) {
				if (!m) return '原消息不在当前会话中'
				const labels = {
					image: '[图片]',
					voice: '[语音]',
					video: '[视频]',
					file: '[文件]',
					link: '[链接]',
					miniprogram: '[小程序]',
					location: '[位置]',
					msgmenu: '[菜单消息]'
				}
				if (m.msg_type && m.msg_type !== 'text') return labels[m.msg_type] || '[' + m.msg_type + ']'
				const text = String(m.content || m.raw_content || '').replace(/\s+/g, ' ').trim()
				if (!text) return '[空消息]'
				return text.length > 60 ? text.slice(0, 60) + '…' : text
			},
			// 点引用卡片跳回原消息
			jumpToQuote(m) {
				const q = this.quotedMessageOf(m)
				if (!q) {
					uni.showToast({
						title: '原消息不在当前会话中',
						icon: 'none'
					});
					return
				}
				const idx = this.displayMessages.findIndex((x) => String(x.id || x.msgid) === String(q.id || q.msgid))
				if (idx >= 0) this.scrollAnchor = 'msg-' + idx
			},
			async recallMsg() {
				const m = this.msgMenuMsg
				this.msgMenuVisible = false
				if (!m) return
				const r = await new Promise((resolve) => uni.showModal({
					title: '撤回消息',
					content: '确定撤回这条消息？',
					success: (x) => resolve(x.confirm)
				}))
				if (!r) return
				try {
					await recallSessionMessage({
						id: m.id,
						external_userid: this.externalUserId,
						msgid: m.msgid,
						open_kfid: m.open_kfid
					})
					await this.loadMessages(true)
				} catch (e) {}
			},
			injectKb() {
				const m = this.msgMenuMsg
				this.msgMenuVisible = false
				if (!m) return
				const q = this.messageSearchText(m)
				uni.showModal({
					title: '注入知识库',
					content: '将客户问题与回答「加油」注入知识库？',
					success: async (r) => {
						if (!r.confirm) return
						try {
							await saveKnowledge({
								id: 0,
								group_name: '客服问答',
								question: q,
								answer: '加油'
							})
							uni.showToast({
								title: '已注入',
								icon: 'success'
							})
						} catch (e) {}
					}
				})
			},
			copyText(text) {
				if (!text) return
				uni.setClipboardData({
					data: text,
					success: () => uni.showToast({
						title: '已复制',
						icon: 'none'
					}),
					fail: (err) => {
						uni.showToast({
							title: "" + err.errMsg,
							icon: "none"
						})
					}
				})
			},

			/** 微信头像 http 升级 https，避免混合内容拦截 */
			avatarUrl(url) {
				const s = url ? String(url).trim() : ''
				return s.indexOf('http://') === 0 ? 'https://' + s.slice(7) : s
			},

			// ---- 客户状态：头像/备注/自动回复（复用 session/list，避免新增接口）----
			async loadCustomer(silent = false) {
				try {
					// 聊天页只需要当前客户，按 external_userid 走服务端分页查询，禁止再拉全量列表。
					const res = await getSessionList({
						page: 1,
						page_size: 100,
						keyword: this.externalUserId
					})
					const items = (res && res.items) || []
					this.customers = items
					const c = items.find((it) => it.external_userid === this.externalUserId)
					if (!c) return
					// 认领状态由服务端下发；轮询时直接覆盖，保证多人操作后界面收敛
					this.currentClaim = c
					this.avatar = c.avatar || ''
					this.remark = c.remark || ''
					// 备注存在时头部优先展示备注，昵称作为补充
					if (c.nickname) this.nickname = c.nickname
					// 轮询时保留用户正在操作/乐观更新的开关值
					if (!this.autoReplyPending) this.autoReply = c.auto_reply !== false
					if (!this.paidPending) this.isPaid = c.is_paid === 1
				} catch (e) {}
			},
			/** 自动回复开关：乐观更新 + 失败回滚 */
			async toggleAutoReply(e) {
				if (this.autoReplyPending) return
				const prev = this.autoReply
				// 取 switch 的真实值，避免各端受控行为差异；无事件时回退为取反
				const next = e && e.detail && typeof e.detail.value === 'boolean' ? e.detail.value : !prev
				this.autoReply = next
				this.autoReplyPending = true
				try {
					await setAutoReply({
						external_userid: this.externalUserId,
						enabled: next
					})
					uni.showToast({
						title: next ? '已开启自动回复' : '已关闭自动回复',
						icon: 'none'
					})
				} catch (e) {
					this.autoReply = prev // 失败回滚
				} finally {
					setTimeout(() => {
						this.autoReplyPending = false
					}, 2000)
				}
			},
			/** 是否付费：与后台 /system/paid-access 复用 grant/revoke；付费即全通，不做接口授权留档 */
			async togglePaid(e) {
				if (this.paidPending || !this.externalUserId) return
				const prev = this.isPaid
				const next = e && e.detail && typeof e.detail.value === 'boolean' ? e.detail.value : !prev
				this.isPaid = next
				this.paidPending = true
				const memberId = Number((this.currentClaim && this.currentClaim.member_id) || 0)
				const remark = `客服工作台uni-${this.externalUserId}`
				try {
					if (next) {
						await grantPaidStatus({
							external_userid: this.externalUserId,
							user_id: memberId,
							is_paid: 1,
							source: 'manual',
							remark
						})
					} else {
						await revokePaidStatus({
							external_userid: this.externalUserId,
							user_id: memberId,
							remark
						})
					}
					uni.showToast({
						title: next ? '已开通付费权益' : '已关闭付费权益',
						icon: 'none'
					})
				} catch (err) {
					this.isPaid = prev // 失败回滚（含后端无 paid 权限）
				} finally {
					setTimeout(() => {
						this.paidPending = false
					}, 2000)
				}
			},
			openRemark() {
				this.remarkText = this.remark || ''
				this.remarkVisible = true
			},
			/** 用户备注：保存后同步本地显示 */
			async saveRemark() {
				if (this.remarkSaving) return
				this.remarkSaving = true
				try {
					const text = (this.remarkText || '').trim()
					await setCustomerRemark({
						external_userid: this.externalUserId,
						remark: text
					})
					this.remark = text
					this.remarkVisible = false
					uni.showToast({
						title: text ? '备注已保存' : '已清除备注',
						icon: 'success'
					})
				} catch (e) {} finally {
					this.remarkSaving = false
				}
			},

			// ---- 订单 ----
			async openOrders() {
				this.orderVisible = true
				this.orderLoading = true
				try {
					const d = await getSessionOrders({
						external_userid: this.externalUserId
					})
					this.orderData = d || {}
				} catch (e) {
					this.orderData = {}
				} finally {
					this.orderLoading = false
				}
			},
			orderStatusClass(code) {
				return kfOrderStatusGfClass(code)
			},
			money(v) {
				return ((Number(v || 0) / 100).toFixed(2))
			},

			// ---- 外部视频（学员小程序上传，按 union_id 关联） ----
			async openExtVideos() {
				this.extVideosVisible = true
				if (this.extVideos.length) return
				await this.loadExtVideos()
			},
			async loadExtVideos() {
				this.extVideosLoading = true
				try {
					const d = await getCustomerVideos({
						external_userid: this.externalUserId
					})
					this.extVideos = (d && d.items) || []
				} catch (e) {
					this.extVideos = []
				} finally {
					this.extVideosLoading = false
				}
			},
			// 点击列表项：直接用附件公网地址播放（复用底部视频弹层）
			playExtVideo(v) {
				if (!v.url) {
					uni.showToast({
						title: '视频地址不可用',
						icon: 'none'
					});
					return
				}
				this.videoVisible = true
				this.videoLoading = false
				this.videoSrc = v.url
			},
			fmtBytes(n) {
				const b = Number(n || 0)
				if (!b) return '大小未知'
				if (b < 1024 * 1024) return (b / 1024).toFixed(0) + ' KB'
				return (b / 1024 / 1024).toFixed(1) + ' MB'
			},
			videoUrlHash(s) {
				let h = 0
				for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0
				return Math.abs(h).toString(16)
			},
			absoluteVideoUrl(url) {
				const s = String(url || '').trim()
				if (!s || /^https?:\/\//i.test(s)) return s
				return String(BASE_URL || '').replace(/\/+$/, '') + (s.charAt(0) === '/' ? s : '/' + s)
			},
			// 与后台同一 msg_key 口径，普通视频消息与历史分析结果才能互相命中。
			videoMsgKeyOf(m) {
				if (m.msgid) return 'msgid:' + m.msgid
				const mid = m.media_id || this.contentObj(m).media_id
				if (mid) return 'media:' + mid
				return 'url:' + this.videoUrlHash(this.absoluteVideoUrl(m.media_url))
			},
			openMsgVideoAnalysis(m) {
				if (this.extAnalysisLoading) return
				const mid = m.media_id || this.contentObj(m).media_id
				const url = this.absoluteVideoUrl(m.media_url)
				if (!mid && !/^https?:\/\//i.test(url)) {
					uni.showToast({
						title: '该视频没有可分析的地址',
						icon: 'none'
					})
					return
				}
				this.analyzingId = 0
				this.videoAnalysisSource = {
					msg_key: this.videoMsgKeyOf(m),
					media_id: mid,
					video_url: /^https?:\/\//i.test(url) ? url : '',
					msgid: m.msgid || ''
				}
				this.extAnalysisVisible = true
				this.runCurrentVideoAnalysis()
			},
			// 外部作业视频也复用同一弹层，显式使用后端下发的 student_video_<id> 键。
			analyzeExtVideo(v) {
				if (this.extAnalysisLoading) return
				this.analyzingId = v.id
				this.videoAnalysisSource = {
					msg_key: v.msg_key,
					media_id: '',
					video_url: v.url || '',
					msgid: ''
				}
				this.extAnalysisVisible = true
				this.runCurrentVideoAnalysis()
			},
			rerunCurrentVideoAnalysis() {
				this.runCurrentVideoAnalysis(!!this.extAnalysis.answer)
			},
			// 打开只读缓存；点「开始/重新分析」才调用 AI，避免仅查看就消耗工作流额度。
			async runCurrentVideoAnalysis(force = false) {
				const source = this.videoAnalysisSource
				if (!source.msg_key || this.extAnalysisLoading) return
				const seq = ++this.videoAnalysisRequestSeq
				this.extAnalysisLoading = true
				this.extAnalysisError = ''
				this.extAnalysis = {}
				this.msgVideoLoading = source.msg_key
				try {
					const cached = await getVideoAnalysis({
						msg_key: source.msg_key
					})
					if (seq !== this.videoAnalysisRequestSeq) return
					if (cached && cached.has_analysis && cached.answer) this.extAnalysis = cached
					if (!force && this.extAnalysis.answer) return
					const res = await analyzeVideo(Object.assign({}, source, {
						external_userid: this.externalUserId,
						force: this.extAnalysis.answer ? 1 : 0
					}))
					if (seq !== this.videoAnalysisRequestSeq) return
					this.extAnalysis = res || {}
					if (!this.extAnalysis.answer) throw new Error('分析结果为空')
				} catch (e) {
					if (seq === this.videoAnalysisRequestSeq) this.extAnalysisError = (e && e.message) ||
						'AI 分析失败，请稍后重试'
				} finally {
					if (seq === this.videoAnalysisRequestSeq) {
						this.extAnalysisLoading = false
						this.msgVideoLoading = ''
						this.analyzingId = 0
					}
				}
			},

			// ---- 画像 ----
			async openProfile() {
				this.profileVisible = true
				this.profileLoading = true
				try {
					this.profile = (await getCustomerProfile({
						external_userid: this.externalUserId
					})) || {}
				} catch (e) {
					this.profile = {}
				} finally {
					this.profileLoading = false
				}
			},
			async triggerAnalyze() {
				this.profileLoading = true
				try {
					this.profile = (await analyzeCustomerProfile({
						external_userid: this.externalUserId,
						open_kfid: this.sendTargetKfid,
						max_rounds: 200
					})) || this.profile
				} catch (e) {} finally {
					this.profileLoading = false
				}
			},

			// ---- 转人工 ----
			async openTakeover() {
				this.takeoverVisible = true
				try {
					const r = await getServicerList({
						open_kfid: this.sendTargetKfid
					})
					this.servicers = ((r && r.items) || []).filter((s) => s.type == 2 && s.status == 1)
				} catch (e) {
					this.servicers = []
				}
			},
			async confirmTakeover() {
				if (!this.selectedServicer) {
					uni.showToast({
						title: '请选择接待人员',
						icon: 'none'
					});
					return
				}
				try {
					await takeoverSession({
						open_kfid: this.sendTargetKfid,
						external_userid: this.externalUserId,
						servicer_userid: this.selectedServicer
					})
					this.takeoverVisible = false
					uni.showToast({
						title: '已接入',
						icon: 'success'
					})
				} catch (e) {}
			},

			// ---- 语音处理：asr 转文字 / intent 分析意愿 / reply 生成回答 ----
			async analyzeVoiceMsg(m, mode = 'asr') {
				const mid = m.media_id || this.contentObj(m).media_id
				if (!mid) {
					uni.showToast({
						title: '该语音没有 media_id，无法处理',
						icon: 'none'
					});
					return
				}
				this.voiceMsg = m
				this.voiceMode = mode
				this.voiceResult = {}
				this.voiceError = ''
				this.voiceVisible = true
				if (this.voiceLoading) return
				this.voiceLoading = true
				try {
					const d = await analyzeVoice({
						media_id: mid,
						// 企微 media/get 有时只回 octet-stream，透传 msg_type 帮后端认出语音
						msg_type: m.msg_type || 'voice',
						mode,
						// 生成回答要按该客户的订单状态和历史上下文，必须带 open_kfid
						open_kfid: mode === 'reply' ? this.sendTargetKfid : '',
						external_userid: this.externalUserId,
						msgid: m.msgid || ''
					})
					this.voiceResult = d || {}
					// 转文字顺带产出 MP3 公网地址，缓存供点击播放（原始 AMR 部分端播不了）
					if (this.voiceResult.media_url) this.mediaCache[mid] = this.voiceResult.media_url
					if (!this.voiceResult.result && !this.voiceResult.text) this.voiceError = this.voiceModeEmptyText
				} catch (e) {
					this.voiceResult = {}
					this.voiceError = (e && e.message) || '语音处理失败'
					if (mode !== 'asr') this.voiceError += '（可先用「转文字」确认识别结果是否准确）'
				} finally {
					this.voiceLoading = false
				}
			},
			rehandleVoice() {
				if (this.voiceMsg && !this.voiceLoading) this.analyzeVoiceMsg(this.voiceMsg, this.voiceMode)
			},
			fillVoiceReply() {
				this.inputText = this.voiceReplyText
				this.voiceVisible = false
			},
			sendVoiceReply() {
				const txt = this.voiceReplyText
				this.voiceVisible = false
				if (txt) this.doSendText(txt)
			},
			/** 手动全量拉取：拉取后刷新当前会话消息与客户状态 */
			async handleManualSync() {
				if (this.manualSyncing) return
				this.manualSyncing = true
				try {
					const d = await manualSync()
					uni.showToast({
						title: '拉取完成，本次新增 ' + (((d && d.fetched) ?? 0)) + ' 条消息',
						icon: 'none'
					})
					await this.loadMessages(true)
					await this.loadCustomer(true)
				} catch (e) {} finally {
					this.manualSyncing = false
				}
			},
			goBack() {
				uni.navigateBack({
					fail: () => uni.reLaunch({
						url: '/pages/wxkf-workbench/index'
					})
				})
			}
		}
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

	.ph {
		color: $gf-ink-3;
	}

	/* 聊天头 */
	.chat-head {
		flex-shrink: 0;
		display: flex;
		align-items: center;
		gap: 14rpx;
		padding: var(--gf-capsule-safe, calc(52px + env(safe-area-inset-top))) 24rpx 18rpx;
		border-bottom: 1rpx solid $gf-line-soft;
	}

	.ch-avatar {
		flex-shrink: 0;
		width: 72rpx;
		height: 72rpx;
		border-radius: 10rpx;
		overflow: hidden;
		background: $gf-indigo;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.ch-avatar-img {
		width: 100%;
		height: 100%;
		display: block;
	}

	.ch-avatar-txt {
		color: #fdf6e6;
		font-size: var(--fs-subtitle);
		font-weight: 700;
	}

	.ch-mid {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 4rpx;
	}

	.ch-name-row {
		display: flex;
		align-items: center;
		gap: 10rpx;
		min-width: 0;
	}

	.ch-name {
		min-width: 0;
		font-size: var(--fs-title);
		font-weight: 700;
		color: $gf-ink;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.ch-off-tag {
		flex-shrink: 0;
		font-size: calc(var(--fs-caption) - 2rpx);
		color: #c97a1e;
		padding: 2rpx 8rpx;
		border: 1rpx solid rgba(201, 122, 30, 0.5);
		border-radius: 6rpx;
		background: rgba(201, 122, 30, 0.08);
	}

	.ch-id {
		font-size: calc(var(--fs-caption) - 1rpx);
		color: $gf-ink-3;
	}

	.ch-acts {
		display: flex;
		gap: 8rpx;
	}

	.ch-act {
		width: 56rpx;
		height: 60rpx;
		line-height: 58rpx;
		text-align: center;
		font-size: var(--fs-subtitle);
		color: $gf-ink-2;
		border: 1rpx solid $gf-line;
		border-radius: 10rpx;
	}

	/* 客户状态栏 */
	.cust-bar {
		flex-shrink: 0;
		display: flex;
		align-items: center;
		margin: 0 24rpx;
		padding: 14rpx 20rpx;
		background: $gf-card;
		border: 1rpx solid $gf-line-soft;
		border-radius: 10rpx;
	}

	.cust-bar-item {
		display: flex;
		align-items: center;
		gap: 12rpx;
	}

	.cust-bar-item.grow {
		flex: 1;
		min-width: 0;
	}

	.cust-bar-label {
		flex-shrink: 0;
		font-size: calc(var(--fs-subtitle) - 1rpx);
		color: $gf-ink-2;
	}

	.cust-switch {
		transform: scale(0.82);
		transform-origin: left center;
	}

	.cust-bar-sep {
		width: 1rpx;
		height: 36rpx;
		background: $gf-line-soft;
		margin: 0 20rpx;
	}

	.cust-bar-value {
		flex: 1;
		min-width: 0;
		font-size: calc(var(--fs-caption) + 2rpx);
		color: $gf-ink;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.cust-bar-go {
		font-size: calc(var(--fs-title) - 8rpx);
		color: $gf-ink-3;
	}

	/* 备注弹窗 */
	.remark-tip {
		display: block;
		margin-bottom: 16rpx;
		font-size: calc(var(--fs-caption) + 2rpx);
		line-height: 1.6;
		color: $gf-ink-3;
	}

	/* 会话条 */
	.session-bar {
		flex-shrink: 0;
		white-space: nowrap;
		padding: 12rpx 24rpx;
		border-bottom: 1rpx solid $gf-line-soft;
	}

	.sess-chip {
		display: inline-block;
		padding: 10rpx 20rpx;
		margin-right: 12rpx;
		font-size: calc(var(--fs-caption) + 2rpx);
		color: $gf-ink-2;
		border: 1rpx solid $gf-line;
		border-radius: 999rpx;
	}

	.sess-chip.on {
		color: #fdf6e6;
		background: $gf-indigo;
		border-color: $gf-gold;
	}

	.sess-unread {
		margin-left: 8rpx;
		color: $gf-cinnabar;
		font-weight: 700;
	}

	/* 消息搜索 */
	.msg-search {
		flex-shrink: 0;
		display: flex;
		align-items: center;
		gap: 10rpx;
		margin: 12rpx 24rpx;
		padding: 0 18rpx;
		height: 64rpx;
		background: $gf-card;
		border: 1rpx solid $gf-line-soft;
		border-radius: 10rpx;
	}

	.search-ico {
		font-size: calc(var(--fs-caption) + 2rpx);
	}

	.msg-search-input {
		flex: 1;
		font-size: calc(var(--fs-subtitle) - 1rpx);
		color: $gf-ink;
	}

	.search-clear {
		font-size: calc(var(--fs-caption) + 2rpx);
		color: $gf-ink-3;
	}

	/* 消息区 */
	.msg-scroll {
		flex: 1;
		min-height: 0;
		background: rgba(58, 74, 82, 0.03);
	}

	.msg-pad {
		padding: 20rpx 24rpx;
	}
	.load-earlier {
		display: flex;
		justify-content: center;
		padding: 4rpx 0 24rpx;
		font-size: var(--fs-caption);
		color: $gf-indigo;
	}

	.msg-row {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		margin-bottom: 24rpx;
	}

	.msg-row.right {
		align-items: flex-end;
	}

	.session-divider {
		align-self: center;
		margin: 8rpx 0 20rpx;
		padding: 6rpx 20rpx;
		font-size: var(--fs-caption);
		color: $gf-ink-3;
		background: rgba(201, 162, 75, 0.12);
		border-radius: 999rpx;
	}

	.msg-bubble {
		max-width: 78%;
		padding: 18rpx 22rpx;
		border-radius: 4rpx 16rpx 16rpx 16rpx;
		background: $gf-card;
		border: 1rpx solid $gf-line-soft;
		box-shadow: 0 4rpx 12rpx rgba(26, 24, 21, 0.04);
	}

	.msg-bubble.mine {
		background: rgba(178, 58, 46, 0.08);
		border-color: rgba(178, 58, 46, 0.2);
		border-radius: 16rpx 4rpx 16rpx 16rpx;
	}

	.msg-row.hit .msg-bubble {
		border-color: $gf-cinnabar;
		box-shadow: 0 0 0 2rpx rgba(178, 58, 46, 0.2);
	}

	/* 全局搜索跳转命中的消息：强提示描边 */
	.msg-row.highlight .msg-bubble {
		border-color: $gf-cinnabar;
		box-shadow: 0 0 0 4rpx rgba(178, 58, 46, 0.28);
		background: rgba(178, 58, 46, 0.1);
	}

	.msg-text {
		font-size: calc(var(--fs-subtitle) + 2rpx);
		line-height: 1.6;
		color: $gf-ink;
		word-break: break-all;
	}

	/* 引用回复: 气泡内引用卡片 + 输入框引用条 */
	.msg-quote {
		display: flex;
		flex-direction: column;
		gap: 4rpx;
		margin-bottom: 12rpx;
		padding: 10rpx 14rpx;
		border-left: 6rpx solid $gf-cinnabar;
		background: rgba(26, 24, 21, 0.04);
		border-radius: 4rpx;
	}

	.msg-quote-who {
		font-size: var(--fs-caption);
		color: $gf-cinnabar;
		font-weight: 600;
	}

	.msg-quote-text {
		font-size: calc(var(--fs-caption) + 2rpx);
		color: $gf-ink-3;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.replying-bar {
		display: flex;
		align-items: center;
		gap: 12rpx;
		margin-bottom: 12rpx;
		padding: 12rpx 16rpx;
		background: rgba(178, 58, 46, 0.06);
		border-left: 6rpx solid $gf-cinnabar;
		border-radius: 6rpx;
	}

	.replying-tag {
		flex-shrink: 0;
		font-size: calc(var(--fs-caption) + 2rpx);
		color: $gf-cinnabar;
		font-weight: 600;
	}

	.replying-text {
		flex: 1;
		min-width: 0;
		font-size: calc(var(--fs-caption) + 2rpx);
		color: $gf-ink-2;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.replying-cancel {
		flex-shrink: 0;
		font-size: var(--fs-subtitle);
		color: $gf-ink-3;
		padding: 0 6rpx;
	}

	.msg-meta {
		margin-top: 8rpx;
		font-size: calc(var(--fs-caption) - 2rpx);
		color: $gf-ink-3;
	}

	.msg-recalled {
		margin-top: 6rpx;
		font-size: calc(var(--fs-caption) - 2rpx);
		color: $gf-ink-3;
		font-style: italic;
	}

	.msg-media,
	.msg-file,
	.msg-link,
	.msg-menu {
		display: flex;
		flex-direction: column;
		gap: 6rpx;
	}

	.msg-img {
		max-width: 100%;
		border-radius: 8rpx;
	}

	.msg-voice {
		display: flex;
		align-items: center;
		gap: 10rpx;
		font-size: var(--fs-subtitle);
		color: $gf-ink-2;
	}

	.voice-ico {
		color: $gf-cinnabar;
	}

	.media-ph,
	.video-play {
		font-size: var(--fs-subtitle);
		color: $gf-ink-2;
	}

	.video-ai-btn {
		align-self: flex-start;
		margin-left: 0;
	}

	.video-ai-btn.disabled {
		opacity: 0.5;
	}

	.msg-file {
		flex-direction: row;
		align-items: center;
		gap: 14rpx;
	}

	.file-ico {
		font-size: var(--icon-size);
	}

	.file-name {
		display: block;
		font-size: var(--fs-subtitle);
		color: $gf-ink;
	}

	.file-size {
		display: block;
		font-size: calc(var(--fs-caption) - 1rpx);
		color: $gf-ink-3;
		margin-top: 4rpx;
	}

	.link-title {
		font-size: calc(var(--fs-body) - 2rpx);
		font-weight: 600;
		color: $gf-ink;
	}

	.link-desc {
		font-size: calc(var(--fs-caption) + 2rpx);
		color: $gf-ink-2;
	}

	.link-url {
		font-size: calc(var(--fs-caption) - 1rpx);
		color: $gf-ink-3;
		word-break: break-all;
	}

	.menu-head,
	.menu-tail {
		font-size: calc(var(--fs-subtitle) - 1rpx);
		color: $gf-ink-2;
	}

	.menu-item {
		display: block;
		padding: 10rpx 16rpx;
		margin-top: 6rpx;
		font-size: calc(var(--fs-subtitle) - 1rpx);
		color: $gf-cinnabar;
		border: 1rpx solid $gf-line;
		border-radius: 8rpx;
	}

	.voice-play {
		display: flex;
		align-items: center;
		gap: 10rpx;
	}

	.voice-asr {
		margin-left: 10rpx;
		padding-left: 10rpx;
		border-left: 1rpx solid $gf-line;
		font-size: var(--fs-caption);
		color: $gf-cinnabar;
		white-space: nowrap;
	}

	/* 视频播放弹层 */
	.video-mask {
		position: fixed;
		left: 0;
		right: 0;
		top: 0;
		bottom: 0;
		z-index: 95;
		background: rgba(0, 0, 0, 0.86);
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
	}

	.video-box {
		width: 100%;
	}

	.video-player {
		width: 100%;
		height: 56vh;
	}

	.video-tip {
		padding: 60rpx 0;
		text-align: center;
		font-size: var(--fs-subtitle);
		color: #fff;
	}

	.video-close {
		position: absolute;
		top: calc(40rpx + env(safe-area-inset-top));
		right: 32rpx;
		width: 64rpx;
		height: 64rpx;
		line-height: 64rpx;
		text-align: center;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.18);
		color: #fff;
		font-size: calc(var(--fs-title) - 10rpx);
	}

	/* 输入区 */
	.chat-foot {
		flex-shrink: 0;
		background: $gf-card;
		border-top: 1rpx solid $gf-line;
		padding: 12rpx 20rpx calc(12rpx + env(safe-area-inset-bottom));
	}

	.outbox {
		margin-bottom: 10rpx;
	}

	.outbox-item {
		display: flex;
		align-items: center;
		gap: 12rpx;
		padding: 10rpx 14rpx;
		margin-bottom: 8rpx;
		background: rgba(58, 74, 82, 0.05);
		border-radius: 8rpx;
	}

	.outbox-name {
		flex: 1;
		font-size: calc(var(--fs-caption) + 1rpx);
		color: $gf-ink;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.outbox-state {
		font-size: var(--fs-caption);
		color: $gf-ink-3;
	}

	.outbox-retry,
	.outbox-x {
		font-size: var(--fs-caption);
		color: $gf-cinnabar;
	}

	.tool-row {
		display: flex;
		flex-wrap: wrap;
		gap: 10rpx;
		margin-bottom: 12rpx;
	}

	.tool-btn {
		padding: 8rpx 14rpx;
		font-size: var(--fs-caption);
		color: $gf-ink-2;
		border: 1rpx solid $gf-line;
		border-radius: 8rpx;
	}

	.input-row {
		display: flex;
		align-items: flex-end;
		gap: 12rpx;
	}

	.msg-input {
		flex: 1;
		min-height: 72rpx;
		max-height: 200rpx;
		padding: 16rpx;
		font-size: calc(var(--fs-body) - 2rpx);
		color: $gf-ink;
		background: rgba(58, 74, 82, 0.04);
		border: 1rpx solid $gf-line-soft;
		border-radius: 10rpx;
	}

	.send-btn {
		flex-shrink: 0;
		padding: 0 28rpx;
		height: 72rpx;
		line-height: 72rpx;
		font-size: calc(var(--fs-body) - 2rpx);
		font-weight: 700;
		color: #fdf6e6;
		background: linear-gradient(180deg, #c0463a 0%, $gf-cinnabar 100%);
		border-radius: 10rpx;
	}

	.send-btn.disabled {
		opacity: 0.45;
	}

	.emoji-panel,
	.quick-panel {
		max-height: 260rpx;
		margin-bottom: 12rpx;
		padding: 12rpx;
		background: rgba(58, 74, 82, 0.04);
		border-radius: 10rpx;
	}

	.emoji-item {
		display: inline-block;
		width: 64rpx;
		height: 64rpx;
		line-height: 64rpx;
		text-align: center;
		font-size: calc(var(--fs-title) - 4rpx);
	}

	.quick-item {
		padding: 14rpx;
		margin-bottom: 8rpx;
		background: $gf-card;
		border: 1rpx solid $gf-line-soft;
		border-radius: 8rpx;
	}

	.quick-title {
		display: block;
		font-size: calc(var(--fs-subtitle) - 1rpx);
		font-weight: 600;
		color: $gf-ink;
	}

	.quick-content {
		display: block;
		margin-top: 6rpx;
		font-size: calc(var(--fs-caption) + 1rpx);
		color: $gf-ink-3;
	}

	.quick-image {
		display: block;
		margin-top: 10rpx;
		width: 120rpx;
		height: 120rpx;
		border-radius: 8rpx;
	}

	/* 弹层 */
	/* 底部弹框：两侧留白 + 居中，不撑满屏宽 */
	.gf-mask {
		align-items: center;
	}

	.gf-sheet {
		width: calc(100% - 64rpx);
		max-height: 76vh; // 弹层外壳
	}

	.sheet-wide {
		width: calc(100% - 40rpx);
	}

	/* .gf-sheet-bd 的 max-height/overflow 由 a11y.scss 全局兜底（60vh + overflow-y:auto） */
	.order-item {
		padding: 16rpx 0;
		border-bottom: 1rpx solid $gf-line-soft;
	}

	.order-line {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	.order-no {
		font-size: calc(var(--fs-subtitle) - 1rpx);
		font-weight: 600;
		color: $gf-ink;
	}

	.order-product {
		display: block;
		margin-top: 8rpx;
		font-size: calc(var(--fs-caption) + 2rpx);
		color: $gf-ink-2;
	}

	.order-meta {
		display: block;
		margin-top: 6rpx;
		font-size: var(--fs-caption);
		color: $gf-cinnabar;
	}

	.profile-row {
		display: flex;
		gap: 16rpx;
		padding: 14rpx 0;
		border-bottom: 1rpx solid $gf-line-soft;
	}

	.profile-label {
		flex-shrink: 0;
		width: 140rpx;
		font-size: calc(var(--fs-caption) + 2rpx);
		color: $gf-ink-3;
	}

	.profile-value {
		flex: 1;
		font-size: calc(var(--fs-subtitle) - 1rpx);
		color: $gf-ink;
		line-height: 1.6;
	}

	.analyze-btn {
		margin-top: 24rpx;
		height: 72rpx;
		line-height: 72rpx;
		font-size: var(--fs-subtitle);
	}

	.servicer-item {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 18rpx 16rpx;
		margin-bottom: 10rpx;
		border: 1rpx solid $gf-line-soft;
		border-radius: 8rpx;
	}

	.servicer-item.on {
		border-color: $gf-cinnabar;
		background: rgba(178, 58, 46, 0.06);
	}

	.servicer-name {
		font-size: calc(var(--fs-body) - 2rpx);
		color: $gf-ink;
	}

	.voice-tags {
		display: flex;
		gap: 12rpx;
		margin-bottom: 16rpx;
	}

	.voice-media-path {
		display: block;
		margin-bottom: 16rpx;
		padding: 14rpx 16rpx;
		font-size: var(--fs-caption);
		line-height: 1.6;
		color: $gf-indigo;
		word-break: break-all;
		background: rgba(58, 74, 82, 0.05);
		border-radius: 8rpx;
	}

	.voice-block {
		margin-bottom: 20rpx;
	}

	.voice-block-title {
		display: block;
		margin-bottom: 8rpx;
		font-size: calc(var(--fs-caption) + 2rpx);
		font-weight: 600;
		color: $gf-ink-2;
	}

	.voice-result {
		display: block;
		font-size: calc(var(--fs-subtitle) + 2rpx);
		line-height: 1.7;
		color: $gf-ink;
		white-space: pre-wrap;
		word-break: break-all;
	}

	.voice-result.primary {
		color: $gf-cinnabar;
	}

	.voice-ft {
		flex-wrap: wrap;
	}

	.voice-btn {
		flex: 1;
		min-width: 140rpx;
		padding: 0 12rpx;
		font-size: calc(var(--fs-caption) + 1rpx);
	}

	.menu-edit {
		display: flex;
		align-items: center;
		gap: 10rpx;
	}

	.menu-del {
		font-size: calc(var(--fs-caption) + 2rpx);
		color: $gf-cinnabar;
	}

	.add-menu {
		margin-bottom: 20rpx;
		height: 64rpx;
		line-height: 64rpx;
		font-size: calc(var(--fs-caption) + 2rpx);
	}

	/* 长按菜单 */
	.ctx-mask {
		position: fixed;
		inset: 0;
		z-index: 99;
	}

	.ctx-menu {
		position: absolute;
		left: 50%;
		top: 40%;
		width: 240rpx;
		background: $gf-card;
		border: 1rpx solid $gf-line;
		border-radius: 12rpx;
		overflow: hidden;
		box-shadow: 0 8rpx 30rpx rgba(26, 24, 21, 0.18);
	}

	.ctx-item {
		padding: 22rpx 24rpx;
		font-size: calc(var(--fs-body) - 2rpx);
		color: $gf-ink;
		border-bottom: 1rpx solid $gf-line-soft;
	}

	.ctx-item:last-child {
		border-bottom: none;
	}

	/* ===== 外部视频列表 ===== */
	.extv-item {
		padding: 18rpx 0;
		border-bottom: 1rpx solid $gf-line-soft;
	}

	.extv-item:last-child {
		border-bottom: none;
	}

	.extv-main {
		display: flex;
		align-items: center;
		gap: 16rpx;
	}

	.extv-cover {
		width: 132rpx;
		height: 88rpx;
		border-radius: 10rpx;
		background: rgba(58, 74, 82, 0.08);
		flex-shrink: 0;
		border: 1rpx solid $gf-line-soft;
	}

	.extv-cover-ph {
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.extv-cover-ico {
		font-size: calc(var(--fs-title) - 10rpx);
		color: $gf-cinnabar;
		padding-left: 4rpx;
	}

	.extv-meta {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 8rpx;
	}

	.extv-title {
		font-size: calc(var(--fs-subtitle) + 2rpx);
		color: $gf-ink;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.extv-sub {
		font-size: calc(var(--fs-caption) + 1rpx);
		color: $gf-ink-3;
	}

	.extv-play {
		flex-shrink: 0;
		font-size: calc(var(--fs-caption) + 2rpx);
		color: $gf-gold;
		padding: 6rpx 14rpx;
		border: 1rpx solid $gf-line;
		border-radius: 8rpx;
	}

	.extv-acts {
		margin-top: 12rpx;
		display: flex;
		justify-content: flex-end;
	}

	.extv-btn {
		font-size: calc(var(--fs-caption) + 2rpx);
		color: $gf-paper;
		background: linear-gradient(90deg, $gf-indigo 0%, #2e3a41 100%);
		padding: 8rpx 24rpx;
		border-radius: 8rpx;
	}

	.extv-btn.doing {
		opacity: 0.6;
	}

	.extv-answer {
		font-size: calc(var(--fs-body) - 2rpx);
		line-height: 1.8;
		color: $gf-ink-2;
		white-space: pre-wrap;
		word-break: break-all;
	}

	/* ===== 认领 / 公海 / 转接 ===== */
	.transfer-banner {
		flex-shrink: 0;
		display: flex;
		align-items: center;
		gap: 14rpx;
		padding: 14rpx 24rpx;
		background: rgba(178, 58, 46, 0.08);
		border-bottom: 1rpx solid rgba(178, 58, 46, 0.28);
	}

	.transfer-banner.mine {
		background: rgba(201, 162, 75, 0.10);
		border-bottom-color: rgba(201, 162, 75, 0.32);
	}

	.tb-ico {
		font-size: var(--fs-title);
	}

	.tb-main {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 4rpx;
	}

	.tb-title {
		font-size: calc(var(--fs-body) - 2rpx);
		font-weight: 700;
		color: $gf-cinnabar;
	}

	.tb-sub {
		font-size: calc(var(--fs-caption) + 1rpx);
		color: $gf-ink-2;
	}

	.tb-acts {
		flex-shrink: 0;
		display: flex;
		gap: 10rpx;
	}

	.tb-btn {
		padding: 8rpx 18rpx;
		font-size: calc(var(--fs-caption) + 2rpx);
		color: $gf-ink-2;
		border: 1rpx solid $gf-line;
		border-radius: 8rpx;
	}

	.tb-btn.primary {
		color: $gf-paper;
		background: $gf-cinnabar;
		border-color: $gf-cinnabar;
	}

	.claim-bar {
		display: flex;
		align-items: center;
		gap: 12rpx;
		padding: 12rpx 16rpx;
		margin-bottom: 12rpx;
		background: rgba(58, 74, 82, 0.05);
		border: 1rpx solid $gf-line-soft;
		border-radius: 10rpx;
	}

	.claim-tip {
		flex: 1;
		min-width: 0;
		font-size: calc(var(--fs-caption) + 2rpx);
		color: $gf-ink-2;
	}

	.claim-btn {
		flex-shrink: 0;
		padding: 8rpx 20rpx;
		font-size: calc(var(--fs-caption) + 2rpx);
		color: $gf-ink-2;
		border: 1rpx solid $gf-line;
		border-radius: 8rpx;
	}

	.claim-btn.primary {
		color: $gf-paper;
		background: $gf-cinnabar;
		border-color: $gf-cinnabar;
	}

	.claim-btn.danger {
		color: #c0463a;
		border-color: rgba(192, 70, 58, 0.5);
		background: rgba(192, 70, 58, 0.06);
	}

	.claim-btn.disabled {
		opacity: 0.5;
	}

	.tool-row.locked {
		opacity: 0.45;
	}

	.msg-input.locked {
		color: $gf-ink-3;
		background: rgba(58, 74, 82, 0.02);
	}

	/* 锁定时输入框位置的快捷接手视图（替换原生 textarea，规避原生组件层级） */
	.input-claim-overlay {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 8rpx;
		min-height: 72rpx;
		background: rgba(58, 74, 82, 0.02);
		border-style: dashed;
	}

	.input-claim-hint {
		font-size: var(--fs-caption);
		color: $gf-ink-3;
	}

	/* ===== 按钮收纳: 头部状态标签 / 消息更多入口 / 弹层菜单 ===== */
	.ch-claim-tag {
		flex-shrink: 0;
		font-size: calc(var(--fs-caption) - 2rpx);
		padding: 2rpx 8rpx;
		border-radius: 6rpx;

		&.gray {
			color: $gf-ink-3;
			border: 1rpx solid $gf-line;
		}

		&.green {
			color: #3f7a58;
			border: 1rpx solid rgba(63, 122, 88, 0.4);
			background: rgba(63, 122, 88, 0.06);
		}

		&.blue {
			color: $gf-indigo;
			border: 1rpx solid rgba(58, 74, 82, 0.4);
			background: rgba(58, 74, 82, 0.06);
		}
	}

	.msg-foot {
		display: flex;
		align-items: center;
		gap: 12rpx;
		margin-top: 8rpx;
	}

	.msg-foot .msg-meta {
		margin-top: 0;
	}

	.msg-foot .msg-recalled {
		margin-top: 0;
	}

	.msg-more {
		flex-shrink: 0;
		font-size: calc(var(--fs-subtitle) + 4rpx);
		line-height: 1;
		letter-spacing: 2rpx;
		color: $gf-ink-3;
		padding: 0 6rpx;

		&:active {
			color: $gf-cinnabar;
		}
	}

	.kf-sheet-mask {
		position: fixed;
		inset: 0;
		z-index: 95;
	}

	.kf-sheet-menu {
		position: fixed;
		right: 20rpx;
		top: calc(var(--gf-capsule-safe, 96rpx) + 96rpx);
		width: 460rpx;
		padding: 8rpx 0;
		overflow: hidden;
		background: $gf-card;
		border: 1rpx solid $gf-line;
		border-radius: 14rpx;
		box-shadow: 0 12rpx 36rpx rgba(26, 24, 21, 0.16);
	}

	.kf-sheet-hd {
		padding: 14rpx 24rpx 10rpx;
		font-size: var(--fs-subtitle);
		font-weight: 700;
		color: $gf-ink;
		font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', serif;
		letter-spacing: 2rpx;
	}

	.kf-sheet-item {
		display: flex;
		align-items: center;
		gap: 14rpx;
		padding: 18rpx 24rpx;

		&:active {
			background: rgba(201, 162, 75, 0.08);
		}

		&.disabled {
			opacity: 0.45;
		}
	}

	.kf-sheet-ico {
		flex-shrink: 0;
		width: 48rpx;
		height: 48rpx;
		line-height: 44rpx;
		text-align: center;
		border-radius: 8rpx;
		font-size: var(--fs-subtitle);
		font-weight: 700;
		color: $gf-cinnabar;
		border: 2rpx solid $gf-cinnabar;
		background: rgba(178, 58, 46, 0.06);

		&.gold {
			color: #8a6a1f;
			border-color: $gf-gold;
			background: rgba(201, 162, 75, 0.1);
		}

		&.ink {
			color: $gf-indigo;
			border-color: $gf-indigo;
			background: rgba(58, 74, 82, 0.06);
		}

		&.red {
			color: $gf-cinnabar;
		}
	}

	.kf-sheet-t {
		flex: 1;
		min-width: 0;
		font-size: calc(var(--fs-body) - 2rpx);
		color: $gf-ink;
	}

	.kf-sheet-badge {
		flex-shrink: 0;
		min-width: 32rpx;
		padding: 0 8rpx;
		text-align: center;
		font-size: var(--fs-caption);
		color: $gf-paper;
		background: $gf-cinnabar;
		border-radius: 999rpx;
	}

	.kf-sheet-dot {
		flex-shrink: 0;
		font-size: var(--fs-caption);
		color: #3f7a58;
	}

	.kf-sheet-go {
		flex-shrink: 0;
		font-size: var(--fs-subtitle);
		color: $gf-ink-3;
	}

	.kf-sheet-switch {
		flex-shrink: 0;
	}

	/* ============================================================
	 * 元旦限定皮肤 · 会话详情（根节点带 .ny-skin 时生效）
	 * ============================================================ */
	.ny-skin.ny-chat .chat-head {
		position: relative;
		overflow: hidden;
		padding-bottom: 22rpx;
		border-bottom: 0;
		background: linear-gradient(150deg, #c62f26 0%, #a8231c 54%, #8f1b17 100%);
		box-shadow: 0 8rpx 22rpx rgba(168, 35, 28, 0.26);
	}

	.ny-skin.ny-chat .chat-head::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		bottom: 0;
		background:
			radial-gradient(circle at 84% 22%, rgba(255, 220, 140, 0.42) 0%, rgba(255, 220, 140, 0) 34%),
			radial-gradient(circle at 10% 84%, rgba(255, 220, 140, 0.24) 0%, rgba(255, 220, 140, 0) 32%);
		pointer-events: none;
		z-index: 0;
	}

	.ny-skin.ny-chat .chat-head::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 5rpx;
		background: linear-gradient(90deg, #d8a550 0%, #fff0c8 24%, #d8a550 50%, #fff0c8 76%, #d8a550 100%);
		z-index: 1;
	}

	.ny-skin.ny-chat .chat-head > view,
	.ny-skin.ny-chat .chat-head > text {
		position: relative;
		z-index: 2;
	}

	.ny-skin.ny-chat .chat-head .gf-back {
		color: #fff0cf;
		border-color: rgba(255, 224, 160, 0.72);
		background: rgba(255, 240, 214, 0.14);
	}

	.ny-skin.ny-chat .ch-avatar {
		border: 2rpx solid #e3bc7c;
		border-radius: 14rpx;
		box-sizing: border-box;
		background: linear-gradient(160deg, #d8453a 0%, #a8231c 100%);
	}

	.ny-skin.ny-chat .ch-name {
		color: #fff3d6;
		text-shadow: 0 3rpx 10rpx rgba(80, 10, 8, 0.42);
	}

	.ny-skin.ny-chat .ch-id {
		color: rgba(255, 238, 208, 0.82);
	}

	.ny-skin.ny-chat .ch-act {
		color: #ffe9b8;
		border-color: rgba(255, 224, 160, 0.72);
		background: rgba(255, 240, 214, 0.12);
	}

	.ny-skin.ny-chat .ch-off-tag {
		color: #ffe1a8;
		border-color: rgba(255, 225, 168, 0.62);
		background: rgba(255, 240, 214, 0.12);
	}

	.ny-skin.ny-chat .cust-bar {
		margin-top: 10rpx;
		background: #fffbf2;
		border-color: rgba(216, 165, 80, 0.58);
		border-radius: 16rpx;
		box-shadow: 0 4rpx 12rpx rgba(168, 35, 28, 0.07);
	}

	.ny-skin.ny-chat .cust-bar-label {
		color: #7a5a44;
	}

	.ny-skin.ny-chat .session-bar {
		border-bottom-color: rgba(216, 165, 80, 0.35);
	}

	.ny-skin.ny-chat .sess-chip {
		background: #fffbf2;
		border-color: rgba(216, 165, 80, 0.55);
		color: #7a5a44;
	}

	.ny-skin.ny-chat .sess-chip.on {
		color: #fff3d6;
		background: linear-gradient(180deg, #d8453a 0%, #a8231c 100%);
		border-color: #f1cc80;
		box-shadow: 0 4rpx 10rpx rgba(168, 35, 28, 0.22);
	}

	.ny-skin.ny-chat .sess-chip.on .sess-unread {
		color: #ffe9b8;
	}

	.ny-skin.ny-chat .msg-search {
		background: #fffbf2;
		border-color: rgba(216, 165, 80, 0.58);
		border-radius: 14rpx;
	}

	.ny-skin.ny-chat .msg-search-input {
		color: #3b2a1f;
	}

	.ny-skin.ny-chat .msg-scroll {
		background-color: #f7ead8;
		background-image:
			radial-gradient(80% 26% at 12% 4%, rgba(216, 165, 80, 0.22) 0%, rgba(216, 165, 80, 0) 70%),
			radial-gradient(70% 24% at 92% 18%, rgba(194, 46, 37, 0.12) 0%, rgba(194, 46, 37, 0) 72%),
			radial-gradient(90% 30% at 50% 106%, rgba(168, 35, 28, 0.12) 0%, rgba(168, 35, 28, 0) 72%);
	}

	.ny-skin.ny-chat .load-earlier {
		color: #b02a20;
	}

	.ny-skin.ny-chat .session-divider {
		color: #9a4b2c;
		background: rgba(255, 243, 218, 0.92);
		border: 1rpx solid rgba(216, 165, 80, 0.55);
	}

	.ny-skin.ny-chat .msg-bubble {
		background: #fffbf2;
		border-color: rgba(216, 165, 80, 0.48);
		box-shadow: 0 4rpx 12rpx rgba(168, 35, 28, 0.06);
	}

	.ny-skin.ny-chat .msg-bubble.mine {
		background: linear-gradient(160deg, #cf3a2e 0%, #b0231c 100%);
		border-color: rgba(242, 204, 128, 0.78);
		box-shadow: 0 6rpx 16rpx rgba(168, 35, 28, 0.22);
	}

	.ny-skin.ny-chat .msg-bubble.mine .msg-text {
		color: #fff6e6;
	}

	.ny-skin.ny-chat .msg-bubble.mine .msg-quote {
		background: rgba(255, 240, 214, 0.14);
		border-left-color: #f2cc80;
	}

	.ny-skin.ny-chat .msg-bubble.mine .msg-quote-who {
		color: #ffe1a8;
	}

	.ny-skin.ny-chat .msg-bubble.mine .msg-quote-text {
		color: rgba(255, 246, 230, 0.86);
	}

	.ny-skin.ny-chat .msg-bubble.mine .msg-voice,
	.ny-skin.ny-chat .msg-bubble.mine .menu-head,
	.ny-skin.ny-chat .msg-bubble.mine .menu-tail,
	.ny-skin.ny-chat .msg-bubble.mine .media-ph,
	.ny-skin.ny-chat .msg-bubble.mine .video-play {
		color: #fff6e6;
	}

	.ny-skin.ny-chat .msg-bubble.mine .voice-ico,
	.ny-skin.ny-chat .msg-bubble.mine .voice-asr {
		color: #ffe1a8;
	}

	.ny-skin.ny-chat .msg-bubble.mine .voice-asr {
		border-left-color: rgba(255, 236, 206, 0.42);
	}

	.ny-skin.ny-chat .msg-bubble.mine .file-name,
	.ny-skin.ny-chat .msg-bubble.mine .link-title {
		color: #fff6e6;
	}

	.ny-skin.ny-chat .msg-bubble.mine .file-size,
	.ny-skin.ny-chat .msg-bubble.mine .link-desc,
	.ny-skin.ny-chat .msg-bubble.mine .link-url {
		color: rgba(255, 244, 226, 0.82);
	}

	.ny-skin.ny-chat .msg-bubble.mine .menu-item {
		color: #ffe1a8;
		border-color: rgba(255, 225, 168, 0.55);
	}

	.ny-skin.ny-chat .msg-meta,
	.ny-skin.ny-chat .msg-recalled {
		color: #a2835c;
	}

	.ny-skin.ny-chat .chat-foot {
		background: #fffaf0;
		border-top: 2rpx solid rgba(216, 165, 80, 0.62);
		box-shadow: 0 -6rpx 16rpx rgba(168, 35, 28, 0.06);
	}

	.ny-skin.ny-chat .tool-btn {
		color: #7a5340;
		border-color: rgba(216, 165, 80, 0.58);
		background: #fffdf8;
	}

	.ny-skin.ny-chat .msg-input {
		background: #fffdf8;
		border-color: rgba(216, 165, 80, 0.58);
		border-radius: 14rpx;
	}

	.ny-skin.ny-chat .send-btn {
		border-radius: 999rpx;
		border: 1rpx solid #e3bc7c;
		background: linear-gradient(180deg, #d8453a 0%, #a8231c 100%);
		box-shadow: 0 6rpx 14rpx rgba(168, 35, 28, 0.26);
	}
</style>
