<template>
	<!-- 全屏平铺 : 仅登录后显示。
	     - 用 view + text 平铺(小程序 canvas 无法跨端 fixed 覆盖, text 最稳)
	     - pointer-events:none 不挡交互; 反色/提对比度后水印浮现 -->
	<view v-if="visible" class="__watermark_overlay__" :style="{ zIndex: 99999 }">
		<view
			v-for="(cell, ci) in cells"
			:key="ci"
			class="__wm_cell__"
			:style="{
				left: cell.x + 'px',
				top: cell.y + 'px',
				width: cell.width + 'px',
				transform: 'rotate(' + angle + 'deg)'
			}"
		>
			<!-- 第一遍: 黑微透明 -->
			<text
				class="__wm_line__ __wm_dark__"
				:style="{ opacity: darkOpacity, fontSize: fontSize + 'px', lineHeight: lineHeight + 'px' }"
			>{{ cell.text }}</text>
			<!-- 第二遍: 白微透明, 右下微偏 1px -->
			<text
				class="__wm_line__ __wm_light__"
				:style="{
					opacity: lightOpacity,
					fontSize: fontSize + 'px',
					lineHeight: lineHeight + 'px',
					left: offset + 'px',
					top: offset + 'px'
				}"
			>{{ cell.text }}</text>
		</view>
	</view>
</template>

