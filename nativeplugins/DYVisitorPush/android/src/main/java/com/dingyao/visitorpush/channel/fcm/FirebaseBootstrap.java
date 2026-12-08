package com.dingyao.visitorpush.channel.fcm;

import android.content.Context;
import android.content.SharedPreferences;
import android.text.TextUtils;
import android.util.Log;

import com.dingyao.visitorpush.VisitorPushConfig;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.messaging.FirebaseMessaging;

/**
 * Firebase 手动初始化器（不依赖 google-services.json）。
 *
 * <p>HBuilderX 云打包只消费插件的 aar，不会为主工程应用 com.google.gms.google-services 插件，
 * 因此插件目录下的 google-services.json 不会生成 google_app_id 等资源。这里改为从 SharedPreferences
 * 读取 init 时传入的 Firebase 参数，手动构造 FirebaseOptions 并初始化 FirebaseApp。</p>
 */
public final class FirebaseBootstrap {

    private static final String TAG = "DYVisitorPush";
    private static final String PREFS_NAME = "dy_visitor_push_fcm";
    private static final String KEY_TOKEN = "fcm_token";

    private static volatile boolean sInitialized;

    public interface TokenCallback {
        void onSuccess(String token);

        void onError(String message);
    }

    private FirebaseBootstrap() {
    }

    public static synchronized boolean ensureInitialized(Context context, VisitorPushConfig config) {
        if (sInitialized) return true;
        if (config == null || !config.hasFirebaseConfig()) {
            Log.w(TAG, "未配置 Firebase 参数，跳过初始化（请通过 init 的 firebase 字段传入）");
            return false;
        }

        Context appContext = context.getApplicationContext();
        try {
            if (FirebaseApp.getApps(appContext).isEmpty()) {
                FirebaseOptions.Builder builder = new FirebaseOptions.Builder()
                        .setApplicationId(config.firebaseApplicationId)
                        .setApiKey(config.firebaseApiKey)
                        .setGcmSenderId(config.firebaseSenderId);
                if (!TextUtils.isEmpty(config.firebaseProjectId)) {
                    builder.setProjectId(config.firebaseProjectId);
                }
                FirebaseApp.initializeApp(appContext, builder.build());
                Log.i(TAG, "FirebaseApp 手动初始化完成");
            }
            sInitialized = true;
            // 预热 token（失败只记录日志，不影响其他推送通道）
            requestToken(appContext, null);
            return true;
        } catch (Throwable t) {
            Log.e(TAG, "FirebaseApp 初始化失败", t);
            return false;
        }
    }

    public static void requestToken(final Context context, final TokenCallback callback) {
        try {
            FirebaseMessaging.getInstance().getToken()
                    .addOnCompleteListener(task -> {
                        if (task.isSuccessful() && task.getResult() != null) {
                            String token = task.getResult();
                            saveToken(context, token);
                            Log.i(TAG, "获取 FCM token 成功");
                            if (callback != null) callback.onSuccess(token);
                        } else {
                            String message = task.getException() == null
                                    ? "unknown" : String.valueOf(task.getException().getMessage());
                            Log.w(TAG, "获取 FCM token 失败: " + message);
                            if (callback != null) callback.onError(message);
                        }
                    });
        } catch (Throwable t) {
            Log.e(TAG, "获取 FCM token 异常", t);
            if (callback != null) callback.onError(String.valueOf(t.getMessage()));
        }
    }

    public static void saveToken(Context context, String token) {
        if (context == null || TextUtils.isEmpty(token)) return;
        prefs(context).edit().putString(KEY_TOKEN, token).apply();
    }

    public static String getSavedToken(Context context) {
        if (context == null) return "";
        return prefs(context).getString(KEY_TOKEN, "");
    }

    private static SharedPreferences prefs(Context context) {
        return context.getApplicationContext()
                .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }
}
