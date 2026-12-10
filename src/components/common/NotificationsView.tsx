"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Loader2, Trash2 } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import {
  notificationService,
  type NotificationItem,
  type PaginatedNotifications,
} from "@/services/notification.service";

const CATEGORY_TABS: { key: string; labelKey: string; category: string }[] = [
  { key: "tabAll", labelKey: "tabAll", category: "" },
  { key: "tabUnread", labelKey: "tabUnread", category: "" },
  { key: "tabAppointments", labelKey: "tabAppointments", category: "APPOINTMENT" },
  { key: "tabMedications", labelKey: "tabMedications", category: "MEDICATION" },
  { key: "tabTests", labelKey: "tabTests", category: "TEST" },
  { key: "tabMessages", labelKey: "tabMessages", category: "MESSAGE" },
  { key: "tabSecurity", labelKey: "tabSecurity", category: "AUTH" },
  { key: "tabRequests", labelKey: "tabRequests", category: "ADMIN_REQUEST" },
];

interface NotificationsViewProps {
  baseUrl: string;
  title?: string;
  tabs?: (typeof CATEGORY_TABS)[number][];
}

function formatRelativeTime(
  dateString: string | undefined,
  t: (key: string, fallback?: string) => string,
): string {
  if (!dateString) return "";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "";
  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return t("justNow", "Just now");
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} ${t("minutesAgoShort", "m ago")}`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} ${t("hoursAgoShort", "h ago")}`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} ${t("daysAgoShort", "d ago")}`;
}

export default function NotificationsView({
  baseUrl,
  title = "Notifications",
  tabs = CATEGORY_TABS,
}: NotificationsViewProps) {
  const { t } = useLocale();
  const router = useRouter();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [openTab, setOpenTab] = useState<string>("tabAll");
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const activeTab = tabs.find((tab) => tab.key === openTab);

  const load = useCallback(async () => {
    if (!baseUrl) return;
    setLoading(true);
    try {
      const next: PaginatedNotifications = await notificationService.list(baseUrl, {
        unreadOnly: activeTab?.key === "tabUnread",
        category: activeTab?.category || undefined,
        page: 1,
        limit: 100,
      });
      setNotifications(next.notifications);
    } catch {
      // Keep existing list on transient errors.
    } finally {
      setLoading(false);
    }
  }, [baseUrl, activeTab?.category, activeTab?.key]);

  useEffect(() => {
    let cancelled = false;
    void load();
    const timer = setInterval(() => void (cancelled || load()), 30000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [load]);

  const markAsRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isRead: true } : item)),
    );
    try {
      await notificationService.markAsRead(baseUrl, id);
    } catch {
      // Optimistic update already applied.
    }
  };

  const markAllAsRead = async () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
    try {
      await notificationService.markAllAsRead(baseUrl);
    } catch {
      // Optimistic update already applied.
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setNotifications((prev) => prev.filter((item) => item.id !== id));
    try {
      await notificationService.delete(baseUrl, id);
    } catch {
      // Optimistic update already applied.
    }
  };

  const handleItemClick = (item: NotificationItem, e: React.MouseEvent) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!item.isRead) void markAsRead(item.id);
    if (item.actionUrl) {
      void router.push(item.actionUrl);
      return;
    }
  };

  const filtered = openTab === "tabAll"
    ? notifications
    : openTab === "tabUnread"
      ? notifications.filter((n) => !n.isRead)
      : notifications.filter(
          (n) =>
            activeTab &&
            String(n.category ?? "").toUpperCase() === activeTab.category,
        );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            {title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 font-medium mt-0.5">
            {t("notificationsSubtitlePrefix", "You have")} {unreadCount}{unreadCount === 1 ? t("unreadNotificationSingular", "unread notification.") : t("unreadNotificationPlural", "unread notifications.")}
          </p>
        </div>

        <div
          className="flex items-center gap-2 bg-white p-1.5 rounded-2xl border border-slate-200/80 w-fit shadow-xs overflow-x-auto pb-1"
        >
          {tabs.map((tab) => {
            const active = openTab === tab.key;
            let count = notifications.length;
            if (tab.key === "tabUnread") count = unreadCount;
            else if (tab.category) {
              count = notifications.filter(
                (n) => String(n.category ?? "").toUpperCase() === tab.category,
              ).length;
            }
            return (
              <button
                key={tab.key}
                onClick={() => {
                  setOpenTab(tab.key);
                  void load();
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 whitespace-nowrap ${
                  active ? "bg-blue-600 text-white shadow-sm shadow-blue-500/20" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {t(tab.labelKey, tab.key)}
                <span className={`px-1.5 py-0.2 rounded-md text-[10px] ${
                  active ? "bg-blue-700 text-white" : "bg-slate-100 text-slate-600"
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        {loading && notifications.length === 0 ? (
          <div className="flex h-96 items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center text-slate-400 text-xs font-semibold">
            {t("noNotificationsInCategory", "No notifications found in this category.")}
          </div>
        ) : (
          filtered.map((item) => (
            <div
              key={item.id}
              onClick={(e) => {
                e.stopPropagation();
                handleItemClick(item, e);
              }}
              className="group flex items-start justify-between gap-4 px-4 py-4 rounded-xl border border-slate-200 bg-white transition-colors cursor-pointer hover:bg-slate-50"
            >
              <div className="flex items-start gap-4 min-w-0 flex-1">
                <div className="flex items-start gap-4">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 shadow-xs ${
                    item.isRead ? "bg-slate-100 text-slate-600" : "bg-blue-50 text-blue-600"
                  }`}>
                    <Bell className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-900 truncate">
                        {item.title}
                      </h3>
                      {!item.isRead && (
                        <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          item.isRead ? "bg-slate-100 text-slate-600" : "bg-blue-50 text-blue-600"
                        }`}
                      >
                        {item.category
                          ? t(
                              {
                                APPOINTMENT: "categoryAppointments",
                                MEDICATION: "categoryMedications",
                                TEST: "categoryTests",
                                MESSAGE: "categoryMessages",
                                AUTH: "categorySecurity",
                                ADMIN_REQUEST: "categoryRequests",
                              }[String(item.category).toUpperCase()] ?? "categoryAppointments",
                              String(item.category),
                            )
                          : t("categoryAppointments", "Appointment")}
                      </span>
                      {item.isRead && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-500 flex items-center gap-1">
                          <span className="text-[10px]">{t("readStatus", "Read")}</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {item.message || t("notifEmptyDesc", "No details available.")}
                    </p>
                    {item.createdAt && (
                      <span className="text-[11px] text-slate-400 font-medium block pt-0.5">
                        {formatRelativeTime(item.createdAt, t)}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {!item.isRead && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        void markAsRead(item.id);
                      }}
                      className="p-2 rounded-xl text-slate-400 hover:text-teal-600 hover:bg-slate-50 transition-colors cursor-pointer"
                      title={t("markAsRead", "Mark as read")}
                    >
                      <CheckCheck className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => handleDelete(item.id, e)}
                    aria-label={t("notifDelete", "Delete notification")}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-slate-50 transition-colors cursor-pointer"
                    title={t("delete", "Delete")}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}