<script>
	/**
	 * (uni 端): 与 dyvue 端 watermark-overlay 同原理
	 *   黑色极微透明 + 白色极微透明各画一遍, 位置微偏 1px
	 *   肉眼几乎不可见, 截图后反色/调高对比度立刻浮现
	 *
	 * 跨端适配:
	 *   - H5: uni.getSystemInfoSync / uni.getLocation / 后端 clientMeta
	 *   - 小程序: 定位需 manifest 配 geolocation 权限; 拒绝则水印显示"未授权"
	 *   - 无 MutationObserver: 改为 visible + 定时器/onShow 重绘(组件内字段驱动更新)
	 *
	 * 字段: 昵称/UID/会话标识、IP、经纬度、时间、来源域名+页面路由、设备指纹、屏幕/TZ
	 */
	import { get } from '@/utils/request'
	import { isLogged, getValidSession } from '@/utils/auth'

	// ===== 配置(与 Web 端保持一致) =====
	const MARK_WIDTH = 300;       // 单块宽(px), 小屏略收窄
	const MARK_HEIGHT = 170;      // 单块高(px)
	const ANGLE = -22;
	const DARK_OPACITY = 0.012;
	const LIGHT_OPACITY = 0.012;
	const OFFSET = 1;
	const FONT_SIZE = 11;         // 小程序上 13px 太宽, 收一点
	const LINE_HEIGHT = 16;

	function pad(n) { return String(n).padStart(2, '0') }
	function nowText() {
		const d = new Date();
		return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
			`${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
	}

	export default {
		name: 'WatermarkOverlay',
		data() {
			return {
				visible: false,
				angle: ANGLE,
				darkOpacity: DARK_OPACITY,
				lightOpacity: LIGHT_OPACITY,
				offset: OFFSET,
				fontSize: FONT_SIZE,
				lineHeight: LINE_HEIGHT,
				cells: [],
				now: '',
				clientIp: '-',
				geoText: '经纬度: ...',
				sessionTag: Math.random().toString(36).slice(2, 8).toUpperCase(),
				sysInfo: {},
				vw: 0,
				vh: 0,
				timer: null
			};
		},
		computed: {
			markLines() {
				const s = getValidSession() || {};
				const uid = s.uid || uni.getStorageSync('uid') || '-';
				let name = '未登录';
				try {
					const prof = uni.getStorageSync('student_profile') || {};
					name = prof.nickname || prof.name || uni.getStorageSync('nickname') ||
						(s.role === 'student' ? '学员' : '管理员');
				} catch (e) {}
				const si = this.sysInfo || {};
				const net = si.networkType || '-';
				const fp = `${si.brand || ''}/${si.model || ''} ${si.system || ''} ${si.platform || ''}` +
					(net !== '-' ? ' ' + net : '');
				const screen = `屏幕:${si.screenWidth || '-'}×${si.screenHeight || '-'} ` +
					`窗口:${this.vw}×${this.vh} DPR:${si.pixelRatio || '-'}`;
				// 来源: 当前页路由; H5 额外带域名(与 Web 版一致)
				let route = '/';
				try {
					const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : [];
					const cur = pages[pages.length - 1];
					if (cur && cur.route) route = '/' + cur.route;
				} catch (e) {}
				let host = '';
// #ifdef H5
				host = window.location.host;
// #endif
				const from = host ? host + route : route;
				// 时间行不能放进本 computed：原先 this.now 每秒变化会连带
				// watch(markLines) → rebuildCells() 每秒重建整屏水印（PC 上约
				// 90 个 cell × 2 行长文本），是持续 CPU 占用的主因。
				// 时间改由 rebuildCells() 在分钟级刷新时拼入。
				return [
					`【${name}】UID:${uid} [${this.sessionTag}]`,
					`IP:${this.clientIp} ${this.geoText}`,
					`来源:${from}`,
					fp,
					screen
				];
			}
		},
		watch: {
			markLines() { this.rebuildCells(); }
		},
		mounted() {
			this.init();
		},
		beforeDestroy() {
			this.stopTimer();
		},
		// 页面切回时重绘(小程序无 MutationObserver, 靠 onShow 兜底)
		pageLifetimes: {
			show() {
				if (this.visible) this.rebuildCells();
			}
		},
		methods: {
			init() {
				// 未登录不显示水印(与 Web 端 v-if="isLoggedIn" 一致)
				if (!isLogged()) return;
				try {
					const si = uni.getSystemInfoSync() || {};
					this.sysInfo = si;
					this.vw = si.windowWidth || 375;
					this.vh = si.windowHeight || 667;
				} catch (e) {
					this.vw = 375; this.vh = 667;
				}
				this.now = nowText();
				this.visible = true;
				this.rebuildCells();
				this.startTimer();
				this.loadClientIp();
				this.loadGeo();
			},
			startTimer() {
				this.stopTimer();
				// 水印时间精确到分钟足够。1 秒一次会经 markLines → watch
				// 触发 rebuildCells 每秒重建整屏网格，PC 上造成持续高 CPU。
				this.timer = setInterval(() => {
					this.now = nowText();
					this.rebuildCells();
				}, 60000);
			},
			stopTimer() {
				if (this.timer) { clearInterval(this.timer); this.timer = null; }
			},
			rebuildCells() {
				if (!this.visible) return;
				// 时间行在此拼入，不进入 markLines 的响应式依赖
				const text = this.markLines.join('\n') + '\n时间:' + this.now;
				const cells = [];
				const w = this.vw, h = this.vh;
				for (let y = -MARK_HEIGHT; y < h + MARK_HEIGHT; y += MARK_HEIGHT) {
					for (let x = -MARK_WIDTH; x < w + MARK_WIDTH; x += MARK_WIDTH) {
						cells.push({ x, y, width: MARK_WIDTH, text });
					}
				}
				this.cells = cells;
			},
			loadClientIp() {
				// public 接口; 失败静默降级为 "-"
				get('/common/basetool/clientMeta').then((data) => {
					const ip = data && (data.ip || data);
					if (typeof ip === 'string' && ip) this.clientIp = ip;
				}).catch(() => {});
			},
			loadGeo() {
				uni.getLocation({
					type: 'wgs84',
					success: (res) => {
						this.geoText = `经纬度: ${Number(res.latitude).toFixed(4)},${Number(res.longitude).toFixed(4)}`;
					},
					fail: (err) => {
						const msg = err && err.errMsg || '';
						this.geoText = /deny|auth|权限/i.test(msg) ? '经纬度: 未授权' : '经纬度: 不可用';
					}
				});
			}
		}
	};
</script>

<style scoped>
	.__watermark_overlay__ {
		position: fixed;
		top: 0;
		left: 0;
		width: 100vw;
		height: 100vh;
		pointer-events: none;
		user-select: none;
		overflow: hidden;
	}
	.__wm_cell__ {
		position: absolute;
		transform-origin: 0 0;
		/* cell 位置固定不动画，不要再提升为合成层，否则常驻上百层徒增开销 */
	}
	.__wm_line__ {
		position: absolute;
		left: 0;
		top: 0;
		white-space: pre;
		font-family: "Microsoft YaHei", "PingFang SC", sans-serif;
	}
	.__wm_dark__ { color: #000000; }
	.__wm_light__ { color: #ffffff; }
</style>
