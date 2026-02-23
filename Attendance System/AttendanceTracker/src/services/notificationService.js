import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, Platform } from 'react-native';
import Constants from 'expo-constants';

class NotificationService {
  constructor() {
    this.NOTIFICATION_SETTINGS_KEY = 'notification_settings';
    this.SCHEDULED_NOTIFICATIONS_KEY = 'scheduled_notifications';
    this.isExpoGo = Constants.appOwnership === 'expo';
    this.notificationsSupported = !this.isExpoGo;
    this.hasWarnedAboutExpoGo = false;
    this.Notifications = null; // lazy-load to avoid Expo Go side effects
    this.defaultSettings = {
      checkInReminder: true,
      checkOutReminder: true,
      breakReminder: true,
      longBreakAlert: true,
      weeklyReport: true,
      soundEnabled: true,
      vibrationEnabled: true,
      reminderTime: '09:00', // Default reminder time
      breakAlertTime: 30, // Alert after 30 minutes of break
    };
  }

  async initialize() {
    try {
      if (!this.notificationsSupported) {
        this.warnExpoGoLimitation('Initializing notification service');
        await this.loadSettings();
        return false;
      }

      // Load the module only when supported to prevent Expo Go errors
      if (!this.Notifications) {
        // eslint-disable-next-line global-require
        this.Notifications = require('expo-notifications');
        // Configure notification behavior
        this.Notifications.setNotificationHandler({
          handleNotification: async () => ({
            shouldShowAlert: true,
            shouldPlaySound: true,
            shouldSetBadge: false,
          }),
        });
      }

      // Request notification permissions (will work for local notifications)
      try {
        const { status } = await this.Notifications.requestPermissionsAsync();
        if (status !== 'granted') {
          console.warn('Notification permissions not granted - using fallback alerts');
        }
      } catch (permissionError) {
        console.warn('Notification permissions not available - using fallback alerts');
      }

      // Load notification settings
      await this.loadSettings();
      
      // Set up notification listeners if supported
      if (this.notificationsSupported) {
        this.setupNotificationListeners();
      }
      
      console.log('Notification service initialized');
      return true;
    } catch (error) {
      console.error('Error initializing notification service:', error);
      return false;
    }
  }

  warnExpoGoLimitation(action = 'notifications') {
    const message = `Expo Go cannot run push notifications (${action}). Build a dev client with "npx expo run:android" or EAS to test notifications.`;
    console.warn(message);

    // In Expo Go, avoid showing intrusive alerts; just log the warning.
    if (!this.isExpoGo && !this.hasWarnedAboutExpoGo && Platform.OS !== 'web') {
      Alert.alert('Notifications disabled in Expo Go', message);
      this.hasWarnedAboutExpoGo = true;
    }
  }

  setupNotificationListeners() {
    // Handle notification received while app is in foreground
    this.Notifications.addNotificationReceivedListener(notification => {
      console.log('Notification received:', notification);
    });

    // Handle notification response (when user taps notification)
    this.Notifications.addNotificationResponseReceivedListener(response => {
      console.log('Notification response:', response);
      this.handleNotificationResponse(response);
    });
  }

  handleNotificationResponse(response) {
    const { data } = response.notification.request.content;
    
    switch (data?.type) {
      case 'check_in_reminder':
        // Navigate to attendance screen
        break;
      case 'check_out_reminder':
        // Navigate to attendance screen
        break;
      case 'break_reminder':
        // Navigate to break tracking
        break;
      case 'long_break_alert':
        // Show break alert
        break;
      case 'weekly_report':
        // Navigate to reports
        break;
      default:
        break;
    }
  }

  async loadSettings() {
    try {
      const settings = await AsyncStorage.getItem(this.NOTIFICATION_SETTINGS_KEY);
      if (settings) {
        this.settings = { ...this.defaultSettings, ...JSON.parse(settings) };
      } else {
        this.settings = { ...this.defaultSettings };
        await this.saveSettings();
      }
    } catch (error) {
      console.error('Error loading notification settings:', error);
      this.settings = { ...this.defaultSettings };
    }
  }

  async saveSettings() {
    try {
      await AsyncStorage.setItem(this.NOTIFICATION_SETTINGS_KEY, JSON.stringify(this.settings));
    } catch (error) {
      console.error('Error saving notification settings:', error);
    }
  }

  async updateSetting(key, value) {
    this.settings[key] = value;
    await this.saveSettings();
  }

  getSettings() {
    return this.settings;
  }

  ensureNativeSupport(action) {
    if (!this.notificationsSupported) {
      this.warnExpoGoLimitation(action);
      return false;
    }
    return true;
  }

  // Schedule check-in reminder
  async scheduleCheckInReminder() {
    if (!this.settings.checkInReminder) return;
    if (!this.ensureNativeSupport('Check-in reminder scheduling')) return;

    try {
      const [hours, minutes] = this.settings.reminderTime.split(':');
      const trigger = {
        hour: parseInt(hours),
        minute: parseInt(minutes),
        repeats: true,
      };

      await this.Notifications.scheduleNotificationAsync({
        content: {
          title: 'Check-In Reminder',
          body: "Don't forget to check in for work!",
          data: { type: 'check_in_reminder' },
        },
        trigger,
      });

      console.log('Check-in reminder scheduled');
    } catch (error) {
      console.error('Error scheduling check-in reminder:', error);
    }
  }

