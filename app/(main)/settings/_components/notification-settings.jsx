"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  Bell,
  Mail,
  AlertTriangle,
  TrendingUp,
  DollarSign,
  Calendar,
  Send,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import useFetch from "@/hooks/use-fetch";
import {
  getNotificationSettings,
  updateNotificationSettings,
  sendTestNotification,
} from "@/actions/notifications";

const notificationSchema = z.object({
  emailNotifications: z.boolean(),
  budgetAlerts: z.boolean(),
  monthlyReports: z.boolean(),
  transactionAlerts: z.boolean(),
  lowBalanceAlerts: z.boolean(),
  weeklyReports: z.boolean(),
  budgetAlertThreshold: z.number().min(1).max(100),
  lowBalanceThreshold: z.number().min(0),
  reportFrequency: z.enum(["DAILY", "WEEKLY", "MONTHLY"]),
  alertFrequency: z.enum(["REALTIME", "DAILY", "WEEKLY"]),
});

export function NotificationSettings() {
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(notificationSchema),
    defaultValues: {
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
    },
  });

  const {
    loading: updateLoading,
    fn: updateFn,
    data: updateResult,
  } = useFetch(updateNotificationSettings);

  const {
    loading: testLoading,
    fn: testFn,
    data: testResult,
  } = useFetch(sendTestNotification);

  // Load settings on component mount
  useEffect(() => {
    const loadSettings = async () => {
      try {
        setIsLoading(true);
        const settings = await getNotificationSettings();

        // Set form values
        Object.entries(settings).forEach(([key, value]) => {
          setValue(key, value);
        });
      } catch (error) {
        console.error("Error loading settings:", error);
        toast.error("Failed to load notification settings");
      } finally {
        setIsLoading(false);
      }
    };

    loadSettings();
  }, [setValue]);

  // Handle settings update
  useEffect(() => {
    if (updateResult?.success && !updateLoading) {
      toast.success("Notification settings updated successfully!");
    } else if (updateResult?.error && !updateLoading) {
      toast.error("Failed to update settings: " + updateResult.error);
    }
  }, [updateResult, updateLoading]);

  // Handle test notification
  useEffect(() => {
    if (testResult?.success && !testLoading) {
      toast.success("Test notification sent successfully!");
    } else if (testResult?.error && !testLoading) {
      toast.error("Failed to send test notification: " + testResult.error);
    }
  }, [testResult, testLoading]);

  const onSubmit = async (data) => {
    setIsSaving(true);
    updateFn(data);
    setIsSaving(false);
  };

  const handleTestNotification = () => {
    testFn();
  };

  const emailNotifications = watch("emailNotifications");

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            <span className="ml-2">Loading notification settings...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Email Notifications Toggle */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            Email Notifications
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="emailNotifications">
                Enable Email Notifications
              </Label>
              <p className="text-sm text-muted-foreground">
                Receive email notifications for important events
              </p>
            </div>
            <Switch
              id="emailNotifications"
              checked={emailNotifications}
              onCheckedChange={(checked) =>
                setValue("emailNotifications", checked)
              }
            />
          </div>

          {emailNotifications && (
            <div className="ml-4 space-y-4 border-l-2 border-muted pl-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="budgetAlerts">Budget Alerts</Label>
                  <p className="text-sm text-muted-foreground">
                    Get notified when you reach your budget threshold
                  </p>
                </div>
                <Switch
                  id="budgetAlerts"
                  checked={watch("budgetAlerts")}
                  onCheckedChange={(checked) =>
                    setValue("budgetAlerts", checked)
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="monthlyReports">Monthly Reports</Label>
                  <p className="text-sm text-muted-foreground">
                    Receive monthly financial summaries
                  </p>
                </div>
                <Switch
                  id="monthlyReports"
                  checked={watch("monthlyReports")}
                  onCheckedChange={(checked) =>
                    setValue("monthlyReports", checked)
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="weeklyReports">Weekly Reports</Label>
                  <p className="text-sm text-muted-foreground">
                    Receive weekly financial summaries
                  </p>
                </div>
                <Switch
                  id="weeklyReports"
                  checked={watch("weeklyReports")}
                  onCheckedChange={(checked) =>
                    setValue("weeklyReports", checked)
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="transactionAlerts">Transaction Alerts</Label>
                  <p className="text-sm text-muted-foreground">
                    Get notified for large transactions
                  </p>
                </div>
                <Switch
                  id="transactionAlerts"
                  checked={watch("transactionAlerts")}
                  onCheckedChange={(checked) =>
                    setValue("transactionAlerts", checked)
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="lowBalanceAlerts">Low Balance Alerts</Label>
                  <p className="text-sm text-muted-foreground">
                    Get notified when account balance is low
                  </p>
                </div>
                <Switch
                  id="lowBalanceAlerts"
                  checked={watch("lowBalanceAlerts")}
                  onCheckedChange={(checked) =>
                    setValue("lowBalanceAlerts", checked)
                  }
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Alert Thresholds */}
      {emailNotifications && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              Alert Thresholds
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="budgetAlertThreshold">
                  Budget Alert Threshold (%)
                </Label>
                <Input
                  id="budgetAlertThreshold"
                  type="number"
                  min="1"
                  max="100"
                  {...register("budgetAlertThreshold", { valueAsNumber: true })}
                />
                <p className="text-sm text-muted-foreground">
                  Receive alerts when you reach this percentage of your budget
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="lowBalanceThreshold">
                  Low Balance Threshold (₹)
                </Label>
                <Input
                  id="lowBalanceThreshold"
                  type="number"
                  min="0"
                  step="0.01"
                  {...register("lowBalanceThreshold", { valueAsNumber: true })}
                />
                <p className="text-sm text-muted-foreground">
                  Receive alerts when account balance falls below this amount
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Frequency Settings */}
      {emailNotifications && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Frequency Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="reportFrequency">Report Frequency</Label>
                <Select
                  value={watch("reportFrequency")}
                  onValueChange={(value) => setValue("reportFrequency", value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select frequency" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="DAILY">Daily</SelectItem>
                    <SelectItem value="WEEKLY">Weekly</SelectItem>
                    <SelectItem value="MONTHLY">Monthly</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="alertFrequency">Alert Frequency</Label>
                <Select
                  value={watch("alertFrequency")}
                  onValueChange={(value) => setValue("alertFrequency", value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select frequency" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="REALTIME">Real-time</SelectItem>
                    <SelectItem value="DAILY">Daily Digest</SelectItem>
                    <SelectItem value="WEEKLY">Weekly Digest</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Test Notification */}
      {emailNotifications && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Send className="h-5 w-5" />
              Test Notifications
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                Send a test notification to verify your email settings are
                working correctly.
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={handleTestNotification}
                disabled={testLoading}>
                {testLoading ? "Sending..." : "Send Test Notification"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Save Button */}
      <div className="flex justify-end space-x-4">
        <Button
          type="submit"
          disabled={updateLoading || isSaving}
          className="min-w-[120px]">
          {updateLoading || isSaving ? "Saving..." : "Save Settings"}
        </Button>
      </div>
    </form>
  );
}
