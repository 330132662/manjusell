/**
 * 系统公告悬浮窗 · 两端共用 composable（PC Vue3 / uni-app Vue3）
 *
 * 设计要点（对应任务硬性约束）：
 * 1. 滚动速度恒定：calcDuration 用 (文字宽度 + 容器宽度) / 速度 算时长，
 *    绝不使用固定 animation-duration；短文本（文字宽 < 容器宽）不滚动，
 *    静态停留 3 秒后切下一条。
 * 2. 播放节奏：滚动结束 → 停顿 2 秒 → 下一条 → 全部循环。
 * 3. 暂停由 userPaused / pageHidden / fullscreenHidden 三态合成 isPaused；
 *    页面隐藏、全屏视频时自动暂停，不覆盖用户手动暂停状态。
 * 4. 驱动用 requestAnimationFrame（小程序环境自动降级 setTimeout），
 *    每帧推进的位移只由 dt 与速度决定，掉帧/后台切换不会改变速度。
 * 5. 本文件为纯 .js，两端各放一份相同内容；ref 取值一律显式 .value。
 *
 * 用法：
 *   const a = useAnnouncement({
 *     fetcher: () => getAnnouncementList(),  // 返回数组或 { list: [] }
 *     speed: 50,
 *   })
 *   a.calcDuration(600, 320)  // => 18.4 秒
 *   a.setTextMetrics(textW, containerW, true)  // 组件在 DOM 渲染后调用
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

/** 默认滚动速度（px/s），规格建议 40~60 */
export const DEFAULT_SPEED = 50;
/** 短文本静态停留秒数 */
export const SHORT_TEXT_HOLD_SEC = 3;
/** 两条公告之间的停顿秒数 */
export const BETWEEN_HOLD_SEC = 2;

/**
 * 按恒定速度计算滚动时长（秒）。
 * 文字从容器右边缘进入、完全移出左边缘，总路程 = 文字宽度 + 容器宽度。
 */
export function calcDuration(textWidth, containerWidth, speed = DEFAULT_SPEED) {
  const distance = (Number(textWidth) || 0) + (Number(containerWidth) || 0);
  const pxPerSec = Number(speed);
  if (!Number.isFinite(pxPerSec) || pxPerSec <= 0) return distance / DEFAULT_SPEED;
  return distance / pxPerSec;
}

/** 时间字符串 → 毫秒；兼容 Safari 不接受 'YYYY-MM-DD HH:mm:ss' 的问题 */
function parseTimeMs(value) {
  if (!value) return 0;
  const t = new Date(String(value).replace(/-/g, '/'));
  return Number.isNaN(t.getTime()) ? 0 : t.getTime();
}

/** 单条公告是否在有效期内（空 start_at / end_at 表示不限） */
export function isAnnouncementValid(item, now = Date.now()) {
  const start = parseTimeMs(item.startAt);
  const end = parseTimeMs(item.endAt);
  if (start && start > now) return false;
  if (end && end < now) return false;
  return true;
}

/** 把后端字段规整为两端统一结构，并做有效期过滤 + 优先级/时间排序 */
export function normalizeAnnouncements(raw, now = Date.now()) {
  const source = Array.isArray(raw) ? raw : raw && Array.isArray(raw.list) ? raw.list : [];
  return source
    .map((item, index) => ({
      id: item.id != null ? item.id : index,
      title: String(item.title || ''),
      content: String(item.content || item.title || ''),
      linkUrl: String(item.link_url || item.linkUrl || ''),
      priority: Number(item.priority || 0),
      startAt: String(item.start_at || item.startAt || ''),
      endAt: String(item.end_at || item.endAt || ''),
      createdAt: String(item.created_at || item.createdAt || ''),
    }))
    .filter((item) => isAnnouncementValid(item, now))
    .sort((a, b) => {
      if (b.priority !== a.priority) return b.priority - a.priority;
      const timeDiff = parseTimeMs(b.startAt || b.createdAt) - parseTimeMs(a.startAt || a.createdAt);
      if (timeDiff !== 0) return timeDiff;
      return Number(b.id) - Number(a.id);
    });
}

