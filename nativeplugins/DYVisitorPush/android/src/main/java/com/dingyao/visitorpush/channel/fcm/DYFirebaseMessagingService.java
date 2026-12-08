package com.dingyao.visitorpush.channel.fcm;

import com.dingyao.visitorpush.VisitorPushDispatcher;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.HashMap;
import java.util.Map;

/**
 * FCM 通道适配器示例。
 *
 * <p>收到消息后只做一件事：把 payload 交给 {@link VisitorPushDispatcher}，
 * 由其在原生层同步完成角色过滤与通知构建。</p>
 *
 * <p>替换为华为 / 小米等厂商通道时，只需在对应通道的消息回调里调用同一个入口
 * {@code VisitorPushDispatcher.getInstance().onReceivePush(context, payload, "huawei")}，
 * 角色过滤与通知逻辑无需修改。</p>
 *
 * <p>重要：服务端务必发送 <b>data-only</b> 消息（不要带 notification 节点）。
 * 带 notification 字段的消息在应用后台时会被 Firebase SDK 直接展示，
 * 不会回调 onMessageReceived，也就绕过了角色过滤。</p>
 */
public class DYFirebaseMessagingService extends FirebaseMessagingService {

    @Override
    public void onMessageReceived(RemoteMessage message) {
        Map<String, String> payload = new HashMap<>();
        if (message.getData() != null) {
            payload.putAll(message.getData());
        }

        // 说明：应用在前台时，即使消息带了 notification 节点也会回调到这里，
        // 此时把标题/内容并入 payload，供通知构建使用。
        RemoteMessage.Notification notification = message.getNotification();
        if (notification != null) {
            if (notification.getTitle() != null) payload.put("title", notification.getTitle());
            if (notification.getBody() != null) payload.put("content", notification.getBody());
        }

        VisitorPushDispatcher.getInstance().onReceivePush(this, payload, "fcm");
    }

    @Override
    public void onNewToken(String token) {
        FirebaseBootstrap.saveToken(this, token);
    }
}
