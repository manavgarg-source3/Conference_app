# Add project specific ProGuard rules here.

# React Native & Hermes
-keep class com.facebook.hermes.unicode.** { *; }
-keep class com.facebook.jni.** { *; }

# React Native Keychain (hardware keystore encryption)
-keep class com.oblador.keychain.** { *; }
-dontwarn com.oblador.keychain.**

# React Native Screens & Gesture/SafeArea
-keep class com.swmansion.rnscreens.** { *; }
-keep class com.th3rdwave.safeareacontext.** { *; }

# React Native WebView (QR scanner bridge)
-keep class com.reactnativecommunity.webview.** { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Firebase Messaging
-keep class com.google.firebase.messaging.** { *; }
-keep class io.invertase.firebase.** { *; }

# OkHttp / Networking
-dontwarn okhttp3.**
-dontwarn okio.**
-dontwarn javax.annotation.**
