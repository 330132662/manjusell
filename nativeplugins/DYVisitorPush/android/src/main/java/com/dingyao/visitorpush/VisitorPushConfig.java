package com.dingyao.visitorpush;

import android.content.Context;
import android.content.SharedPreferences;
import android.text.TextUtils;

import java.util.ArrayList;
import java.util.List;

/**
 * 插件配置。
 *
 * <p>配置会持久化到 SharedPreferences，目的有两个：
 * 1. 推送进程被系统冷启动时（JS 尚未执行 init），推送接收层仍能读取角色字段配置并同步完成过滤；
 * 2. Firebase 参数也一并持久化，供 ContentProvider 在进程启动时手动初始化 FirebaseApp。</p>
 */
public final class VisitorPushConfig {

    static final String PREFS_NAME = "dy_visitor_push";

    private static final String KEY_ROLE_FIELD = "role_field";
    private static final String KEY_VISITOR_VALUE = "visitor_value";
    private static final String KEY_SHOW_IN_FOREGROUND = "show_in_foreground";
    private static final String KEY_ENABLED = "enabled";
    private static final String KEY_CHANNEL_ID = "channel_id";
    private static final String KEY_CHANNEL_NAME = "channel_name";
    private static final String KEY_FIREBASE_APP_ID = "firebase_app_id";
    private static final String KEY_FIREBASE_API_KEY = "firebase_api_key";
    private static final String KEY_FIREBASE_PROJECT_ID = "firebase_project_id";
    private static final String KEY_FIREBASE_SENDER_ID = "firebase_sender_id";

    public static final String DEFAULT_ROLE_FIELD = "senderRole";
    public static final String DEFAULT_VISITOR_VALUE = "visitor";
    public static final String DEFAULT_CHANNEL_ID = "dy_visitor_message";
    public static final String DEFAULT_CHANNEL_NAME = "访客消息";

    /** payload 中表示发送者角色的字段名 */
    public String roleField = DEFAULT_ROLE_FIELD;
    /** 表示「访客」的角色值，支持用逗号或竖线分隔多个值 */
    public String visitorValue = DEFAULT_VISITOR_VALUE;
    /** 应用在前台时是否也展示通知，默认不展示 */
    public boolean showInForeground = false;
    /** 通知总开关 */
    public boolean enabled = true;
    public String channelId = DEFAULT_CHANNEL_ID;
    public String channelName = DEFAULT_CHANNEL_NAME;

    public String firebaseApplicationId = "";
    public String firebaseApiKey = "";
    public String firebaseProjectId = "";
    public String firebaseSenderId = "";

    private VisitorPushConfig() {
    }

    public static VisitorPushConfig load(Context context) {
        VisitorPushConfig config = new VisitorPushConfig();
        SharedPreferences prefs = prefs(context);
        config.roleField = prefs.getString(KEY_ROLE_FIELD, DEFAULT_ROLE_FIELD);
        config.visitorValue = prefs.getString(KEY_VISITOR_VALUE, DEFAULT_VISITOR_VALUE);
        config.showInForeground = prefs.getBoolean(KEY_SHOW_IN_FOREGROUND, false);
        config.enabled = prefs.getBoolean(KEY_ENABLED, true);
        config.channelId = prefs.getString(KEY_CHANNEL_ID, DEFAULT_CHANNEL_ID);
        config.channelName = prefs.getString(KEY_CHANNEL_NAME, DEFAULT_CHANNEL_NAME);
        config.firebaseApplicationId = prefs.getString(KEY_FIREBASE_APP_ID, "");
        config.firebaseApiKey = prefs.getString(KEY_FIREBASE_API_KEY, "");
        config.firebaseProjectId = prefs.getString(KEY_FIREBASE_PROJECT_ID, "");
        config.firebaseSenderId = prefs.getString(KEY_FIREBASE_SENDER_ID, "");

        if (TextUtils.isEmpty(config.roleField)) config.roleField = DEFAULT_ROLE_FIELD;
        if (TextUtils.isEmpty(config.visitorValue)) config.visitorValue = DEFAULT_VISITOR_VALUE;
        if (TextUtils.isEmpty(config.channelId)) config.channelId = DEFAULT_CHANNEL_ID;
        if (TextUtils.isEmpty(config.channelName)) config.channelName = DEFAULT_CHANNEL_NAME;
        return config;
    }

    public void save(Context context) {
        prefs(context).edit()
                .putString(KEY_ROLE_FIELD, roleField)
                .putString(KEY_VISITOR_VALUE, visitorValue)
                .putBoolean(KEY_SHOW_IN_FOREGROUND, showInForeground)
                .putBoolean(KEY_ENABLED, enabled)
                .putString(KEY_CHANNEL_ID, channelId)
                .putString(KEY_CHANNEL_NAME, channelName)
                .putString(KEY_FIREBASE_APP_ID, firebaseApplicationId)
                .putString(KEY_FIREBASE_API_KEY, firebaseApiKey)
                .putString(KEY_FIREBASE_PROJECT_ID, firebaseProjectId)
                .putString(KEY_FIREBASE_SENDER_ID, firebaseSenderId)
                .apply();
    }

    static SharedPreferences prefs(Context context) {
        return context.getApplicationContext()
                .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public boolean hasFirebaseConfig() {
        // FCM 手动初始化至少需要 applicationId + apiKey + senderId
        return !TextUtils.isEmpty(firebaseApplicationId)
                && !TextUtils.isEmpty(firebaseApiKey)
                && !TextUtils.isEmpty(firebaseSenderId);
    }

    /**
     * 角色值是否匹配「访客」。
     * 角色值支持多个候选项（如 "visitor,guest"），逐项忽略大小写比较。
     */
    public boolean isVisitorRole(String role) {
        if (TextUtils.isEmpty(role)) return false;
        for (String candidate : splitValues(visitorValue)) {
            if (role.equalsIgnoreCase(candidate)) return true;
        }
        return false;
    }

    private static List<String> splitValues(String raw) {
        List<String> values = new ArrayList<>();
        if (TextUtils.isEmpty(raw)) return values;
        String[] parts = raw.split("[,，|]");
        for (String part : parts) {
            String trimmed = part.trim();
            if (!trimmed.isEmpty()) values.add(trimmed);
        }
        return values;
    }
}
