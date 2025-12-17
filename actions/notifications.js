// Server actions for user notification settings and test email functionality
"use server";

import { auth } from "@clerk/nextjs/server";
import { db } from "@/lib/prisma";

export async function getNotificationSettings() {
  try {
    const { userId } = await auth();
    if (!userId) {
      throw new Error("User not authenticated");
    }

    const user = await db.user.findUnique({
      where: { clerkUserId: userId },
      include: { notifications: true },
    });

    if (!user) {
      throw new Error("User not found");
    }

    if (!user.notifications) {
      return {
        emailNotifications: true,
        budgetAlerts: true,
        monthlyReports: true,
        transactionAlerts: false,
        lowBalanceAlerts: true,
        weeklyReports: false,
        budgetAlertThreshold: 80,
        lowBalanceThreshold: 100,
        reportFrequency: "MONTHLY",
        alertFrequency: "REALTIME",
      };
    }

    const lowBalanceThreshold = typeof user.notifications.lowBalanceThreshold === "object" && 
      user.notifications.lowBalanceThreshold?.toNumber
      ? user.notifications.lowBalanceThreshold.toNumber()
      : user.notifications.lowBalanceThreshold;

    return {
      emailNotifications: user.notifications.emailNotifications,
      budgetAlerts: user.notifications.budgetAlerts,
      monthlyReports: user.notifications.monthlyReports,
      transactionAlerts: user.notifications.transactionAlerts,
      lowBalanceAlerts: user.notifications.lowBalanceAlerts,
      weeklyReports: user.notifications.weeklyReports,
      budgetAlertThreshold: user.notifications.budgetAlertThreshold,
      lowBalanceThreshold: lowBalanceThreshold,
      reportFrequency: user.notifications.reportFrequency,
      alertFrequency: user.notifications.alertFrequency,
    };
  } catch (error) {
    console.error("Error fetching notification settings:", error);
    throw new Error("Failed to fetch notification settings");
  }
}

export async function updateNotificationSettings(settings) {
  try {
    const { userId } = await auth();
    if (!userId) {
      throw new Error("User not authenticated");
    }

    const user = await db.user.findUnique({
      where: { clerkUserId: userId },
      include: { notifications: true },
    });

    if (!user) {
      throw new Error("User not found");
    }

    const updatedSettings = await db.notificationSettings.upsert({
      where: { userId: user.id },
      update: {
        emailNotifications: settings.emailNotifications,
        budgetAlerts: settings.budgetAlerts,
        monthlyReports: settings.monthlyReports,
        transactionAlerts: settings.transactionAlerts,
        lowBalanceAlerts: settings.lowBalanceAlerts,
        weeklyReports: settings.weeklyReports,
        budgetAlertThreshold: settings.budgetAlertThreshold,
        lowBalanceThreshold: settings.lowBalanceThreshold,
        reportFrequency: settings.reportFrequency,
        alertFrequency: settings.alertFrequency,
      },
      create: {
        userId: user.id,
        emailNotifications: settings.emailNotifications,
        budgetAlerts: settings.budgetAlerts,
        monthlyReports: settings.monthlyReports,
        transactionAlerts: settings.transactionAlerts,
        lowBalanceAlerts: settings.lowBalanceAlerts,
        weeklyReports: settings.weeklyReports,
        budgetAlertThreshold: settings.budgetAlertThreshold,
        lowBalanceThreshold: settings.lowBalanceThreshold,
        reportFrequency: settings.reportFrequency,
        alertFrequency: settings.alertFrequency,
      },
    });

    const serialized = {
      ...updatedSettings,
      lowBalanceThreshold: typeof updatedSettings.lowBalanceThreshold === "object" && 
        updatedSettings.lowBalanceThreshold?.toNumber
        ? updatedSettings.lowBalanceThreshold.toNumber()
        : updatedSettings.lowBalanceThreshold,
    };

    return { success: true, data: serialized };
  } catch (error) {
    console.error("Error updating notification settings:", error);
    return { success: false, error: error.message };
  }
}

export async function sendTestNotification() {
  try {
    const { userId } = await auth();
    if (!userId) {
      throw new Error("User not authenticated");
    }

    const user = await db.user.findUnique({
      where: { clerkUserId: userId },
      include: { notifications: true },
    });

    if (!user || !user.notifications?.emailNotifications) {
      throw new Error("Email notifications are disabled");
    }

    const { sendEmail } = await import("@/actions/send-email");
    const EmailTemplate = (await import("@/emails/template")).default;

    const result = await sendEmail({
      to: user.email,
      subject: "Test Notification - Stash Finance App",
      react: EmailTemplate({
        userName: user.name || "User",
        type: "test-notification",
        data: {
          message:
            "This is a test notification to verify your email settings are working correctly.",
        },
      }),
    });

    if (!result.success) {
      throw new Error(result.error?.message || "Failed to send test email");
    }

    return { success: true, data: result };
  } catch (error) {
    console.error("Error sending test notification:", error);
    return { success: false, error: error.message };
  }
}
