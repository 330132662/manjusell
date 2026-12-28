<template>
	<page-shell>
		<view class="page gf-page" :style="capsuleSafeStyle">
			<watermark-overlay />
			<view class="gf-topbar">
				<view class="gf-back" @click="goBack">‹</view>
				<view class="gf-topbar-mid">
					<text class="gf-title">{{ meta.name }}填写</text>
					<text class="gf-subtitle">{{ periodText }}</text>
				</view>
				<view class="topbar-holder"></view>
			</view>

			<!-- 填写进度 / 最近保存时间：长表单全程可见 -->
			<view v-if="!locked" class="form-progress">
				<view class="fp-bar"><i :style="{ width: progressPercent + '%' }"></i></view>
				<text class="fp-text">必填进度 {{ progressDone }}/{{ progressTotal }} · {{ savedText }}</text>
			</view>

			<scroll-view scroll-y class="gf-scroll">
				<view class="gf-pad">
					<!-- 状态提示 -->
					<view v-if="locked" class="gf-notice ink">
						<text class="gf-notice-main">该{{ meta.name }}已于 {{ submittedAt || '—' }}
							正式提交，已锁定不可修改。如需修改请联系主管退回。</text>
					</view>
					<view v-if="!locked && returnReason" class="gf-notice red">
						<text class="gf-notice-main">主管退回原因：{{ returnReason }}，请修改后重新提交。</text>
					</view>
					<view v-if="!locked && localRestored" class="gf-notice">
						<text class="gf-notice-main">已恢复上次未提交的本地草稿。</text>
					</view>

					<!-- 基本信息 -->
					<view class="gf-card" :class="{ locked }">
						<view class="gf-card-title">
							<text>基本信息</text>
							<text class="gf-card-title-sub">{{ meta.name }}</text>
						</view>
						<view class="gf-field">
							<text class="gf-label">
								<text class="gf-req">*</text>{{ isPeriod ? (isWeek ? '周期（周）' : '周期（月）') : '日期' }}
							</text>
							<picker v-if="!locked && !isMonthly" mode="date" :value="form.date" @change="onDateChange">
								<view class="pick-row">
									<text class="pick-v">{{ form.date || (isWeek ? '选择周' : '选择日期') }}</text>
									<text class="pick-arrow">›</text>
								</view>
							</picker>
							<picker v-else-if="!locked && isMonthly" mode="date" fields="month" :value="monthValue"
								@change="onDateChange">
								<view class="pick-row">
									<text class="pick-v">{{ monthValue || '选择月' }}</text>
									<text class="pick-arrow">›</text>
								</view>
							</picker>
							<view v-else class="pick-row disabled">
								<text class="pick-v">{{ isMonthly ? monthValue : form.date }}</text>
							</view>
							<text v-if="isPeriod" class="period-hint">{{ periodText }}</text>
						</view>
						<view class="grid2">
							<view class="gf-field">
								<text class="gf-label">姓名</text>
								<input class="gf-input" v-model="form.name" :disabled="locked" placeholder="姓名" />
							</view>
							<view class="gf-field">
								<text class="gf-label">组别</text>
								<picker mode="selector" :range="deptOptions" range-key="name" :value="deptIndex"
									:disabled="locked" @change="onTeamChange">
									<view class="gf-input pick-view" :class="{ locked }">{{ teamLabel }}</view>
								</picker>
							</view>
						</view>
						<view v-if="canChangeTemplate" class="tpl-switch" @click="changeTemplate">更换汇报模板 ›</view>
					</view>

					<!-- ==================== 日报 ==================== -->
					<template v-if="isAnchorFull">
						<!-- 一、分场数据 -->
						<view class="gf-card" :class="{ locked }">
							<view class="gf-card-title">
								<text>一、分场数据</text>
								<text v-if="!locked" class="card-act" @click="addSession">+ 增加场次</text>
							</view>
							<view v-for="(s, i) in form.sessions" :key="i" class="sess">
								<view class="sess-head">
									<text class="sess-title">场次 {{ i + 1 }}</text>
									<text v-if="!locked && form.sessions.length > 1" class="sess-del"
										@click="removeSession(i)">删除</text>
								</view>
								<view class="grid2">
									<view class="gf-field">
										<text class="gf-label">账号</text>
										<input class="gf-input" v-model="s.account" :disabled="locked"
											placeholder="直播账号" />
									</view>
									<view class="gf-field">
										<text class="gf-label">场次</text>
										<input class="gf-input" v-model="s.time" :disabled="locked"
											placeholder="6:25-9:20" />
									</view>
								</view>
								<view class="gf-field">
									<text class="gf-label">平台</text>
									<view class="gf-chips">
										<view v-for="p in platformOptions" :key="p" class="gf-chip"
											:class="{ on: s.platform === p, disabled: locked }"
											@click="toggleSession(s, 'platform', p)">{{ p }}</view>
									</view>
								</view>
								<view class="gf-field">
									<text class="gf-label">是否带货</text>
									<view class="gf-chips">
										<view v-for="x in salesOptions" :key="x" class="gf-chip"
											:class="{ on: s.sales === x, disabled: locked }"
											@click="toggleSession(s, 'sales', x)">{{ x }}</view>
									</view>
								</view>
								<view class="grid3">
									<view class="gf-field">
										<text class="gf-label">上播场观</text>
										<input class="gf-input" type="number" v-model="s.openView" :disabled="locked"
											placeholder="0" />
									</view>
									<view class="gf-field">
										<text class="gf-label">下播场观</text>
										<input class="gf-input" type="number" v-model="s.closeView" :disabled="locked"
											placeholder="0" />
									</view>
									<view class="gf-field">
										<text class="gf-label">下播在线人数</text>
										<input class="gf-input" type="number" v-model="s.onlineEnd" :disabled="locked"
											placeholder="0" />
									</view>
									<view class="gf-field">
										<text class="gf-label">GMV(元)</text>
										<input class="gf-input" type="number" v-model="s.gmv" :disabled="locked"
											placeholder="0" />
									</view>
									<view class="gf-field">
										<text class="gf-label">单量</text>
										<input class="gf-input" type="number" v-model="s.orders" :disabled="locked"
											placeholder="0" />
									</view>
									<view class="gf-field">
										<text class="gf-label">转化率（自动）</text>
										<view class="calc-box">
											<text class="calc-v">{{ sessionConv(s) || '—' }}</text>
										</view>
									</view>
								</view>
							</view>
						</view>

						<!-- 二、目标达成 -->
						<view class="gf-card" :class="{ locked }">
							<view class="gf-card-title"><text>二、目标达成</text></view>
							<view class="sub-label">当日</view>
							<view class="grid3">
								<view class="gf-field">
									<text class="gf-label">目标单数</text>
									<input class="gf-input" type="number" v-model="form.dayTargetOrders"
										:disabled="locked" placeholder="0" />
								</view>
								<view class="gf-field">
									<text class="gf-label">完成单数</text>
									<input class="gf-input" type="number" v-model="form.dayDoneOrders"
										:disabled="locked" placeholder="0" />
								</view>
								<view class="gf-field">
									<text class="gf-label">单数达成率</text>
									<view class="calc-box">
										<text
											class="calc-v">{{ rate(form.dayDoneOrders, form.dayTargetOrders) || '—' }}</text>
									</view>
								</view>
								<view class="gf-field">
									<text class="gf-label">目标GMV</text>
									<input class="gf-input" type="number" v-model="form.dayTargetGmv" :disabled="locked"
										placeholder="0" />
								</view>
								<view class="gf-field">
									<text class="gf-label">完成GMV</text>
									<input class="gf-input" type="number" v-model="form.dayDoneGmv" :disabled="locked"
										placeholder="0" />
								</view>
								<view class="gf-field">
									<text class="gf-label">GMV达成率</text>
									<view class="calc-box">
										<text
											class="calc-v">{{ rate(form.dayDoneGmv, form.dayTargetGmv) || '—' }}</text>
									</view>
								</view>
							</view>
							<view class="sub-label">月度</view>
							<view class="grid3">
								<view class="gf-field">
									<text class="gf-label">目标单数</text>
									<input class="gf-input" type="number" v-model="form.monthTargetOrders"
										:disabled="locked" placeholder="0" />
								</view>
								<view class="gf-field">
									<text class="gf-label">完成单数</text>
									<input class="gf-input" type="number" v-model="form.monthDoneOrders"
										:disabled="locked" placeholder="0" />
								</view>
								<view class="gf-field">
									<text class="gf-label">单数达成率</text>
									<view class="calc-box">
										<text
											class="calc-v">{{ rate(form.monthDoneOrders, form.monthTargetOrders) || '—' }}</text>
									</view>
								</view>
								<view class="gf-field">
									<text class="gf-label">目标GMV(万)</text>
									<input class="gf-input" type="number" v-model="form.monthTargetGmv"
										:disabled="locked" placeholder="0" />
								</view>
								<view class="gf-field">
									<text class="gf-label">完成GMV</text>
									<input class="gf-input" type="number" v-model="form.monthDoneGmv" :disabled="locked"
										placeholder="0" />
								</view>
								<view class="gf-field">
									<text class="gf-label">GMV达成率</text>
									<view class="calc-box">
										<text
											class="calc-v">{{ rate(form.monthDoneGmv, form.monthTargetGmv) || '—' }}</text>
									</view>
								</view>
							</view>
						</view>

						<!-- 合规自检 -->
						<view class="gf-card" :class="{ locked }">
							<view class="gf-card-title"><text>合规自检</text></view>
							<view class="gf-field">
								<text class="gf-label">有无极限词 / 导语 / 违规提醒</text>
								<view class="gf-chips">
									<view v-for="c in complianceOptions" :key="c" class="gf-chip"
										:class="{ on: form.compliance === c, disabled: locked }"
										@click="toggleCompliance(c)">{{ c }}</view>
								</view>
							</view>
							<view class="gf-field">
								<text class="gf-label">说明</text>
								<input class="gf-input" v-model="form.complianceNote" :disabled="locked"
									placeholder="如有违规提醒，请填写具体情况" />
							</view>
						</view>

						<!-- 三、四、五、复盘与计划 -->
						<view class="gf-card" :class="{ locked }">
							<view class="gf-card-title"><text>复盘与计划</text></view>
							<view class="gf-field">
								<text class="gf-label">三、今日工作总结</text>
								<textarea class="gf-textarea ta-tall" v-model="form.summary" :disabled="locked"
									:maxlength="2000" placeholder="直播过程遇到的问题总结" />
							</view>
							<view class="gf-field">
								<text class="gf-label">四、明日工作计划</text>
								<textarea class="gf-textarea ta-tall" v-model="form.plan" :disabled="locked"
									:maxlength="2000" placeholder="明天需要提升哪方面，或者单目标" />
							</view>
							<view class="gf-field">
								<text class="gf-label">五、亮点话术记录</text>
								<textarea class="gf-textarea ta-tall" v-model="form.highlights" :disabled="locked"
									:maxlength="2000" placeholder="自己直播过程中产生，或者从其它直播间学习的亮点话术" />
							</view>
						</view>

						<!-- 下播检查 -->
						<view class="gf-card" :class="{ locked }">
							<view class="gf-card-title"><text>下播检查</text></view>
							<view class="gf-field">
								<text class="gf-label">下播设备检查</text>
								<input class="gf-input" v-model="form.deviceCheck" :disabled="locked"
									placeholder="如：已完成（已关设备，空调，物料归位）" />
							</view>
							<view class="gf-field">
								<text class="gf-label">组长复核</text>
								<input class="gf-input" v-model="form.leaderReview" :disabled="locked"
									placeholder="组长复核意见（选填）" />
							</view>
						</view>
					</template>

					<!-- ==================== 简洁日报 ==================== -->
					<template v-else-if="isSimple">
						<view class="gf-card" :class="{ locked }">
							<view class="gf-card-title"><text>日报内容</text><text class="gf-card-title-sub">简洁日报</text>
							</view>
							<view class="gf-field">
								<text class="gf-label"><text class="gf-req">*</text>今日工作总结/收获</text>
								<textarea class="gf-textarea ta-tall" v-model="form.summary" :disabled="locked"
									:maxlength="2000" placeholder="今日完成了什么、结果如何、有什么收获或复盘" />
							</view>
							<view class="gf-field">
								<text class="gf-label"><text class="gf-req">*</text>明日工作计划</text>
								<textarea class="gf-textarea ta-tall" v-model="form.plan" :disabled="locked"
									:maxlength="2000" placeholder="明天计划推进的事项与目标" />
							</view>
							<view class="gf-field">
								<text class="gf-label">需要的支持</text>
								<textarea class="gf-textarea" v-model="form.support" :disabled="locked"
									:maxlength="2000" placeholder="需要哪些资源/协同/支持，没有可填“无”" />
							</view>
							<view class="gf-field">
								<text class="gf-label">其他</text>
								<textarea class="gf-textarea" v-model="form.other" :disabled="locked" :maxlength="1000"
									placeholder="其他需要补充说明的内容（选填）" />
							</view>
						</view>
					</template>

					<!-- ==================== 周报 / 月报 ==================== -->
					<template v-else>
						<view class="gf-card" :class="{ locked }">
							<view class="gf-card-title"><text>{{ scopeWord }}总结与计划</text><text
									class="gf-card-title-sub">{{ meta.name }}</text></view>
							<view class="gf-field">
								<text class="gf-label"><text class="gf-req">*</text>{{ scopeWord }}工作总结/收获</text>
								<textarea class="gf-textarea ta-tall" v-model="form.summary" :disabled="locked"
									:maxlength="2000" :placeholder="scopeWord + '完成了什么、结果如何、有什么收获或复盘'" />
							</view>
							<view class="gf-field">
								<text class="gf-label">{{ scopeWord }}目标达成</text>
								<textarea class="gf-textarea" v-model="form.goalAchievement" :disabled="locked"
									:maxlength="2000" :placeholder="scopeWord + '目标完成情况（数据/结果）'" />
							</view>
							<view class="sub-divider">{{ nextWord }}计划</view>
							<view class="gf-field">
								<text class="gf-label"><text class="gf-req">*</text>{{ nextWord }}工作计划</text>
								<textarea class="gf-textarea ta-tall" v-model="form.plan" :disabled="locked"
									:maxlength="2000" :placeholder="nextWord + '计划推进的事项与目标'" />
							</view>
							<view class="gf-field">
								<text class="gf-label">{{ nextWord }}重点</text>
								<textarea class="gf-textarea" v-model="form.nextFocus" :disabled="locked"
									:maxlength="2000" :placeholder="nextWord + '需要重点突破/关注的事项'" />
							</view>
							<view class="gf-field">
								<text class="gf-label">需要的支持</text>
								<textarea class="gf-textarea" v-model="form.support" :disabled="locked"
									:maxlength="2000" placeholder="需要哪些资源/协同/支持，没有可填“无”" />
							</view>
						</view>
					</template>

					<!-- 附件（四模板共用） -->
					<view class="gf-card" :class="{ locked }">
						<view class="gf-card-title">
							<text>附件</text>
							<text class="gf-card-title-sub">选填</text>
						</view>
						<daily-attachment v-model="form.attachments" :locked="locked" />
					</view>

					<text v-if="!locked" class="gf-hint gf-hint-c">可先「保存草稿」后继续编辑；「正式提交」后将锁定。</text>
					<text v-else class="gf-hint gf-hint-c">已提交的汇报不可修改，如需修改请联系主管退回。</text>
				</view>
			</scroll-view>

			<view class="gf-foot">
				<template v-if="!locked">
					<view class="gf-btn gf-btn-ghost" :class="{ disabled: saving || submitting }" @click="onReset">重置
					</view>
					<view class="gf-btn gf-btn-ghost" :class="{ disabled: saving || submitting }" @click="onSaveDraft">
						{{ saving ? '保存中…' : '保存草稿' }}
					</view>
					<view class="gf-btn gf-btn-primary" :class="{ disabled: saving || submitting }" @click="onSubmit">
						{{ submitting ? '提交中…' : '正式提交' }}
					</view>
				</template>
				<view v-else class="gf-btn gf-btn-ghost disabled">已提交（不可修改）</view>
			</view>
		</view>
	</page-shell>