  // Schedule check-out reminder
  async scheduleCheckOutReminder() {
    if (!this.settings.checkOutReminder) return;
    if (!this.ensureNativeSupport('Check-out reminder scheduling')) return;

    try {
      const [hours, minutes] = this.settings.reminderTime.split(':');
      const checkOutHour = parseInt(hours) + 8; // 8 hours after check-in
      const trigger = {
        hour: checkOutHour > 23 ? checkOutHour - 24 : checkOutHour,
        minute: parseInt(minutes),
        repeats: true,
      };

      await this.Notifications.scheduleNotificationAsync({
        content: {
          title: 'Check-Out Reminder',
          body: "Time to wrap up your work day!",
          data: { type: 'check_out_reminder' },
        },
        trigger,
      });

      console.log('Check-out reminder scheduled');
    } catch (error) {
      console.error('Error scheduling check-out reminder:', error);
    }
  }

  // Schedule break reminder
  async scheduleBreakReminder() {
    if (!this.settings.breakReminder) return;
    if (!this.ensureNativeSupport('Break reminder scheduling')) return;

    try {
      const trigger = {
        seconds: 2 * 60 * 60, // 2 hours
        repeats: true,
      };

      await this.Notifications.scheduleNotificationAsync({
        content: {
          title: 'Break Time!',
          body: "You've been working for 2 hours. Time for a break!",
          data: { type: 'break_reminder' },
        },
        trigger,
      });

      console.log('Break reminder scheduled');
    } catch (error) {
      console.error('Error scheduling break reminder:', error);
    }
  }

  // Send immediate notification
  async sendNotification(title, body, data = {}) {
    if (!this.ensureNativeSupport('Sending notifications')) return;

    try {
      await this.Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          data,
          sound: this.settings.soundEnabled,
        },
        trigger: null, // Send immediately
      });
    } catch (error) {
      console.error('Error sending notification:', error);
    }
  }

  // Send break alert (when break is too long)
  async sendBreakAlert(breakDuration) {
    if (!this.settings.longBreakAlert) return;

    const alertTime = this.settings.breakAlertTime;
    if (breakDuration >= alertTime) {
      await this.sendNotification(
        'Long Break Alert',
        `You've been on break for ${breakDuration} minutes. Consider returning to work.`,
        { type: 'long_break_alert' }
      );
    }
  }

  // Send check-in confirmation
  async sendCheckInConfirmation(location) {
    await this.sendNotification(
      'Check-In Successful',
      `You've been checked in at ${location}`,
      { type: 'check_in_confirmation' }
    );
  }

  // Send check-out confirmation
  async sendCheckOutConfirmation(totalHours) {
    await this.sendNotification(
      'Check-Out Successful',
      `You've worked for ${totalHours} hours today. Great job!`,
      { type: 'check_out_confirmation' }
    );
  }

  // Send break start confirmation
  async sendBreakStartConfirmation(breakType) {
    await this.sendNotification(
      'Break Started',
      `Your ${breakType} break has started. Enjoy your time off!`,
      { type: 'break_start_confirmation' }
    );
  }

  // Send break end confirmation
  async sendBreakEndConfirmation(duration) {
    await this.sendNotification(
      'Break Ended',
      `Your break lasted ${duration} minutes. Welcome back to work!`,
      { type: 'break_end_confirmation' }
    );
  }

  // Schedule weekly report
  async scheduleWeeklyReport() {
    if (!this.settings.weeklyReport) return;
    if (!this.ensureNativeSupport('Weekly report notification scheduling')) return;

    try {
      const trigger = {
        weekday: 1, // Monday
        hour: 9,
        minute: 0,
        repeats: true,
      };

      await this.Notifications.scheduleNotificationAsync({
        content: {
          title: 'Weekly Report Ready',
          body: 'Your weekly attendance report is ready to view!',
          data: { type: 'weekly_report' },
        },
        trigger,
      });

      console.log('Weekly report notification scheduled');
    } catch (error) {
      console.error('Error scheduling weekly report:', error);
    }
  }

  // Cancel all notifications
  async cancelAllNotifications() {
    if (!this.ensureNativeSupport('Cancelling notifications')) return;

    try {
      await this.Notifications.cancelAllScheduledNotificationsAsync();
      console.log('All notifications cancelled');
    } catch (error) {
      console.error('Error cancelling notifications:', error);
    }
  }

  // Reschedule all notifications based on current settings
  async rescheduleAllNotifications() {
    try {
      await this.cancelAllNotifications();
      
      if (this.settings.checkInReminder) {
        await this.scheduleCheckInReminder();
      }
      
      if (this.settings.checkOutReminder) {
        await this.scheduleCheckOutReminder();
      }
      
      if (this.settings.breakReminder) {
        await this.scheduleBreakReminder();
      }
      
      if (this.settings.weeklyReport) {
        await this.scheduleWeeklyReport();
      }

      console.log('All notifications rescheduled');
    } catch (error) {
      console.error('Error rescheduling notifications:', error);
    }
  }

  // Get notification history
  async getNotificationHistory() {
    if (!this.ensureNativeSupport('Loading scheduled notifications')) return [];

    try {
      const scheduled = await this.Notifications.getAllScheduledNotificationsAsync();
      return scheduled;
    } catch (error) {
      console.error('Error getting notification history:', error);
      return [];
    }
  }

  // Test notification
  async sendTestNotification() {
    await this.sendNotification(
      'Test Notification',
      'This is a test notification to verify your settings are working correctly.',
      { type: 'test' }
    );
  }
}

export default new NotificationService();
