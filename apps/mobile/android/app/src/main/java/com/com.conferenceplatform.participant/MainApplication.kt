package com.conferenceplatform.participant

import android.app.Application
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.common.assets.ReactFontManager
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          // add(MyReactNativePackage())
          add(ForegroundNotificationPackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    createNotificationChannels()
    registerTypographyFonts()
    loadReactNative(this)
  }

  private fun registerTypographyFonts() {
    val fontManager = ReactFontManager.getInstance()
    fontManager.addCustomFont(this, "PlusJakartaSans-Regular", R.font.plus_jakarta_sans_regular)
    fontManager.addCustomFont(this, "PlusJakartaSans-Medium", R.font.plus_jakarta_sans_medium)
    fontManager.addCustomFont(this, "PlusJakartaSans-SemiBold", R.font.plus_jakarta_sans_semibold)
    fontManager.addCustomFont(this, "PlusJakartaSans-Bold", R.font.plus_jakarta_sans_bold)
    fontManager.addCustomFont(this, "PlusJakartaSans-ExtraBold", R.font.plus_jakarta_sans_extrabold)
  }

  private fun createNotificationChannels() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return

    val channels = listOf(
      NotificationChannel("conference_announcements", "Conference Announcements", NotificationManager.IMPORTANCE_HIGH).apply {
        description = "Broadcasts, important updates, and urgent alerts from conference organizers"
        enableVibration(true)
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      },
      NotificationChannel("schedule_updates", "Schedule & Programme Updates", NotificationManager.IMPORTANCE_HIGH).apply {
        description = "Session timing changes, room reassignments, and cancellations"
        enableVibration(true)
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      },
      NotificationChannel("session_reminders", "Session Reminders", NotificationManager.IMPORTANCE_HIGH).apply {
        description = "Reminders for bookmarked sessions starting soon"
        enableVibration(true)
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      },
      NotificationChannel("transport_alerts", "Transport & Logistics", NotificationManager.IMPORTANCE_HIGH).apply {
        description = "Shuttle arrivals, vehicle changes, and airport transfer status updates"
        enableVibration(true)
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      },
      NotificationChannel("support_updates", "Helpdesk & Support Updates", NotificationManager.IMPORTANCE_DEFAULT).apply {
        description = "Staff responses and resolution status updates on support tickets"
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      },
      NotificationChannel("general_notifications", "General Notifications", NotificationManager.IMPORTANCE_HIGH).apply {
        description = "General conference notifications and administrative alerts"
        enableVibration(true)
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      },
    )

    getSystemService(NotificationManager::class.java).createNotificationChannels(channels)
  }
}
