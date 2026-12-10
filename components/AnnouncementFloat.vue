<template>
  <view
    v-if="visible"
    class="ann-float"
    :style="floatStyle"
    @touchstart="onTouchStart"
    @touchmove="onTouchMove"
    @touchend="onTouchEnd"
    @tap="onTap"
  >
    <view class="ann-dot"></view>

    <view class="ann-viewport">
      <view
        :key="cycle"
        class="ann-track"
        :class="isScrolling ? 'ann-track--scroll' : 'ann-track--static'"
        :style="trackStyle"
      >{{ displayText }}</view>
    </view>

    <!-- 隐藏等宽节点：selectorQuery 读它的宽度作为文字实际宽度 -->
    <text class="ann-measure">{{ displayText }}</text>

    <view
      class="ann-toggle"
      @touchstart.stop
      @touchmove.stop
      @touchend.stop
      @tap.stop="togglePause"
    >
      <text class="ann-toggle-text">{{ userPaused ? '▶' : '❚❚' }}</text>
    </view>
  </view>
</template>

<script setup>
/**
 * 系统公告悬浮窗（uni-app Vue3：微信小程序 / H5 / App）
 *
 * 与 PC 端共用 composables/useAnnouncement.js，仅容器与事件绑定不同。
 * 注意：本端用页面生命周期 onShow/onHide 做可见性暂停，H5 下 composable
 * 自身还会监听 visibilitychange，两条路径最终都收敛到同一个 isPaused。
 */
import { computed, getCurrentInstance, nextTick, onUnmounted, ref, watch } from 'vue'
import { onHide, onShow } from '@dcloudio/uni-app'
import { getAnnouncementList } from '@/api/announcement'
import { useAnnouncement } from '@/composables/useAnnouncement'

defineOptions({ name: 'AnnouncementFloat' })

const props = defineProps({
  /** 外部全屏视频场景：传 true 直接隐藏悬浮窗；也可用 uni.$emit('announcement:fullscreen', true) */
  fullscreen: { type: Boolean, default: false },
  /** 触觉反馈开关 */
  enableVibrate: { type: Boolean, default: true },
  /** 页面存在 tabBar 时传入其高度（px），默认位置会再上移，避免遮挡 */
  tabBarHeight: { type: Number, default: 0 },
})

const emit = defineEmits(['detail'])

const STORAGE_KEY = 'announcement_pos_uni'
const DRAG_THRESHOLD = 5
const EDGE_SNAP = 20
const FLOAT_HEIGHT = 44
const BOTTOM_GAP = 20

const {
  currentAnnouncement,
  userPaused,
  fullscreenHidden,
  isScrolling,
  scrollOffset,
  cycle,
  setTextMetrics,
  togglePause,
  onVisibilityChange,
  setFullscreenHidden,
} = useAnnouncement({ fetcher: () => getAnnouncementList() })

const pos = ref({ left: 0, top: 0 })
const boxWidth = ref(345)

const displayText = computed(() => {
  const item = currentAnnouncement.value
  if (!item) return ''
  return item.title ? `${item.title} · ${item.content}` : item.content
})

const visible = computed(
  () => !!currentAnnouncement.value && !props.fullscreen && !fullscreenHidden.value,
)

const floatStyle = computed(() => ({
  left: `${pos.value.left}px`,
  top: `${pos.value.top}px`,
  width: `${boxWidth.value}px`,
}))

const trackStyle = computed(() =>
  isScrolling.value ? { transform: `translateX(${scrollOffset.value}px)` } : {},
)

function getEnv() {
  let info = {}
  try {
    info = uni.getSystemInfoSync() || {}
  } catch (e) {
    /* 极端环境拿不到系统信息时用兜底尺寸 */
  }
  const windowWidth = info.windowWidth || 375
  const windowHeight = info.windowHeight || 667
  let safeBottom = 0
  if (info.safeAreaInsets && typeof info.safeAreaInsets.bottom === 'number') {
    safeBottom = info.safeAreaInsets.bottom
  } else if (info.safeArea && info.screenHeight) {
    safeBottom = Math.max(0, info.screenHeight - info.safeArea.bottom)
  }
  return { windowWidth, windowHeight, safeBottom }
}

