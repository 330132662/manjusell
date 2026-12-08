# DYVisitorPush — 访客消息推送 Android 原生插件

只对「访客」发送的消息展示系统通知的 uni-app 原生语言插件；不使用 uni 官方 Push 模块，完全基于 Android 原生通知能力实现。

- 插件标识：`DYVisitorPush`（`uni.requireNativePlugin('DYVisitorPush')`）
- 原生类：`com.dingyao.visitorpush.DYVisitorPushModule`（继承 `UniModule`）
- 最低版本：Android 5.0（API 21）；targetSdk 由云打包基座决定（HBuilderX 4.x 已 ≥33）
- 通知渠道：`dy_visitor_message`（可在 init 中通过 `channelId` / `channelName` 覆盖）

---

## 1. 目录结构

```
nativeplugins/DYVisitorPush/
├── package.json                     # 插件描述（云打包唯一读取的插件配置）
├── index.js                         # JS 封装层（Vue 页面通过它调用）
├── README.md                        # 本文档
└── android/
    ├── AndroidManifest.xml          # Service / Receiver / ContentProvider / 权限
    ├── build.gradle                 # 仅用于把源码编译成 aar
    ├── consumer-rules.pro           # 云打包 R8 混淆保留规则（随 aar 生效）
    ├── libs/                        # 编译 aar 时放 uniapp-v8-release.aar（不参与云打包）
    └── src/main/java/com/dingyao/visitorpush/
        ├── DYVisitorPushModule.java        # @UniJSMethod 暴露给 JS
        ├── PushMessageReceiver.java        # 推送通道抽象接收入口
        ├── VisitorPushDispatcher.java      # 同步角色过滤 + 通知决策
        ├── NotificationHelper.java         # NotificationCompat / NotificationChannel
        ├── NotificationClickReceiver.java  # PendingIntent 点击接收、拉起主 Activity
        ├── ClickEventBridge.java           # 点击事件回调 JS（含冷启动暂存补发）
        ├── ForegroundTracker.java          # 前台/后台判断
        ├── VisitorPushInitializer.java     # 进程启动初始化（ContentProvider）
        ├── VisitorPushConfig.java          # 配置持久化（SharedPreferences）
        ├── JsonCodec.java
        └── channel/fcm/
            ├── DYFirebaseMessagingService.java  # FCM 适配器示例
            └── FirebaseBootstrap.java           # 手动初始化 FirebaseApp
```

---

## 2. 云打包关键约束（必读）

### 2.1 uni-app 原生语言插件必须以 aar/jar 形式交付

`nativeplugins/` 下放的是**已编译产物**，HBuilderX 云打包**不会**编译 `android/src` 源码，也不会执行插件的 `build.gradle`。
因此：

1. 先把 `android/` 源码编译成 `DYVisitorPush-release.aar`（一次性操作，见第 3 节）；
2. 把 aar 放到 `nativeplugins/DYVisitorPush/android/` 根目录，云打包会自动引用该 aar；
3. 在 `manifest.json` → App 原生插件配置中勾选本地插件 `DYVisitorPush`
   （或保持 `app-plus.nativePlugins` 中键名与 `package.json` 的 `id` 完全一致），否则云打包不会把插件打入 App；
4. 之后只改 JS / 配置参数不需要重新编译 aar；**只有修改 Java 代码才需要重新编译并重新制作自定义基座**。

> 这一步与「App 离线打包」无关：App 仍然全部走 HBuilderX 云打包，只是插件本身要先有二进制产物。

### 2.2 第三方依赖声明在两个位置，作用不同

| 位置 | 谁读取 | 作用 |
| --- | --- | --- |
| `android/build.gradle` 的 `dependencies` | 编译 aar 的 Gradle | 让插件源码能编译通过 |
| `package.json` 的 `_dp_nativeplugin.android.dependencies` | HBuilderX 云打包 | **运行时依赖的唯一来源**，自动注入主工程，无需修改主工程 gradle |

本插件两处均声明了 `com.google.firebase:firebase-messaging:23.4.0`，修改版本时必须同步改两处。
`fastjson`、`androidx.core` 使用 `compileOnly`：uni-app 运行基座已内置，避免 aar 重复携带造成冲突。

