package com.dingyao.visitorpush;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.ContextWrapper;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Log;

import com.alibaba.fastjson.JSONObject;
import com.dingyao.visitorpush.channel.fcm.FirebaseBootstrap;

import io.dcloud.feature.uniapp.annotation.UniJSMethod;
import io.dcloud.feature.uniapp.bridge.UniJSCallback;
import io.dcloud.feature.uniapp.common.UniModule;

/**
 * 访客消息推送原生模块。
 *
 * <p>JS 侧通过 {@code uni.requireNativePlugin("DYVisitorPush")} 获取实例。</p>
 */
public class DYVisitorPushModule extends UniModule {

    private static final String TAG = "DYVisitorPush";
    private static final int REQUEST_CODE_NOTIFICATION = 0x5751;

    /**
     * 初始化插件。
     *
     * <p>options 支持：roleField / visitorValue / showInForeground / enabled /
     * channelId / channelName / firebase{applicationId, apiKey, projectId, senderId}</p>
     */
    @UniJSMethod
    public void init(JSONObject options, UniJSCallback callback) {
        Context context = getAppContext();
        if (context == null) {
            invoke(callback, errorResult("context is null"));
            return;
        }

        VisitorPushConfig config = VisitorPushConfig.load(context);
        if (options != null) {
            config.roleField = readString(options, "roleField", config.roleField);
            config.visitorValue = readString(options, "visitorValue", config.visitorValue);
            if (options.containsKey("showInForeground")) {
                config.showInForeground = options.getBooleanValue("showInForeground");
            }
            if (options.containsKey("enabled")) {
                config.enabled = options.getBooleanValue("enabled");
            }
            config.channelId = readString(options, "channelId", config.channelId);
            config.channelName = readString(options, "channelName", config.channelName);

            JSONObject firebase = options.getJSONObject("firebase");
            if (firebase != null) {
                config.firebaseApplicationId = readString(firebase, "applicationId", config.firebaseApplicationId);
                config.firebaseApiKey = readString(firebase, "apiKey", config.firebaseApiKey);
                config.firebaseProjectId = readString(firebase, "projectId", config.firebaseProjectId);
                config.firebaseSenderId = readString(firebase, "senderId", config.firebaseSenderId);
            }
        }
        config.save(context);

        ForegroundTracker.install(context);
        NotificationHelper.ensureChannel(context, config);
        boolean firebaseReady = FirebaseBootstrap.ensureInitialized(context, config);

        JSONObject result = new JSONObject();
        result.put("success", true);
        result.put("enabled", config.enabled);
        result.put("roleField", config.roleField);
        result.put("visitorValue", config.visitorValue);
        result.put("showInForeground", config.showInForeground);
        result.put("firebaseReady", firebaseReady);
        result.put("notificationPermissionGranted", hasNotificationPermission(context));
        invoke(callback, result);
    }

    /** 动态开启 / 关闭访客消息通知 */
    @UniJSMethod
    public void setEnabled(boolean enable, UniJSCallback callback) {
        Context context = getAppContext();
        if (context == null) {
            invoke(callback, errorResult("context is null"));
            return;
        }

        VisitorPushConfig config = VisitorPushConfig.load(context);
        config.enabled = enable;
        config.save(context);

        if (!enable) {
            NotificationHelper.cancelVisitorNotifications(context, config);
        }

        JSONObject result = new JSONObject();
        result.put("success", true);
        result.put("enabled", enable);
        invoke(callback, result);
    }

    /** Android 13+ 运行时申请通知权限（低版本直接返回已授权） */
    @UniJSMethod(uiThread = true)
    public void requestNotificationPermission(UniJSCallback callback) {
        Context context = getAppContext();
        if (context == null) {
            invoke(callback, errorResult("context is null"));
            return;
        }

        JSONObject result = new JSONObject();
        result.put("success", true);

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            result.put("granted", true);
            result.put("requested", false);
            invoke(callback, result);
            return;
        }

