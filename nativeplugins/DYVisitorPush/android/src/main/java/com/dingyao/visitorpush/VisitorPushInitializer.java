package com.dingyao.visitorpush;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.util.Log;

import com.dingyao.visitorpush.channel.fcm.FirebaseBootstrap;

/**
 * 进程启动初始化器（ContentProvider 方式，随应用进程启动自动执行，无需 JS 调用）。
 *
 * <p>作用：
 * 1. 注册前台状态监听；
 * 2. 读取已持久化的配置，手动初始化 FirebaseApp。
 * 这样即使应用被推送消息冷启动、JS 尚未执行，FCM 接收层与角色过滤也能正常工作。</p>
 */
public class VisitorPushInitializer extends ContentProvider {

    private static final String TAG = "DYVisitorPush";

    @Override
    public boolean onCreate() {
        Context context = getContext();
        if (context != null) {
            Context appContext = context.getApplicationContext();
            try {
                ForegroundTracker.install(appContext);
                VisitorPushConfig config = VisitorPushConfig.load(appContext);
                FirebaseBootstrap.ensureInitialized(appContext, config);
            } catch (Throwable t) {
                // 插件初始化失败不能影响应用启动
                Log.w(TAG, "插件初始化异常", t);
            }
        }
        return true;
    }

    @Override
    public Cursor query(Uri uri, String[] projection, String selection, String[] selectionArgs, String sortOrder) {
        return null;
    }

    @Override
    public String getType(Uri uri) {
        return null;
    }

    @Override
    public Uri insert(Uri uri, ContentValues values) {
        return null;
    }

    @Override
    public int delete(Uri uri, String selection, String[] selectionArgs) {
        return 0;
    }

    @Override
    public int update(Uri uri, ContentValues values, String selection, String[] selectionArgs) {
        return 0;
    }
}
