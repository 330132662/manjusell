# UniModule 由 HBuilderX 运行基座按类名反射创建，禁止混淆/裁剪
-keep public class * extends io.dcloud.feature.uniapp.common.UniModule { *; }

# 插件自身类全部保留，避免宿主开启 R8 后反射/清单组件被优化
-keep public class com.dingyao.visitorpush.** { *; }