/** rAF / 降级定时器：小程序端全局 requestAnimationFrame 可能缺失 */
function getRaf() {
  if (typeof requestAnimationFrame === 'function') return requestAnimationFrame;
  return (cb) => setTimeout(() => cb(Date.now()), 16);
}
function getCaf() {
  if (typeof cancelAnimationFrame === 'function') return cancelAnimationFrame;
  return (id) => clearTimeout(id);
}

/**
 * @param {object} options
 * @param {() => Promise<any>} [options.fetcher] 公告列表请求函数，返回数组或 { list }
 * @param {string} [options.apiUrl] 无 fetcher 时用全局 fetch 拉该地址
 * @param {any[]} [options.fallbackList] 无 fetcher/apiUrl 时的兜底数据
 * @param {number} [options.speed] 滚动速度 px/s
 * @param {(e:any)=>void} [options.onError] 拉取失败回调
 * @param {boolean} [options.autoFetch] 默认 true，setup 内自动拉取一次
 */
export function useAnnouncement(options = {}) {
  const speed = Number(options.speed) > 0 ? Number(options.speed) : DEFAULT_SPEED;

  /** @type {import('vue').Ref<any[]>} */
  const announcementList = ref([]);
  const currentIndex = ref(0);
  /** @type {import('vue').ComputedRef<any|null>} */
  const currentAnnouncement = computed(() => announcementList.value[currentIndex.value] || null);

  const userPaused = ref(false);
  const pageHidden = ref(false);
  const fullscreenHidden = ref(false);
  /** 用户暂停 / 页面隐藏 / 全屏视频，任一生效即暂停 */
  const isPaused = computed(
    () => userPaused.value || pageHidden.value || fullscreenHidden.value,
  );

  const isScrolling = ref(false);
  const duration = ref(SHORT_TEXT_HOLD_SEC);
  /** 文本轨道的 translateX 位移（px），由 rAF 按速度推进 */
  const scrollOffset = ref(0);
  /** 每次切换公告自增；组件用它做 :key 强制重播动画 */
  const cycle = ref(0);
  const phase = ref('idle'); // idle | scroll | hold | between

  let textWidth = 0;
  let containerWidth = 0;
  let phaseElapsed = 0;
  let rafId = 0;
  let lastTs = 0;
  let destroyed = false;
  const raf = getRaf();
  const caf = getCaf();

  /** 拉取公告列表：排序 + 有效期过滤在共用纯函数里完成 */
  async function fetchAnnouncements() {
    try {
      let raw;
      if (typeof options.fetcher === 'function') {
        raw = await options.fetcher();
      } else if (options.apiUrl && typeof fetch === 'function') {
        const resp = await fetch(options.apiUrl);
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        const body = await resp.json();
        raw = body && body.data ? body.data : body;
      } else {
        raw = options.fallbackList || [];
      }
      const list = normalizeAnnouncements(raw);
      announcementList.value = list;
      currentIndex.value = 0;
      phase.value = 'idle';
      phaseElapsed = 0;
      cycle.value += 1;
      return list;
    } catch (err) {
      announcementList.value = [];
      if (typeof options.onError === 'function') options.onError(err);
      return [];
    }
  }

  /** 轮播指针推进；一轮结束回到第一条 */
  function nextAnnouncement() {
    const total = announcementList.value.length;
    if (total === 0) {
      phase.value = 'idle';
      return;
    }
    currentIndex.value = (currentIndex.value + 1) % total;
    cycle.value += 1;
    phase.value = 'idle';
    phaseElapsed = 0;
    scrollOffset.value = 0;
  }

  /**
   * 组件测量完文本/容器宽度后回填，决定滚动还是静态停留。
   * @param {number} textW 文字实际宽度
   * @param {number} containerW 容器宽度
   * @param {boolean} [force] 切换公告后即使宽度未变也重置进度
   */
  function setTextMetrics(textW, containerW, force = false) {
    const tw = Math.max(0, Number(textW) || 0);
    const cw = Math.max(0, Number(containerW) || 0);
    if (tw === textWidth && cw === containerWidth && !force) return;
    textWidth = tw;
    containerWidth = cw;
    isScrolling.value = cw > 0 && tw > cw;
    duration.value = isScrolling.value ? calcDuration(tw, cw, speed) : SHORT_TEXT_HOLD_SEC;
    scrollOffset.value = isScrolling.value ? cw : 0;
    phase.value = isScrolling.value ? 'scroll' : 'hold';
    phaseElapsed = 0;
  }

  function advance(dt) {
    if (announcementList.value.length === 0 || phase.value === 'idle') return;
    phaseElapsed += dt;

    if (phase.value === 'scroll') {
      const totalMs = duration.value * 1000;
      const progress = totalMs > 0 ? Math.min(phaseElapsed / totalMs, 1) : 1;
      // 起点 = 容器右边缘(cw)，终点 = 文字完全移出(-tw)
      scrollOffset.value = containerWidth - progress * (textWidth + containerWidth);
      if (phaseElapsed >= totalMs) {
        scrollOffset.value = -textWidth;
        phase.value = 'between';
        phaseElapsed = 0;
      }
      return;
    }

    if (phase.value === 'hold' && phaseElapsed >= SHORT_TEXT_HOLD_SEC * 1000) {
      nextAnnouncement();
      return;
    }
    if (phase.value === 'between' && phaseElapsed >= BETWEEN_HOLD_SEC * 1000) {
      nextAnnouncement();
    }
  }

  function tick(ts) {
    if (destroyed) return;
    if (!lastTs) lastTs = ts;
    let dt = ts - lastTs;
    lastTs = ts;
    // 后台标签页回来时 dt 可能极大：限幅避免瞬间跳完整条，速度仍按 dt 计算
    if (dt < 0) dt = 0;
    if (dt > 100) dt = 100;
    if (!isPaused.value) advance(dt);
    rafId = raf(tick);
  }

  /** 用户点暂停/继续 */
  function pause() {
    userPaused.value = true;
    lastTs = 0;
  }
  function resume() {
    userPaused.value = false;
    lastTs = 0;
  }
  function togglePause() {
    if (userPaused.value) resume();
    else pause();
  }

  /**
   * 页面可见性变化：显式传 boolean 时由 uni 端 onShow/onHide 调用；
   * 不传参时读取 document.hidden（PC 端 visibilitychange 事件）。
   */
  function onVisibilityChange(force) {
    if (typeof force === 'boolean') {
      pageHidden.value = force;
    } else if (typeof document !== 'undefined') {
      pageHidden.value = document.hidden === true;
    } else {
      pageHidden.value = false;
    }
    lastTs = 0;
  }

  /** 全屏视频场景：进入全屏隐藏悬浮窗，退出后恢复 */
  function setFullscreenHidden(hidden) {
    fullscreenHidden.value = !!hidden;
    lastTs = 0;
  }

  function handleVisibilityChange() {
    onVisibilityChange();
  }

  onMounted(() => {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
      onVisibilityChange();
    }
    rafId = raf(tick);
    if (options.autoFetch !== false) fetchAnnouncements();
  });

  onBeforeUnmount(() => {
    destroyed = true;
    caf(rafId);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
  });

  return {
    announcementList,
    currentAnnouncement,
    currentIndex,
    isPaused,
    userPaused,
    pageHidden,
    fullscreenHidden,
    isScrolling,
    duration,
    scrollOffset,
    cycle,
    phase,
    fetchAnnouncements,
    nextAnnouncement,
    setTextMetrics,
    calcDuration,
    pause,
    resume,
    togglePause,
    onVisibilityChange,
    setFullscreenHidden,
  };
}

export default useAnnouncement;