### 2.3 google-services.json 在云打包中的处理

**结论：把 google-services.json 放到插件目录（`android/` 或插件根目录）或工程根目录，都不会生效。**
云打包不会为原生插件应用 `com.google.gms.google-services` 插件，因此不会生成 `google_app_id` 等资源，Firebase SDK 不会自动初始化。

本插件采用**手动初始化 FirebaseApp** 的替代方案：

- 在 JS `init()` 中传入 `firebase` 参数，插件持久化后由 `VisitorPushInitializer`（ContentProvider）在进程启动时调用
  `FirebaseApp.initializeApp(context, FirebaseOptions)`；
- 即使应用被推送冷启动、JS 尚未执行，也能完成初始化并接收消息。

`google-services.json` 字段到插件参数的映射：

| google-services.json 字段 | init.firebase 参数 |
| --- | --- |
| `client[0].client_info.mobilesdk_app_id` | `applicationId` |
| `client[0].api_key[0].current_key` | `apiKey` |
| `project_info.project_id` | `projectId` |
| `project_info.project_number` | `senderId` |

仍需在 Firebase 控制台为对应包名创建 Android 应用（否则 FCM token 获取/下发会失败）。

---

## 3. 一次性编译 aar（任选一种方式）

### 3.1 准备编译依赖

1. 从 DCloud 离线 SDK（或 UniPlugin-Hello-AS 工程的 `app/libs/`）中取出 `uniapp-v8-release.aar`，放到
   `nativeplugins/DYVisitorPush/android/libs/`（仅编译期使用）。
2. 使用 Android Studio / Gradle 环境，JDK 8+，AGP 建议 7.3+（因为 `build.gradle` 使用了 `namespace`）。
   若必须使用 AGP 7.0~7.2：删除 `namespace`，并在 `android/AndroidManifest.xml` 根节点加上 `package="com.dingyao.visitorpush"`。

### 3.2 作为 library module 编译

1. 在任一 Android 工程中新建（或导入）一个 Android Library module，使其源码目录指向本插件 `android/` 目录
   （可整目录复制进新建 module）。
2. 确认 module 的 `build.gradle` 使用本目录的文件，并已引入 `com.android.library` 与 Google Maven 仓库。
3. 执行：

```bash
# 模块名以导入时实际名称为准
./gradlew :DYVisitorPush:bundleReleaseAar
```

4. 将 `build/outputs/aar/DYVisitorPush-release.aar` 复制到：

```
nativeplugins/DYVisitorPush/android/DYVisitorPush-release.aar
```

注意：

- 只把**插件产物**放到 `android/` 根目录；`uniapp-v8-release.aar` 必须留在 `android/libs/`，
  否则会被云打包当作插件 aar 一起打进 App，造成重复类 / 体积膨胀。
- aar 内应包含 `AndroidManifest.xml` 与 `classes.jar`，可用解压工具自检。
- 编译完成后 `android/src`、`build.gradle` 可以保留（不影响云打包），也可按团队规范只保留 aar。

---

## 4. 包名一致性核对清单（通道注册失败 90% 出在这里）

以下位置的 Android 包名必须**完全一致**：

- [ ] HBuilderX `manifest.json` → App 常用其它设置 → **Android 包名**
- [ ] 云打包（发行 → 原生 App-云打包）界面显示的包名
- [ ] “制作自定义调试基座”使用的应用包名（与正式包共用同一 `manifest.json`）
- [ ] Firebase 控制台 → 项目设置 → 常规 → 您的应用 → Android 应用包名
- [ ] Firebase 控制台登记的 SHA-1（调试基座与正式包签名不同，使用 Google 登录等能力时两者都要登记）
- [ ] 华为 / 小米 / OPPO / vivo 等厂商推送后台登记的应用包名
- [ ] `google-services.json`（如果另外提供给其他服务使用）中
      `client[0].client_info.android_client_info.package_name`

> 包名或签名变动后：重新下载/更新通道配置 → 重新获取 token → 重新登记到业务后端。

---

## 5. 自定义调试基座调试流程

标准 HBuilderX 基座**不包含**本插件，直接运行会拿不到原生模块。必须：

