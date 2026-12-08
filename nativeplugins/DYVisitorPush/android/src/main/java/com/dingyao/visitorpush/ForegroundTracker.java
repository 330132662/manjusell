package com.dingyao.visitorpush;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.Application;
import android.content.Context;
import android.os.Bundle;
import android.util.Log;

import java.util.concurrent.atomic.AtomicInteger;

/**
 * 前台状态跟踪。
 *
 * <p>通过 Application 的 ActivityLifecycleCallbacks 统计处于 started 状态的 Activity 数量；
 * 在插件 ContentProvider 启动时注册，保证不依赖 JS 层即可判断前台/后台。</p>
 */
public final class ForegroundTracker implements Application.ActivityLifecycleCallbacks {

    private static final String TAG = "DYVisitorPush";
    private static volatile ForegroundTracker sInstance;

    private final AtomicInteger startedCount = new AtomicInteger(0);
    private volatile boolean foreground;

    private ForegroundTracker(boolean initialForeground) {
        this.foreground = initialForeground;
        this.startedCount.set(initialForeground ? 1 : 0);
    }

    public static synchronized void install(Context context) {
        if (sInstance != null) return;
        Context appContext = context.getApplicationContext();
        if (!(appContext instanceof Application)) return;
        ForegroundTracker tracker = new ForegroundTracker(isForegroundByImportance());
        try {
            ((Application) appContext).registerActivityLifecycleCallbacks(tracker);
            sInstance = tracker;
        } catch (Throwable t) {
            Log.w(TAG, "注册前台状态监听失败", t);
        }
    }

    public static boolean isForeground() {
        ForegroundTracker tracker = sInstance;
        if (tracker != null) return tracker.foreground;
        // 极端情况下（ContentProvider 尚未初始化）退回系统进程重要性判断
        return isForegroundByImportance();
    }

    private static boolean isForegroundByImportance() {
        try {
            ActivityManager.RunningAppProcessInfo processInfo = new ActivityManager.RunningAppProcessInfo();
            ActivityManager.getMyMemoryState(processInfo);
            return processInfo.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND
                    || processInfo.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_VISIBLE;
        } catch (Throwable t) {
            return false;
        }
    }

    @Override
    public void onActivityStarted(Activity activity) {
        foreground = startedCount.incrementAndGet() > 0;
    }

    @Override
    public void onActivityStopped(Activity activity) {
        int count = startedCount.decrementAndGet();
        if (count < 0) {
            startedCount.set(0);
            count = 0;
        }
        foreground = count > 0;
    }

    @Override
    public void onActivityCreated(Activity activity, Bundle savedInstanceState) {
    }

    @Override
    public void onActivityResumed(Activity activity) {
    }

    @Override
    public void onActivityPaused(Activity activity) {
    }

    @Override
    public void onActivitySaveInstanceState(Activity activity, Bundle outState) {
    }

    @Override
    public void onActivityDestroyed(Activity activity) {
    }
}