</template>

<script>
	import {
		getMyDailyReport,
		saveDailyDraft,
		submitDailyReport,
		getDailyReportDeptOptions
	} from '@/api/dailyReport'
	import {
		getAnchorUserinfo
	} from '@/api/index'
	import {
		isTemplateKey,
		getTemplateMeta,
		createDefaultForm,
		applyRemoteData,
		buildSnapshot,
		validateReport,
		periodDefaultDate,
		formatReportPeriod,
		toSunday,
		toMonthEnd,
		newSession,
		achieveRate,
		sessionConv
	} from '@/utils/daily-report'
	import {
		goBack
	} from '@/utils/nav'

	export default {
		data() {
			return {
				tplKey: '',
				form: createDefaultForm('anchor_full'),
				activeDate: '',
				reportId: 0,
				locked: false,
				submittedAt: '',
				returnReason: '',
				hasRemoteRecord: false,
				localRestored: false,
				loading: false,
				saving: false,
				submitting: false,
				lastSavedAt: 0,
				deptOptions: [{
					id: 0,
					name: '未分组'
				}],
				platformOptions: ['视频号', '抖音', '小红书', '快手'],
				salesOptions: ['带货', '不带货'],
				complianceOptions: ['无', '有']
			}
		},
		computed: {
			meta() {
				return getTemplateMeta(this.tplKey)
			},
			isAnchorFull() {
				return this.tplKey === 'anchor_full'
			},
			isSimple() {
				return this.tplKey === 'simple'
			},
			isWeek() {
				return this.tplKey === 'weekly'
			},
			isMonthly() {
				return this.tplKey === 'monthly'
			},
			isPeriod() {
				return this.isWeek || this.isMonthly
			},
			scopeWord() {
				return this.isWeek ? '本周' : '本月'
			},
			nextWord() {
				return this.isWeek ? '下周' : '下月'
			},
			monthValue() {
				return String(this.form.date || '').slice(0, 7)
			},
			periodText() {
				if (this.isWeek) return '本周：' + formatReportPeriod('weekly', this.form.date)
				if (this.isMonthly) return '本月：' + this.monthValue
				return this.meta.name + ' · 可保存草稿或正式提交'
			},
			canChangeTemplate() {
				return !this.locked && !this.hasRemoteRecord
			},
			deptIndex() {
				const id = Number(this.form.team) || 0
				const i = this.deptOptions.findIndex((d) => Number(d.id) === id)
				return i >= 0 ? i : 0
			},
			teamLabel() {
				const hit = this.deptOptions.find((d) => Number(d.id) === (Number(this.form.team) || 0))
				return hit ? hit.name : (this.form.team_name || '未分组')
			},
			/** 必填项清单：用于顶部进度条，给长表单持续反馈 */
			progressItems() {
				const f = this.form || {}
				const filled = (v) => String(v === undefined || v === null ? '' : v).trim() !== ''
				const items = [filled(f.date)]
				if (this.isSimple) {
					items.push(filled(f.summary), filled(f.plan))
				} else if (this.isPeriod) {
					items.push(filled(f.summary), filled(f.goalAchievement), filled(f.plan), filled(f.nextFocus))
				} else {
					items.push(filled(f.name), Number(f.team) > 0)
					const s0 = (f.sessions && f.sessions[0]) || {}
					items.push(filled(s0.account), filled(s0.time))
				}
				return items
			},
			progressTotal() {
				return this.progressItems.length
			},
			progressDone() {
				return this.progressItems.filter(Boolean).length
			},
			progressPercent() {
				if (!this.progressTotal) return 0
				return Math.round((this.progressDone / this.progressTotal) * 100)
			},
			savedText() {
				if (!this.lastSavedAt) return '尚未保存'
				const d = new Date(this.lastSavedAt)
				const p = (n) => (n < 10 ? '0' + n : '' + n)
				return '上次保存 ' + p(d.getHours()) + ':' + p(d.getMinutes())
			}
		},
		onLoad(q) {
			this.loadDeptOptions().finally(() => {
				this._applyLoad(q)
			})
		},
		methods: {
			async loadDeptOptions() {
				try {
					const d = await getDailyReportDeptOptions()
					const list = (d && Array.isArray(d.list)) ? d.list : []
					if (list.length) {
						this.deptOptions = list.map((x) => ({
							id: Number(x.id) || 0,
							name: String(x.name || '')
						}))
					}
				} catch (e) {
					// 拉取失败保留默认「未分组」，不阻断填写
				}
			},
			/** team 统一规范为数字部门ID：兼容旧草稿中的文本组别（按部门名匹配，匹配不到置0） */
			normalizeTeam(v) {
				if (typeof v === 'number') return v >= 0 ? v : 0
				const s = String(v === undefined || v === null ? '' : v).trim()
				if (!s) return 0
				if (/^\d+$/.test(s)) return Number(s)
				const hit = this.deptOptions.find((d) => d.name === s)
				return hit ? Number(hit.id) : 0
			},
			onTeamChange(e) {
				if (this.locked) return
				const idx = Number(e && e.detail ? e.detail.value : 0) || 0
				const hit = this.deptOptions[idx] || this.deptOptions[0]
				this.form.team = Number(hit.id) || 0
				this.form.team_name = hit.name
			},
			_applyLoad(q) {
				const tpl = q && q.template ? String(q.template) : ''
				if (!isTemplateKey(tpl)) {
					uni.redirectTo({
						url: '/pages/anchor-daily-report/index'
					})
					return
				}
				this.tplKey = tpl
				this.form = createDefaultForm(tpl)
				const rawDate = q && q.date ? String(q.date).slice(0, 10) : ''
				const startDate = this.normDate(rawDate || periodDefaultDate(tpl))
				this.form.date = startDate
				this.activeDate = startDate
				this.init(rawDate ? startDate : '')
			},
			sessionConv,
			rate: achieveRate,
			goBack() {
				goBack('/pages/anchor-daily-report/index')
			},
			normDate(s) {
				if (!s) return periodDefaultDate(this.tplKey)
				const str = String(s).slice(0, 10)
				if (this.tplKey === 'weekly') return toSunday(str)
				if (this.tplKey === 'monthly') return toMonthEnd(str)
				return str
			},
			resetRemoteState() {
				this.reportId = 0
				this.submittedAt = ''
				this.returnReason = ''
				this.locked = false
				this.hasRemoteRecord = false
			},

			// ============ 本地草稿 ============
			draftKey() {
				return 'gf_anchor_daily_report_draft:' + this.tplKey
			},
			persistLocalDraft() {
				if (!this.tplKey) return
				const savedAt = Date.now()
				try {
					uni.setStorageSync(this.draftKey(), JSON.stringify({
						template_key: this.tplKey,
						saved_at: savedAt,
						data: JSON.parse(JSON.stringify(this.form))
					}))
					this.lastSavedAt = savedAt
				} catch (e) {}
			},
			readLocalDraft(key) {
				try {
					const raw = uni.getStorageSync('gf_anchor_daily_report_draft:' + key)
					if (!raw) return null
					const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
					if (!parsed || typeof parsed !== 'object') return null
					if (parsed.template_key === key && parsed.data && typeof parsed.data === 'object') {
						if (parsed.saved_at) this.lastSavedAt = Number(parsed.saved_at) || 0
						return parsed.data
					}
					if (parsed.date) return parsed
				} catch (e) {}
				return null
			},
			clearLocalDraft() {
				try {
					uni.removeStorageSync(this.draftKey())
				} catch (e) {}
			},

			// ============ 初始化 / 远端状态 ============
			async init(fixedDate) {
				this.loading = true
				try {
					const state = await this.loadRemoteDay(fixedDate || this.activeDate, false)
					if (state === 'found' || state === 'error') return
					if (!fixedDate) {
						const draft = this.readLocalDraft(this.tplKey)
						if (draft) {
							const fresh = createDefaultForm(this.tplKey)
							fresh.date = this.activeDate
							Object.assign(this.form, fresh)
							applyRemoteData(this.tplKey, this.form, draft)
							this.form.team = this.normalizeTeam(this.form.team)
							this.form.date = this.normDate(this.form.date || this.activeDate)
							this.activeDate = this.form.date
							this.localRestored = true
							return
						}
					}
					this.prefillName()
				} finally {
					this.loading = false
				}
			},
			/**
			 * 查询某期间 + 当前模板是否已有汇报；
			 * 找到 → 回填并同步锁定 / 退回状态；未找到 → 清空远端状态。
			 * @returns {'found'|'none'|'error'}
			 */
			async loadRemoteDay(date, notify) {
				const key = this.tplKey
				const anchor = this.normDate(date)
				try {
					const d = await getMyDailyReport({
						report_date: anchor,
						template_key: key
					})
					if (!d || !d.exists) {
						this.resetRemoteState()
						return 'none'
					}
					const fresh = createDefaultForm(key)
					fresh.date = anchor
					Object.assign(this.form, fresh)
					applyRemoteData(key, this.form, d.data || {})
					if (key === 'simple' && d.other) this.form.other = d.other
					this.form.team = this.normalizeTeam(d.team !== undefined ? d.team : this.form.team)
					this.form.team_name = d.team_name || ''
					this.form.date = this.normDate(this.form.date || anchor)
					this.activeDate = this.form.date || anchor
					this.reportId = Number(d.id || 0)
					this.submittedAt = d.submit_at || ''
					this.returnReason = d.return_reason || ''
					this.locked = !!d.locked
					this.hasRemoteRecord = true
					this.localRestored = false
					if (notify) {
						uni.showToast({
							title: '已载入该期间的' + getTemplateMeta(key).name,
							icon: 'none'
						})
					}
					return 'found'
				} catch (e) {
					return 'error'
				}
			},
			async prefillName() {
				if (this.form.name) return
				try {
					const info = await getAnchorUserinfo()
					if (info && !this.form.name) {
						this.form.name = info.nickname || info.name || info.username || ''
					}
				} catch (e) {}
			},

			// ============ 期间切换 ============
			onDateChange(e) {
				if (this.locked) return
				const v = e && e.detail ? e.detail.value : ''
				this.applyDateChange(v)
			},
			async applyDateChange(raw) {
				if (this.locked || this.loading) return
				const next = this.normDate(raw)
				if (!next) return
				if (next === this.activeDate) {
					this.form.date = next
					return
				}
				const prevDate = this.activeDate
				this.form.date = next
				this.loading = true
				try {
					const state = await this.loadRemoteDay(next, false)
					if (state === 'none') {
						const fresh = createDefaultForm(this.tplKey)
						fresh.date = next
						this.form = fresh
						this.activeDate = next
						this.localRestored = false
						this.prefillName()
						uni.showToast({
							title: '该期间暂无记录，可开始填写',
							icon: 'none'
						})
					} else if (state === 'found') {
						uni.showToast({
							title: '已载入该期间的' + getTemplateMeta(this.tplKey).name,
							icon: 'none'
						})
					} else {
						this.form.date = prevDate
					}
				} finally {
					this.loading = false
				}
			},

			// ============ 主播日报交互 ============
			addSession() {
				if (this.locked) return
				this.form.sessions.push(newSession())
			},
			removeSession(i) {
				if (this.locked) return
				if (this.form.sessions.length <= 1) return
				this.form.sessions.splice(i, 1)
			},
			toggleSession(s, field, val) {
				if (this.locked) return
				s[field] = s[field] === val ? '' : val
			},
			toggleCompliance(val) {
				if (this.locked) return
				this.form.compliance = this.form.compliance === val ? '' : val
			},

			// ============ 模板切换 ============
			changeTemplate() {
				if (this.locked) return
				uni.showModal({
					title: '更换汇报模板？',
					content: '将返回模板选择页，当前内容会暂存为本地草稿。',
					confirmText: '去更换',
					cancelText: '继续填写',
					success: (res) => {
						if (!res.confirm) return
						this.persistLocalDraft()
						uni.redirectTo({
							url: '/pages/anchor-daily-report/index'
						})
					}
				})
			},

			// ============ 保存 / 提交 / 重置 ============
			buildPayload() {
				const key = this.tplKey
				const date = this.form.date || periodDefaultDate(key)
				const snapshot = buildSnapshot(key, this.form)
				return {
					report_date: date,
					template_key: key,
					name: this.form.name || '',
					team: Number(this.form.team) || 0,
					other: this.isSimple ? (this.form.other || '') : '',
					data_json: JSON.stringify(snapshot)
				}
			},
			async onSaveDraft() {
				if (this.locked || this.saving || this.submitting) return
				this.persistLocalDraft()
				this.saving = true
				try {
					await saveDailyDraft(this.buildPayload())
					this.hasRemoteRecord = true
					this.localRestored = false
					this.lastSavedAt = Date.now()
					uni.showToast({
						title: '草稿已保存 ' + this.savedText.replace('上次保存 ', ''),
						icon: 'success'
					})
				} catch (e) {
					uni.showToast({
						title: '已暂存本机 ' + this.savedText.replace('上次保存 ', '') + '，后端未同步',
						icon: 'none'
					})
				} finally {
					this.saving = false
				}
			},
			onSubmit() {
				if (this.locked || this.saving || this.submitting) {
					uni.showToast({
						title: "哎呀 稍等一下 "
					})
					return
				}

				const err = validateReport(this.tplKey, this.form)
				if (err) {
					// 长表单校验失败给出明确弹窗，并引导回到未完成处，避免只闪一下 toast
					uni.showModal({
						title: '还有必填项未完成',
						content: err + '\n当前必填进度 ' + this.progressDone + '/' + this.progressTotal + '，请补充后再提交。',
						showCancel: false,
						confirmText: '去补充'
					})
					return
				}
				const periodLine = this.isPeriod ? '期间：' + (this.isWeek ? formatReportPeriod('weekly', this.form.date) :
					this.monthValue) : '日期：' + (this.form.date || '')
				const attachCount = (this.form && this.form.attachments && this.form.attachments.length) || 0
				const content = [
					'模板：' + this.meta.name,
					periodLine,
					'必填完成度：' + this.progressDone + '/' + this.progressTotal + '（' + this.progressPercent + '%）' + (
						attachCount ? ' · 附件 ' + attachCount + ' 个' : ''),
					'',
					'提交后将锁定，不能再修改或重复提交；如需修改需主管退回。'
				].join('\n')
				console.log("aaaaaaa");
				uni.showModal({
					title: '确认正式提交？',
					content,
					confirmText: '确认提交',
					cancelText: '再次检查',
					success: (res) => {
						if (res.confirm) this.doSubmit()
					},
					fail: (fail) => {
						console.warn(fail);
						uni.showToast({
							title: "" + fail.String
						})
					}
				})
			},
			async doSubmit() {
				this.submitting = true
				try {
					const d = await submitDailyReport(this.buildPayload())
					this.locked = true
					this.hasRemoteRecord = true
					this.localRestored = false
					this.submittedAt = (d && d.submit_at) || ''
					this.returnReason = ''
					this.clearLocalDraft()
					uni.showToast({
						title: '已正式提交',
						icon: 'success'
					})
				} catch (e) {
					/* 失败提示已由 request 层统一 toast */
				} finally {
					this.submitting = false
				}
			},
			onReset() {
				if (this.locked || this.saving || this.submitting) return
				uni.showModal({
					title: '确认重置？',
					content: '将清空当前填写内容并恢复默认表单（本地草稿也会清除）。',
					confirmText: '确认重置',
					cancelText: '取消',
					success: (res) => {
						if (!res.confirm) return
						const key = this.tplKey
						const fresh = createDefaultForm(key)
						this.form = fresh
						this.returnReason = ''
						this.localRestored = false
						this.activeDate = this.form.date || periodDefaultDate(key)
						this.clearLocalDraft()
						this.prefillName()
						uni.showToast({
							title: '已重置',
							icon: 'none'
						})
					}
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

	/* 顶部必填进度条 */
	.form-progress {
		display: flex;
		align-items: center;
		gap: 14rpx;
		padding: 10rpx 28rpx;
		background: #fffdf7;
		border-bottom: 1rpx solid $gf-line-soft;
	}

	.fp-bar {
		flex: 1;
		height: 8rpx;
		border-radius: 999rpx;
		background: rgba(58, 74, 82, 0.1);
		overflow: hidden;

		i {
			display: block;
			height: 100%;
			background: linear-gradient(90deg, $gf-gold 0%, $gf-cinnabar 100%);
			border-radius: 999rpx;
			transition: width 0.2s ease;
		}
	}

	.fp-text {
		font-size: 20rpx;
		color: $gf-ink-3;
		white-space: nowrap;
	}

	.pick-view {
		display: flex;
		align-items: center;
		justify-content: space-between;
		line-height: 1.4;

		&.locked {
			opacity: 0.65;
		}

		&::after {
			content: '▾';
			font-size: 22rpx;
			color: $gf-ink-3;
		}
	}

	.topbar-holder {
		width: 64rpx;
	}

	.gf-card.locked {
		opacity: 0.92;
	}

	/* 选择器行 */
	.pick-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 84rpx;
		padding: 0 20rpx;
		border-radius: 10rpx;
		border: 1rpx solid $gf-line-soft;
		background: #fffdf7;
		box-sizing: border-box;
	}

	.pick-row.disabled {
		opacity: 0.7;
	}

	.pick-v {
		font-size: 26rpx;
		color: $gf-ink;
	}

	.pick-arrow {
		font-size: 30rpx;
		color: $gf-ink-3;
	}

	.period-hint {
		display: block;
		margin-top: 8rpx;
		font-size: 21rpx;
		color: $gf-cinnabar;
		letter-spacing: 1rpx;
	}

	.tpl-switch {
		margin-top: 6rpx;
		text-align: right;
		font-size: 22rpx;
		color: $gf-indigo;
		letter-spacing: 1rpx;
	}

	/* 栅格 */
	.grid2 {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		column-gap: 16rpx;
	}

	.grid3 {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		column-gap: 12rpx;
	}

	.grid2 .gf-field,
	.grid3 .gf-field {
		margin-bottom: 20rpx;
	}

	.grid2 .gf-input,
	.grid3 .gf-input {
		padding: 0 14rpx;
		font-size: 24rpx;
	}

	.grid3 .gf-label {
		font-size: 21rpx;
	}

	/* 自动计算项 */
	.calc-box {
		display: flex;
		align-items: center;
		height: 84rpx;
		padding: 0 14rpx;
		border-radius: 10rpx;
		border: 1rpx dashed $gf-line-soft;
		background: rgba(201, 162, 75, 0.08);
		box-sizing: border-box;
	}

	.calc-v {
		font-size: 24rpx;
		font-weight: 700;
		color: #8a6a1f;
		white-space: nowrap;
	}

	/* 卡片小操作 */
	.card-act {
		font-size: 22rpx;
		font-weight: 600;
		color: $gf-cinnabar;
		padding: 4rpx 6rpx;
	}

	.sub-label {
		font-size: 22rpx;
		font-weight: 700;
		color: $gf-ink-2;
		letter-spacing: 2rpx;
		margin: 2rpx 0 14rpx;
		padding-left: 12rpx;
		border-left: 6rpx solid $gf-gold;
		line-height: 1.2;
	}

	.sub-divider {
		display: flex;
		align-items: center;
		gap: 14rpx;
		margin: 8rpx 0 18rpx;
		font-size: 23rpx;
		font-weight: 700;
		color: $gf-ink-2;
		letter-spacing: 2rpx;
	}

	.sub-divider::before,
	.sub-divider::after {
		content: '';
		flex: 1;
		height: 1rpx;
		background: $gf-line-soft;
	}

	/* 分场卡片 */
	.sess {
		padding: 18rpx 16rpx 2rpx;
		margin-bottom: 18rpx;
		border-radius: 12rpx;
		border: 1rpx solid $gf-line-soft;
		background: rgba(255, 253, 247, 0.7);
	}

	.sess:last-child {
		margin-bottom: 0;
	}

	.sess-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 14rpx;
	}

	.sess-title {
		font-family: 'STKaiti', 'Kaiti SC', 'KaiTi', '楷体', serif;
		font-size: 26rpx;
		font-weight: 700;
		color: $gf-ink;
		letter-spacing: 1rpx;
	}

	.sess-del {
		font-size: 22rpx;
		color: $gf-cinnabar;
		padding: 4rpx 8rpx;
	}

	.ta-tall {
		min-height: 220rpx;
	}
</style>