1. 确认 `nativeplugins/DYVisitorPush/android/` 下已有编译好的 aar；
2. 确认 `manifest.json` 的 App 原生插件配置已勾选本地插件 `DYVisitorPush`
   （本工程已写入 `app-plus.nativePlugins.DYVisitorPush`；若在 HBuilderX 中重新选择，保持 id 一致即可）；
3. HBuilderX 菜单：`运行` → `运行到手机或模拟器` → **制作自定义调试基座**；
4. 等待云端打包完成（这仍是云打包，不是离线打包）；
5. 再次运行：`运行` → `运行到手机或模拟器` → **运行基座选择** → 选中 `自定义调试基座`；
6. 真机运行后，在控制台确认 `visitorPush.isSupported === true`。

排错提示：

- `uni.requireNativePlugin('DYVisitorPush')` 返回 `null` / 报 “not find module” → 当前不是含插件的自定义基座；
- 修改 Java 代码后必须重新编译 aar **并重新制作基座**，只重启 App 不会生效；
- 仅修改 Vue / index.js / init 参数时，热更新或重新运行即可。

---

## 6. JS 接入示例

`App.vue`（建议在 `onLaunch` 中完成初始化）：

```js
import visitorPush from '@/nativeplugins/DYVisitorPush/index.js'

export default {
	onLaunch() {
		if (!visitorPush.isSupported) {
			console.warn('当前基座未包含 DYVisitorPush 插件')
			return
		}

		visitorPush
			.init({
				roleField: 'senderRole',
				visitorValue: 'visitor',
				showInForeground: false,
				// 手动初始化 Firebase（替代 google-services.json）
				firebase: {
					applicationId: '1:1234567890:android:abcdef',
					apiKey: 'AIzaSy...',
					projectId: 'your-firebase-project',
					senderId: '1234567890'
				}
			})
			.then((res) => {
				console.log('插件初始化完成', res)
				return visitorPush.requestNotificationPermission()
			})
			.then((res) => {
				console.log('通知权限申请结果', res)
				// 将 token 上报给业务后端，用于定向推送
				return visitorPush.getToken()
			})
			.then((res) => {
				if (res.token) {
					// uni.request({ url: 'https://your-api/visitor-push/token', ... })
				}
			})
			.catch((err) => console.error('访客推送初始化失败', err))

		// 通知点击回调：由 JS 决定跳转页面
		visitorPush.onNotificationClick((payload) => {
			const visitorId = payload.visitorId || ''
			uni.reLaunch({
				url: `/pages/chat/index?visitorId=${encodeURIComponent(visitorId)}`
			})
		})
	}
}
```

> 若个别 HBuilderX 版本未将 `nativeplugins` 目录下的 JS 纳入编译，可把 `index.js` 原样复制到
> `utils/visitorPush.js` 后引用，内容无需修改。

> 冷启动点击通知时，补发回调可能发生在 `onLaunch` 阶段。若此时目标页面尚未就绪，
> 可在业务侧延时跳转（如 `setTimeout`）或把 payload 存入全局状态，在首页 `onShow` 中消费。

页面中动态开关通知：

```js
visitorPush.setEnabled(false) // 关闭访客消息通知，并清理已展示的访客通知
visitorPush.isNotificationEnabled().then((res) => {
	console.log('权限 granted=', res.granted, '通知开关 enabled=', res.enabled)
})
```

---

## 7. 推送 payload 约定与过滤规则

### 7.1 必须发送 data-only 消息

带 `notification` 节点的消息，在应用**后台**时会被 Firebase SDK 直接展示，不会回调
`onMessageReceived`，从而绕过角色过滤。服务端必须发送纯 data 消息（不带 `notification` 节点）：

```json
{
	"message": {
		"token": "<设备 FCM token>",
		"data": {
			"senderRole": "visitor",
			"visitorId": "10086",
			"title": "访客 张三",
			"content": "你好，想咨询一下课程",
			"messageId": "msg-1001"
		},
		"android": { "priority": "high" }
	}
}
```

### 7.2 过滤规则（全部在原生层同步完成）

