package com.dingyao.visitorpush;

import java.util.Map;

/**
 * payload 与 JSON 字符串互转。
 * 序列化使用 Android 内置 org.json，反序列化使用运行基座内置的 fastjson（与 UniJSCallback 数据类型保持一致）。
 */
final class JsonCodec {

    private JsonCodec() {
    }

    static String toJson(Map<String, String> payload) {
        org.json.JSONObject object = new org.json.JSONObject();
        try {
            for (Map.Entry<String, String> entry : payload.entrySet()) {
                object.put(entry.getKey(), entry.getValue() == null ? "" : entry.getValue());
            }
        } catch (Throwable ignored) {
        }
        return object.toString();
    }

    static com.alibaba.fastjson.JSONObject parseObject(String json) {
        try {
            com.alibaba.fastjson.JSONObject parsed = com.alibaba.fastjson.JSONObject.parseObject(json);
            return parsed == null ? new com.alibaba.fastjson.JSONObject() : parsed;
        } catch (Throwable t) {
            com.alibaba.fastjson.JSONObject fallback = new com.alibaba.fastjson.JSONObject();
            fallback.put("raw", json);
            return fallback;
        }
    }
}
