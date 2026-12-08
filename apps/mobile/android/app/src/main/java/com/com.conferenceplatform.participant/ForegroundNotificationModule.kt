package com.conferenceplatform.participant

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.Build
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class ForegroundNotificationModule(
  private val appContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(appContext) {

  override fun getName(): String = "ForegroundNotification"

  @ReactMethod
  fun display(title: String, body: String, channelId: String) {
    val notificationManager =
      appContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
      notificationManager.getNotificationChannel(channelId) == null
    ) {
      notificationManager.createNotificationChannel(
        NotificationChannel(
          channelId,
          "Conference Notifications",
          NotificationManager.IMPORTANCE_HIGH,
        ),
      )
    }

    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(appContext, channelId)
    } else {
      Notification.Builder(appContext)
        .setPriority(Notification.PRIORITY_HIGH)
        .setDefaults(Notification.DEFAULT_ALL)
    }

    val notification = builder
      .setSmallIcon(android.R.drawable.ic_dialog_info)
      .setContentTitle(title)
      .setContentText(body)
      .setStyle(Notification.BigTextStyle().bigText(body))
      .setAutoCancel(true)
      .setCategory(Notification.CATEGORY_MESSAGE)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .build()

    notificationManager.notify((System.currentTimeMillis() % Int.MAX_VALUE).toInt(), notification)
  }
}

class ForegroundNotificationPackage : com.facebook.react.ReactPackage {
  override fun createNativeModules(
    reactContext: ReactApplicationContext,
  ): List<com.facebook.react.bridge.NativeModule> = listOf(ForegroundNotificationModule(reactContext))

  override fun createViewManagers(
    reactContext: ReactApplicationContext,
  ): List<com.facebook.react.uimanager.ViewManager<*, *>> = emptyList()
}