        if (hasNotificationPermission(context)) {
            result.put("granted", true);
            result.put("requested", false);
            invoke(callback, result);
            return;
        }

        Activity activity = findActivity();
        if (activity == null) {
            result.put("granted", false);
            result.put("requested", false);
            result.put("reason", "no_activity");
            invoke(callback, result);
            return;
        }

        try {
            activity.requestPermissions(
                    new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQUEST_CODE_NOTIFICATION);
            result.put("granted", false);
            result.put("requested", true);
        } catch (Throwable t) {
            Log.e(TAG, "申请通知权限失败", t);
            result.put("granted", false);
            result.put("requested", false);
            result.put("reason", String.valueOf(t.getMessage()));
        }
        // 权限结果异步返回，JS 可在页面 onShow 时调用 isNotificationEnabled 复查
        invoke(callback, result);
    }

    /** 查询通知权限 / 通知开关状态 */
    @UniJSMethod
    public void isNotificationEnabled(UniJSCallback callback) {
        Context context = getAppContext();
        if (context == null) {
            invoke(callback, errorResult("context is null"));
            return;
        }
        boolean granted = hasNotificationPermission(context);
        JSONObject result = new JSONObject();
        result.put("success", true);
        result.put("granted", granted);
        result.put("enabled", granted && NotificationHelper.areNotificationsEnabled(context));
        invoke(callback, result);
    }

    /** 获取当前设备 FCM token（供业务后端登记推送目标） */
    @UniJSMethod
    public void getToken(final UniJSCallback callback) {
        final Context context = getAppContext();
        if (context == null) {
            invoke(callback, errorResult("context is null"));
            return;
        }
        VisitorPushConfig config = VisitorPushConfig.load(context);
        if (!FirebaseBootstrap.ensureInitialized(context, config)) {
            invoke(callback, errorResult("firebase_not_initialized"));
            return;
        }
        FirebaseBootstrap.requestToken(context, new FirebaseBootstrap.TokenCallback() {
            @Override
            public void onSuccess(String token) {
                JSONObject result = new JSONObject();
                result.put("success", true);
                result.put("token", token);
                invoke(callback, result);
            }

            @Override
            public void onError(String message) {
                invoke(callback, errorResult(message));
            }
        });
    }

    /** 注册通知点击回调，payload 原样回传给 JS，由 JS 决定跳转页面 */
    @UniJSMethod
    public void onNotificationClick(UniJSCallback callback) {
        Context context = getAppContext();
        if (context == null) {
            Log.w(TAG, "onNotificationClick 注册失败：context 为空");
            return;
        }
        ClickEventBridge.register(context, callback);
    }

    private Context getAppContext() {
        if (mUniSDKInstance == null) return null;
        Context context = mUniSDKInstance.getContext();
        if (context == null) return null;
        Context appContext = context.getApplicationContext();
        return appContext != null ? appContext : context;
    }

    private Activity findActivity() {
        if (mUniSDKInstance == null) return null;
        Context context = mUniSDKInstance.getContext();
        int guard = 0;
        while (context instanceof ContextWrapper && guard++ < 20) {
            if (context instanceof Activity) return (Activity) context;
            context = ((ContextWrapper) context).getBaseContext();
        }
        return context instanceof Activity ? (Activity) context : null;
    }

    private static boolean hasNotificationPermission(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return true;
        if (context == null) return false;
        try {
            return context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                    == PackageManager.PERMISSION_GRANTED;
        } catch (Throwable t) {
            return false;
        }
    }

    private static String readString(JSONObject source, String key, String fallback) {
        if (source == null) return fallback;
        String value = source.getString(key);
        return value == null || value.trim().isEmpty() ? fallback : value.trim();
    }

    private static JSONObject errorResult(String message) {
        JSONObject result = new JSONObject();
        result.put("success", false);
        result.put("error", message);
        return result;
    }

    private static void invoke(UniJSCallback callback, JSONObject result) {
        if (callback != null) callback.invoke(result);
    }
}
