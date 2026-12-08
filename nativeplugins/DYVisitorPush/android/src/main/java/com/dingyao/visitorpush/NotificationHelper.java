package com.dingyao.visitorpush;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.os.Build;
import android.service.notification.StatusBarNotification;
import android.text.TextUtils;
import android.util.Log;

import androidx.core.app.NotificationCompat;

import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * 通知构建与渠道管理。
 * Android 8+ 必须创建 NotificationChannel；Android 13+ 需要 POST_NOTIFICATIONS 运行时权限。
 */
public final class NotificationHelper {

    private static final String TAG = "DYVisitorPush";

    /** 通知点击时携带 payload 的 extra key */
    static final String EXTRA_PAYLOAD = "dy_visitor_push_payload";

    private static final AtomicInteger FALLBACK_NOTIFICATION_ID = new AtomicInteger(1000);

    private NotificationHelper() {
    }

    public static void ensureChannel(Context context, VisitorPushConfig config) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        if (manager.getNotificationChannel(config.channelId) != null) return;

        NotificationChannel channel = new NotificationChannel(
                config.channelId, config.channelName, NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription("访客消息提醒");
        channel.enableLights(true);
        channel.enableVibration(true);
        manager.createNotificationChannel(channel);
    }

    public static boolean areNotificationsEnabled(Context context) {
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            return manager.areNotificationsEnabled();
        }
        return true;
    }

    /**
     * 构建并展示访客消息通知。
     *
     * @return 是否成功交给系统通知栏
     */
    public static boolean show(Context context, Map<String, String> payload, VisitorPushConfig config) {
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return false;
        if (!areNotificationsEnabled(context)) {
            Log.w(TAG, "应用通知被关闭（未授予 POST_NOTIFICATIONS 或用户关闭），跳过展示");
            return false;
        }

        ensureChannel(context, config);

        int notificationId = resolveNotificationId(payload);
        String payloadJson = JsonCodec.toJson(payload);
        String title = firstNonEmpty(payload, "title", "senderName", "nickname", "visitorName");
        if (TextUtils.isEmpty(title)) title = "访客消息";
        String content = firstNonEmpty(payload, "content", "body", "message", "text");
        if (TextUtils.isEmpty(content)) content = "您有一条新的访客消息";

        int pendingIntentFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            pendingIntentFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent contentIntent = PendingIntent.getBroadcast(
                context,
                notificationId,
                NotificationClickReceiver.buildIntent(context, notificationId, payloadJson),
                pendingIntentFlags);

        Notification notification = new NotificationCompat.Builder(context, config.channelId)
                .setSmallIcon(resolveSmallIcon(context))
                .setContentTitle(title)
                .setContentText(content)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(content))
                .setContentIntent(contentIntent)
                .setAutoCancel(true)
                .setShowWhen(true)
                .setWhen(System.currentTimeMillis())
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .build();

        try {
            manager.notify(notificationId, notification);
            return true;
        } catch (Throwable t) {
            Log.e(TAG, "展示通知失败", t);
            return false;
        }
    }

    /** 关闭通知开关时清理本插件渠道已展示的通知，避免残留 */
    public static void cancelVisitorNotifications(Context context, VisitorPushConfig config) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        try {
            StatusBarNotification[] active = manager.getActiveNotifications();
            if (active == null) return;
            for (StatusBarNotification item : active) {
                if (item.getNotification() == null) continue;
                if (!config.channelId.equals(item.getNotification().getChannelId())) continue;
                manager.cancel(item.getId());
            }
        } catch (Throwable t) {
            Log.w(TAG, "清理访客通知失败", t);
        }
    }

    private static int resolveNotificationId(Map<String, String> payload) {
        String rawId = firstNonEmpty(payload, "messageId", "msgId", "id");
        if (!TextUtils.isEmpty(rawId)) {
            int id = rawId.hashCode() & 0x7fffffff;
            if (id != 0) return id;
        }
        return FALLBACK_NOTIFICATION_ID.incrementAndGet();
    }

    private static int resolveSmallIcon(Context context) {
        try {
            int icon = context.getApplicationInfo().icon;
            if (icon != 0) return icon;
        } catch (Throwable ignored) {
        }
        return android.R.drawable.sym_def_app_icon;
    }

    private static String firstNonEmpty(Map<String, String> payload, String... keys) {
        for (String key : keys) {
            String value = payload.get(key);
            if (!TextUtils.isEmpty(value) && value.trim().length() > 0) return value.trim();
        }
        return "";
    }
}
