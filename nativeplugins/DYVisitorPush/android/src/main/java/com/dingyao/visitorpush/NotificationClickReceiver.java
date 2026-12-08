package com.dingyao.visitorpush;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.text.TextUtils;
import android.util.Log;

/**
 * 通知点击接收器。
 *
 * <p>流程：暂存 payload → 若 JS 已注册回调则直接回调 → 拉起应用主 Activity，
 * 由 JS 层根据 payload 决定跳转到具体页面（例如访客会话页）。</p>
 */
public class NotificationClickReceiver extends BroadcastReceiver {

    private static final String TAG = "DYVisitorPush";
    private static final String ACTION_CLICK = "com.dingyao.visitorpush.NOTIFICATION_CLICK";
    private static final String EXTRA_NOTIFICATION_ID = "dy_visitor_push_notification_id";

    static Intent buildIntent(Context context, int notificationId, String payloadJson) {
        Intent intent = new Intent(ACTION_CLICK);
        intent.setClass(context, NotificationClickReceiver.class);
        intent.putExtra(NotificationHelper.EXTRA_PAYLOAD, payloadJson);
        intent.putExtra(EXTRA_NOTIFICATION_ID, notificationId);
        return intent;
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        Context appContext = context.getApplicationContext();

        cancelNotification(appContext, intent.getIntExtra(EXTRA_NOTIFICATION_ID, 0));

        String payloadJson = intent.getStringExtra(NotificationHelper.EXTRA_PAYLOAD);
        if (TextUtils.isEmpty(payloadJson)) return;

        // JS 在线时直接通过插件回调把 payload 交给 JS
        boolean delivered = ClickEventBridge.deliver(payloadJson);
        if (!delivered) {
            // 应用进程刚被拉起 / JS 尚未注册回调：先落盘，待 onNotificationClick 注册后补发
            ClickEventBridge.savePending(appContext, payloadJson);
        }

        launchMainActivity(appContext, payloadJson);
    }

    private void cancelNotification(Context context, int notificationId) {
        if (notificationId == 0) return;
        try {
            android.app.NotificationManager manager =
                    (android.app.NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager != null) manager.cancel(notificationId);
        } catch (Throwable t) {
            Log.w(TAG, "取消通知失败", t);
        }
    }

    private void launchMainActivity(Context context, String payloadJson) {
        try {
            Intent launchIntent = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
            if (launchIntent == null) {
                Log.w(TAG, "未找到应用主 Activity，无法拉起应用");
                return;
            }
            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_ACTIVITY_CLEAR_TOP
                    | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            launchIntent.putExtra(NotificationHelper.EXTRA_PAYLOAD, payloadJson);
            context.startActivity(launchIntent);
        } catch (Throwable t) {
            Log.w(TAG, "拉起应用主 Activity 失败", t);
        }
    }
}