function defaultPosition() {
  const { windowWidth, windowHeight, safeBottom } = getEnv()
  boxWidth.value = Math.round(windowWidth * 0.92)
  return {
    left: Math.max(0, Math.round((windowWidth - boxWidth.value) / 2)),
    top: Math.max(
      0,
      Math.round(
        windowHeight - BOTTOM_GAP - safeBottom - (props.tabBarHeight || 0) - FLOAT_HEIGHT,
      ),
    ),
  }
}

/** 距边缘 < 20px 自动贴边 */
function clampPosition(left, top) {
  const { windowWidth, windowHeight } = getEnv()
  let x = left
  let y = top
  if (x < EDGE_SNAP) x = 0
  else if (windowWidth - (x + boxWidth.value) < EDGE_SNAP) x = windowWidth - boxWidth.value
  if (y < EDGE_SNAP) y = 0
  else if (windowHeight - (y + FLOAT_HEIGHT) < EDGE_SNAP) y = windowHeight - FLOAT_HEIGHT
  return { left: Math.round(x), top: Math.round(y) }
}

function savePosition() {
  try {
    uni.setStorageSync(STORAGE_KEY, JSON.stringify(pos.value))
  } catch (e) {
    /* storage 不可写时忽略 */
  }
}

function restorePosition() {
  try {
    const raw = uni.getStorageSync(STORAGE_KEY)
    if (raw) {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
      if (Number.isFinite(parsed.left) && Number.isFinite(parsed.top)) {
        boxWidth.value = Math.round(getEnv().windowWidth * 0.92)
        pos.value = clampPosition(parsed.left, parsed.top)
        return
      }
    }
  } catch (e) {
    /* 脏数据回退默认位置 */
  }
  pos.value = defaultPosition()
}

function resetPosition() {
  pos.value = defaultPosition()
  savePosition()
}

function tryVibrate() {
  if (!props.enableVibrate) return
  try {
    if (typeof uni.vibrateShort === 'function') {
      uni.vibrateShort({ type: 'light', fail: () => {} })
    }
  } catch (e) {
    /* 部分平台不支持触觉反馈 */
  }
}

let startX = 0
let startY = 0
let baseLeft = 0
let baseTop = 0
let moved = false

function onTouchStart(event) {
  const touch = event.touches && event.touches[0]
  if (!touch) return
  startX = touch.clientX
  startY = touch.clientY
  baseLeft = pos.value.left
  baseTop = pos.value.top
  moved = false
  tryVibrate()
}

function onTouchMove(event) {
  const touch = event.touches && event.touches[0]
  if (!touch) return
  const dx = touch.clientX - startX
  const dy = touch.clientY - startY
  // 拖动阈值 5px：未超过阈值不移动、不视为拖动
  if (!moved && Math.hypot(dx, dy) <= DRAG_THRESHOLD) return
  moved = true
  pos.value = { left: baseLeft + dx, top: baseTop + dy }
}

function onTouchEnd() {
  if (!moved) return
  pos.value = clampPosition(pos.value.left, pos.value.top)
  savePosition()
  // touchend 后会派发 tap，这里吞掉本次点击，防止拖动触发详情
  suppressTap = true
  setTimeout(() => {
    suppressTap = false
  }, 0)
  tryVibrate()
}

let suppressTap = false
let lastTapAt = 0

function openDetail() {
  const item = currentAnnouncement.value
  if (!item) return
  if (item.linkUrl && item.linkUrl.indexOf('/') === 0) {
    uni.navigateTo({ url: item.linkUrl, fail: () => {} })
  }
  emit('detail', item)
}

