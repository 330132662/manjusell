package com.dingyao.visitorpush;

import android.content.Context;

import java.util.Map;

/**
 * 推送接收层的抽象入口，与具体推送通道解耦。
 *
 * <p>FCM 适配器（{@code DYFirebaseMessagingService}）在收到消息后调用该入口；
 * 如果后续替换为华为 / 小米 / OPPO / vivo 等厂商通道，或自建长连接透传，
 * 只需在对应通道收到消息的地方调用本接口，无需改动「角色过滤 + 通知构建」逻辑。</p>
 */
public interface PushMessageReceiver {

    /**
     * @param context 任意 Context，内部会转成 ApplicationContext
     * @param payload 推送 payload（data-only 消息的键值对）
     * @param channel 通道标识，如 fcm / huawei / xiaomi / socket，仅用于日志排查
     */
    void onReceivePush(Context context, Map<String, String> payload, String channel);
}