1. `enabled === false` → 丢弃；
2. 读取 `payload[roleField]`（默认 `senderRole`），缺失时依次兜底
   `senderRole` / `senderType` / `role` / `from` / `sender`；
3. 角色值与 `visitorValue` 忽略大小写比较，不等 → 丢弃（不弹通知、不写通知栏）；
4. 应用在前台且 `showInForeground === false` → 丢弃；后台一律展示；
5. 全部通过后才构建通知（NotificationCompat + NotificationChannel）。

派生的文案字段：标题优先 `title` / `senderName` / `nickname` / `visitorName`；
内容优先 `content` / `body` / `message` / `text`；通知 ID 优先取 `messageId` / `msgId` / `id`。

---

## 8. 替换 / 增加推送通道（华为、小米、长连接等）

接收入口已抽象为 `PushMessageReceiver`，现有实现 `VisitorPushDispatcher` 负责角色过滤与通知构建。

新增通道时只需：

```java
// 厂商通道 / 长连接收到消息后，构造 Map<String, String> payload
VisitorPushDispatcher.getInstance().onReceivePush(context, payload, "huawei");
```

角色过滤、前台策略、通知构建、点击回调逻辑均**不需要修改**。
厂商 SDK 自身的 manifest 组件与依赖需要按对应厂商文档补充（可在插件 aar 的 manifest 中增加，或单独接入其 SDK）。

---

## 9. 原生 API（@UniJSMethod）

| 方法 | 参数 | 返回 / 说明 |
| --- | --- | --- |
| `init(options, callback)` | `roleField`、`visitorValue`、`showInForeground`、`enabled`、`channelId`、`channelName`、`firebase{...}` | `{success, enabled, firebaseReady, notificationPermissionGranted}` |
| `setEnabled(enable, callback)` | boolean | `{success, enabled}`；关闭时清理本渠道通知 |
| `requestNotificationPermission(callback)` | — | `{success, granted, requested}`；Android 13+ 弹系统授权框 |
| `isNotificationEnabled(callback)` | — | `{success, granted, enabled}` |
| `getToken(callback)` | — | `{success, token}`；Firebase 未初始化时返回 `firebase_not_initialized` |
| `onNotificationClick(callback)` | 常驻回调 | 点击通知后回传 payload；冷启动事件会补发 |

---

## 10. 常见问题排查

1. **收不到通知**
   - 是否使用含插件的自定义调试基座；
   - Android 13+ 是否已授予 `POST_NOTIFICATIONS`（`isNotificationEnabled().granted`）；
   - 系统设置中应用通知、`访客消息` 渠道是否被关闭；
   - 服务端是否发送 data-only 消息（不能带 `notification` 节点）；
   - payload 的 `roleField` 值是否严格等于 `visitorValue`（注意大小写与空格）；
   - 应用在前台时默认不弹通知，可用 `showInForeground: true` 验证；
   - 是否已在后台携带 `messageId`，相同 ID 的通知会互相覆盖。
2. **`firebaseReady: false` / 获取 token 失败**
   - `init.firebase` 的 `applicationId`、`apiKey`、`senderId` 是否完整；
   - 包名是否与 Firebase 控制台登记的一致；
   - 设备是否具备 Google Play 服务（国内无 GMS 设备无法使用 FCM，需要改用厂商通道）；
   - Firebase 控制台中是否启用了 Cloud Messaging API。
3. **云打包报重复类 / 依赖冲突**
   - 确认 `uniapp-v8-release.aar` 只在 `android/libs/`，没有放到 `android/` 根目录；
   - 确认 `fastjson`、`androidx.core` 为 `compileOnly`，未打进 aar；
   - 多个插件依赖同一 Firebase 版本时，按 `package.json` 的 `id` 去重能力统一版本。
4. **通知点击后没有收到 JS 回调**
   - `onNotificationClick` 是否在 `App.vue onLaunch` 中注册；
   - 点击事件已落盘暂存，注册后会自动补发一次；
   - 检查日志 TAG：`DYVisitorPush`。
5. **Manifest 合并报 `applicationId` 占位符错误**
   - 将 `AndroidManifest.xml` 中 provider 的 `android:authorities` 改为固定值，例如
     `com.dingyao.visitorpush.init`。