function onTap() {
  if (suppressTap) return
  const now = Date.now()
  if (now - lastTapAt < 300) {
    // 双击复位到默认位置
    lastTapAt = 0
    resetPosition()
    return
  }
  lastTapAt = now
  setTimeout(() => {
    if (lastTapAt === now) {
      lastTapAt = 0
      openDetail()
    }
  }, 300)
}

// getCurrentInstance 只能在 setup 同步阶段取，缓存下来供后续 watcher 使用
const componentInstance = getCurrentInstance()

function runMeasureQuery(inInstance, done) {
  const vm = inInstance && (inInstance.proxy || inInstance)
  const query = vm ? uni.createSelectorQuery().in(vm) : uni.createSelectorQuery()
  query.select('.ann-measure').boundingClientRect()
  query.select('.ann-viewport').boundingClientRect()
  query.exec((results) => {
    const textRect = results && results[0]
    const viewRect = results && results[1]
    done((textRect && textRect.width) || 0, (viewRect && viewRect.width) || 0)
  })
}

async function measure(force = false) {
  // watch(cycle) 默认在更新前触发，先等 DOM 真正渲染出新的 :key 节点
  await nextTick()
  runMeasureQuery(componentInstance, (tw, cw) => {
    if (tw > 0 && cw > 0) {
      setTextMetrics(tw, cw, force)
      return
    }
    // 部分小程序版本组件内查询取不到节点：退回页面级查询
    runMeasureQuery(null, (tw2, cw2) => {
      if (tw2 > 0 && cw2 > 0) {
        setTextMetrics(tw2, cw2, force)
        return
      }
      // 最后兜底：按字号估算，避免退回 0 宽度导致永远静态停留
      const approxText = displayText.value.length * 13
      const approxView = Math.max(0, boxWidth.value - 50)
      setTextMetrics(approxText, approxView, force)
    })
  })
}

function onFullscreenEvent(value) {
  setFullscreenHidden(!!value)
}

watch(cycle, () => measure(true), { flush: 'post' })

onShow(() => onVisibilityChange(false))
onHide(() => onVisibilityChange(true))

// 页面在 setup 阶段执行：恢复位置 + 首帧测量
restorePosition()
measure(true)

if (typeof uni.$on === 'function') {
  uni.$on('announcement:fullscreen', onFullscreenEvent)
}

onUnmounted(() => {
  if (typeof uni.$off === 'function') {
    uni.$off('announcement:fullscreen', onFullscreenEvent)
  }
})
</script>

<style scoped>
.ann-float {
  position: fixed;
  z-index: 9999;
  box-sizing: border-box;
  display: flex;
  flex-direction: row;
  align-items: center;
  height: 44px;
  padding: 0 10px;
  border-radius: 22px;
  background-color: rgba(0, 0, 0, 0.78);
  /* 不使用 backdrop-filter：移动端性能差 */
}

.ann-dot {
  flex: none;
  width: 8px;
  height: 8px;
  margin-right: 8px;
  border-radius: 50%;
  background-color: #ff5a5a;
}

.ann-viewport {
  position: relative;
  flex: 1;
  height: 44px;
  overflow: hidden;
}

.ann-track {
  position: absolute;
  top: 0;
  height: 44px;
  line-height: 44px;
  font-size: 13px;
  color: #ffffff;
  white-space: nowrap;
}

.ann-track--scroll {
  left: 0;
}

.ann-track--static {
  left: 0;
  width: 100%;
  text-align: center;
}

.ann-measure {
  position: absolute;
  left: -9999px;
  top: -9999px;
  font-size: 13px;
  white-space: nowrap;
  opacity: 0;
}

.ann-toggle {
  flex: none;
  width: 28px;
  height: 28px;
  margin-left: 8px;
  border-radius: 14px;
  background-color: rgba(255, 255, 255, 0.14);
  display: flex;
  align-items: center;
  justify-content: center;
}

.ann-toggle-text {
  font-size: 12px;
  color: #ffffff;
  line-height: 28px;
  text-align: center;
}
</style>
