package com.dingyao.visitorpush;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.text.TextUtils;
import android.util.Log;

import io.dcloud.feature.uniapp.bridge.UniJSCallback;

/**
 * 通知点击事件桥接。
 *
 * <p>JS 通过 {@code onNotificationClick(callback)} 注册常驻回调；
 * 应用冷启动场景下点击事件会先暂存到 SharedPreferences，等 JS 注册后补发，避免丢事件。</p>
 */
final class ClickEventBridge {

    private static final String TAG = "DYVisitorPush";
    private static final String KEY_PENDING_CLICK = "pending_click";

    private static final Handler MAIN_HANDLER = new Handler(Looper.getMainLooper());
    private static volatile UniJSCallback sClickCallback;

    private ClickEventBridge() {
    }

    static void register(Context context, UniJSCallback callback) {
        sClickCallback = callback;

        SharedPreferences prefs = VisitorPushConfig.prefs(context);
        String pending = prefs.getString(KEY_PENDING_CLICK, null);
        if (!TextUtils.isEmpty(pending)) {
            prefs.edit().remove(KEY_PENDING_CLICK).apply();
            invoke(pending);
        }
    }

    /** @return 是否已把事件交给 JS 回调（false 表示 JS 还未注册，需要暂存） */
    static boolean deliver(String payloadJson) {
        if (TextUtils.isEmpty(payloadJson) || sClickCallback == null) return false;
        invoke(payloadJson);
        return true;
    }

    static void savePending(Context context, String payloadJson) {
        // 使用 commit 保证进程可能马上被回收时也能落盘
        VisitorPushConfig.prefs(context)
                .edit()
                .putString(KEY_PENDING_CLICK, payloadJson)
                .commit();
    }

    private static void invoke(final String payloadJson) {
        final UniJSCallback callback = sClickCallback;
        if (callback == null) return;
        MAIN_HANDLER.post(new Runnable() {
            @Override
            public void run() {
                try {
                    callback.invoke(JsonCodec.parseObject(payloadJson));
                } catch (Throwable t) {
                    Log.e(TAG, "回调通知点击事件失败", t);
                }
            }
        });
    }
}
