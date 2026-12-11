// ============================================================================
// Notification Center, Quiet Hours & Push Delivery Service (Screen 16 & Sec 12)
// ============================================================================

import { authService } from '@/services/authService';
import { devStore, generateId } from '@/services/devStore';
import { AppNotification, NotificationType } from '@/types/database';

export const notificationService = {
  isWithinQuietHours(userId: string, currentTime = new Date()): boolean {
    const prefs = authService.getUserPreferences(userId);
    if (!prefs || !prefs.quiet_hours.enabled) return false;

    const [startH, startM] = prefs.quiet_hours.start.split(':').map(Number);
    const [endH, endM] = prefs.quiet_hours.end.split(':').map(Number);
    const currentMinutes = currentTime.getHours() * 60 + currentTime.getMinutes();
    const startMinutes = startH * 60 + startM;
    const endMinutes = endH * 60 + endM;

    if (startMinutes <= endMinutes) {
      return currentMinutes >= startMinutes && currentMinutes < endMinutes;
    }
    // Crosses midnight (e.g., 22:00 to 07:00)
    return currentMinutes >= startMinutes || currentMinutes < endMinutes;
  },

  createNotification(params: {
    recipientId: string;
    type: NotificationType;
    title: string;
    body: string;
    relatedEntityId: string | null;
    deepLink?: string;
  }): AppNotification | null {
    // Suppress notifications for deleted/cancelled sessions if type is habit_reminder
    if (params.type === 'habit_reminder' && params.relatedEntityId) {
      const session = devStore.state.habitSessions.get(params.relatedEntityId);
      if (!session || session.status === 'cancelled' || session.status === 'completed') {
        return null;
      }
    }

    // Avoid duplicate unread notifications for the exact same entity + type
    const duplicate = Array.from(devStore.state.notifications.values()).find(
      (n) =>
        n.recipient_id === params.recipientId &&
        n.notification_type === params.type &&
        n.related_entity_id === params.relatedEntityId &&
        n.read_at === null
    );
    if (duplicate) return duplicate;

    const notif: AppNotification = {
      id: generateId('notif'),
      recipient_id: params.recipientId,
      notification_type: params.type,
      title: params.title,
      body: params.body,
      related_entity_id: params.relatedEntityId,
      deep_link: params.deepLink,
      read_at: null,
      created_at: new Date().toISOString(),
    };

    devStore.state.notifications.set(notif.id, notif);
    devStore.notify();
    return notif;
  },

  getUserNotifications(userId?: string): AppNotification[] {
    const uid = userId || authService.getCurrentProfile()?.id;
    if (!uid) return [];
    return Array.from(devStore.state.notifications.values())
      .filter((n) => n.recipient_id === uid)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  markAsRead(notificationId: string, callerUserId?: string): AppNotification | null {
    const uid = callerUserId || authService.getCurrentProfile()?.id;
    const notif = devStore.state.notifications.get(notificationId);
    if (!notif || (uid && notif.recipient_id !== uid)) return null;

    const updated: AppNotification = {
      ...notif,
      read_at: new Date().toISOString(),
    };
    devStore.state.notifications.set(notificationId, updated);
    devStore.notify();
    return updated;
  },

  markAllAsRead(callerUserId?: string): void {
    const uid = callerUserId || authService.getCurrentProfile()?.id;
    if (!uid) return;
    const nowIso = new Date().toISOString();
    for (const [id, n] of devStore.state.notifications.entries()) {
      if (n.recipient_id === uid && !n.read_at) {
        devStore.state.notifications.set(id, { ...n, read_at: nowIso });
      }
    }
    devStore.notify();
  },
};
