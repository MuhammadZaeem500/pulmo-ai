import api from './api';

export interface NotificationItem {
  id: string;
  userId?: string;
  role?: string;
  category?: string;
  type?: string;
  title: string;
  message?: string;
  body?: string;
  actionUrl?: string | null;
  metadata?: Record<string, unknown> | null;
  isRead: boolean;
  read?: boolean;
  readAt?: string | null;
  createdAt?: string;
  time?: string;
}

export interface ListNotificationsOptions {
  unreadOnly?: boolean;
  category?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedNotifications {
  notifications: NotificationItem[];
  data: NotificationItem[];
  unreadCount: number;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

function normalize(item: unknown, index: number): NotificationItem {
  const raw = item as Record<string, unknown> | null;
  const isRead = Boolean(raw?.read ?? raw?.isRead ?? false);
  return {
    id: String(raw?.id ?? index),
    userId: String(raw?.userId ?? ''),
    role: String(raw?.role ?? ''),
    category: String(raw?.category ?? ''),
    type: String(raw?.type ?? ''),
    title: String(raw?.title ?? raw?.message ?? 'Notification'),
    message:
      raw?.title !== undefined
        ? String(raw?.message ?? raw?.description ?? raw?.body ?? '')
        : undefined,
    body: String(raw?.message ?? raw?.description ?? raw?.body ?? ''),
    actionUrl: (raw?.actionUrl as string | null) ?? null,
    metadata: (raw?.metadata as Record<string, unknown> | null) ?? null,
    isRead,
    read: isRead,
    readAt: (raw?.readAt as string | null) ?? null,
    createdAt: String(raw?.createdAt ?? raw?.timestamp ?? raw?.time ?? ''),
    time: String(raw?.time ?? raw?.createdAt ?? ''),
  };
}

function payloadList(payload: unknown): NotificationItem[] {
  const obj =
    payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;
  const rawList: unknown[] = Array.isArray(payload)
    ? payload
    : Array.isArray(obj?.notifications)
      ? (obj.notifications as unknown[])
      : Array.isArray((obj?.data as { notifications?: unknown[] } | undefined)?.notifications)
        ? ((obj?.data as { notifications: unknown[] } | undefined)?.notifications as unknown[])
        : Array.isArray(obj?.data)
          ? (obj.data as unknown[])
          : [];
  return rawList.map((item, index) => normalize(item, index));
}

export const notificationService = {
  /**
   * Fetch the current user's notifications (role-scoped endpoint, e.g.
   * `/patient/notifications`, `/doctor/notifications`, `/admin/notifications`).
   */
  async list(
    baseUrl: string,
    options: ListNotificationsOptions = {},
  ): Promise<PaginatedNotifications> {
    const params: Record<string, string | number | boolean> = {};
    if (options.unreadOnly) params.unreadOnly = true;
    if (options.category) params.category = options.category;
    if (options.page !== undefined) params.page = options.page;
    if (options.limit !== undefined) params.limit = options.limit;

    const res = await api.get<PaginatedNotifications>(baseUrl, { params });
    const data = res.data ?? res;
    const notifications = payloadList(data?.notifications ?? data);
    return {
      notifications,
      data: notifications,
      unreadCount: Number(data?.unreadCount ?? notifications.filter((n) => !n.isRead).length),
      total: Number(data?.total ?? notifications.length),
      page: Number(data?.page ?? 1),
      limit: Number(data?.limit ?? 20),
      totalPages: Number(data?.totalPages ?? 1),
    };
  },

  async unreadCount(baseUrl: string): Promise<{ unreadCount: number }> {
    const res = await api.get<{ unreadCount: number }>(`${baseUrl}/unread-count`);
    return res.data ?? { unreadCount: 0 };
  },

  async markAsRead(baseUrl: string, id: string): Promise<unknown> {
    const res = await api.patch(`${baseUrl}/${id}/read`);
    return res.data;
  },

  async markAllAsRead(baseUrl: string): Promise<unknown> {
    const res = await api.patch(`${baseUrl}/read-all`);
    return res.data;
  },

  async delete(baseUrl: string, id: string): Promise<unknown> {
    const res = await api.delete(`${baseUrl}/${id}`);
    return res.data;
  },
};

/**
 * Typed helper to read a notification's actionUrl safely. Navigation is
 * intentionally left to the caller so deep-links stay role-portal aware.
 */
export function getActionUrl(notification: NotificationItem): string | null {
  return notification.actionUrl ?? null;
}
