package com.dingyao.visitorpush;

import android.content.Context;
import android.util.Log;

import java.util.Map;

/**
 * 默认的推送接收实现：在原生层同步完成「是否访客消息」判断，命中后才构建通知。
 *
 * <p>注意：角色判断必须在这里同步完成，不能回调 JS 后再决定是否通知，
 * 否则应用在后台 / 进程被回收时通知会丢失。</p>
 *
 * <p>替换厂商通道时复用本类即可，过滤与通知逻辑不需要修改。</p>
 */
public final class VisitorPushDispatcher implements PushMessageReceiver {

    private static final String TAG = "DYVisitorPush";
    private static final VisitorPushDispatcher INSTANCE = new VisitorPushDispatcher();

    /** roleField 未配置或 payload 中缺失时的兜底字段，提升兼容性 */
    private static final String[] FALLBACK_ROLE_FIELDS = new String[]{
            "senderRole", "senderType", "role", "from", "sender"
    };

    private VisitorPushDispatcher() {
    }

    public static VisitorPushDispatcher getInstance() {
        return INSTANCE;
    }

    @Override
    public void onReceivePush(Context context, Map<String, String> payload, String channel) {
        if (context == null || payload == null || payload.isEmpty()) return;

        Context appContext = context.getApplicationContext();
        VisitorPushConfig config = VisitorPushConfig.load(appContext);

        if (!config.enabled) {
            Log.i(TAG, "[" + channel + "] 通知开关已关闭，丢弃消息");
            return;
        }

        String role = resolveRole(payload, config);
        if (!config.isVisitorRole(role)) {
            // 非访客消息（系统通知、其他客服消息回显等）：直接丢弃，不弹通知、不写通知栏
            Log.i(TAG, "[" + channel + "] 发送者角色=" + role + "，非访客，丢弃");
            return;
        }

        if (ForegroundTracker.isForeground() && !config.showInForeground) {
            Log.i(TAG, "[" + channel + "] 应用在前台且未开启前台通知，丢弃");
            return;
        }

        NotificationHelper.show(appContext, payload, config);
    }

    private static String resolveRole(Map<String, String> payload, VisitorPushConfig config) {
        String configured = payload.get(config.roleField);
        if (isNotBlank(configured)) return configured.trim();

        for (String fallbackField : FALLBACK_ROLE_FIELDS) {
            String value = payload.get(fallbackField);
            if (isNotBlank(value)) return value.trim();
        }
        return null;
    }

    private static boolean isNotBlank(String value) {
        return value != null && value.trim().length() > 0;
    }
}
