"use client";

import { activateOnKey } from '@/lib/a11y';
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Loader2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useLocale } from "@/components/providers/LocaleProvider";
import {
  notificationService,
  type NotificationItem,
} from "@/services/notification.service";

const CATEGORY_TABS: { key: string; category?: string; unreadOnly?: boolean }[] = [
  { key: "tabAll" },
  { key: "tabUnread", unreadOnly: true },
  { key: "tabAppointments", category: "APPOINTMENT" },
  { key: "tabMedications", category: "MEDICATION" },
  { key: "tabTests", category: "TEST" },
  { key: "tabMessages", category: "MESSAGE" },
  { key: "tabSecurity", category: "AUTH" },
  { key: "tabRequests", category: "ADMIN_REQUEST" },
];

interface NotificationCenterProps {
  baseUrl?: string;
  viewAllHref?: string;
  pollIntervalMs?: number;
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


export default function NotificationCenter({
  baseUrl = "/patient/notifications",
  viewAllHref,
  pollIntervalMs = 30000,
}: NotificationCenterProps) {
  const { t } = useLocale();
  const router = useRouter();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<string>("tabAll");
  const containerRef = useRef<HTMLDivElement | null>(null);

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const activeCategory = CATEGORY_TABS.find((t) => t.key === tab);
  const activeCategoryValue = activeCategory?.category;
  const activeUnreadOnly = activeCategory?.unreadOnly;

  const fetchNotifications = useCallback(async () => {
    if (!baseUrl) return;
    setLoading(true);
    try {
      const next = await notificationService.list(baseUrl, {
        unreadOnly: activeUnreadOnly,
        category: activeCategoryValue,
        page: 1,
        limit: 50,
      });
      setNotifications(next.notifications);
    } catch {
      // Keep the existing list on transient network errors.
    } finally {
      setLoading(false);
    }
  }, [baseUrl, activeCategoryValue, activeUnreadOnly]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        await fetchNotifications();
      } catch (err) {
        console.error("Failed to load notifications", err);
      }
    };
    void load();
    if (!pollIntervalMs) return () => { cancelled = true; };
    const timer = setInterval(() => void (cancelled || load()), pollIntervalMs);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [fetchNotifications, pollIntervalMs]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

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
    const url = item.actionUrl;
    if (url) {
      setOpen(false);
      void router.push(url);
      return;
    }
    setOpen(false);
  };

  const filtered = tab === "tabAll" ? notifications : notifications.filter((n) => {
    if (tab === "tabUnread") return !n.isRead;
    const cat = String(n.category ?? "").toUpperCase();
    const map: Record<string, string> = {
      tabAppointments: "APPOINTMENT",
      tabMedications: "MEDICATION",
      tabTests: "TEST",
      tabMessages: "MESSAGE",
      tabSecurity: "AUTH",
      tabRequests: "ADMIN_REQUEST",
    };
    return cat === map[tab];
  });
  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void fetchNotifications();
        }}
        aria-label={t("notifOpenDrawer", "Open notifications")}
        aria-expanded={open}
        aria-haspopup="true"
        className="relative p-2 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 transition-colors cursor-pointer"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span
            aria-label={`${unreadCount} ${t("unread", "unread")}`}
            className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white"
          />
        )}
      </button>

      {open && (
        <div
          className="absolute right-0 mt-2 z-50 w-[min(18rem,calc(100vw-4rem))] sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden flex flex-col"
          style={{ maxHeight: "min(72vh, 520px)" }}
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900">
                {t("notificationsCenter", "Notification Center")}
              </span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-600">
                  {unreadCount} {t("unread", "unread")}
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllAsRead()}
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                aria-label={t("markAllRead", "Mark all read")}
              >
                <CheckCheck className="w-3 h-3" />
                {t("markAllRead", "Mark all read")}
              </button>
            )}
          </div>

          <div className="overflow-x-auto pb-1 shrink-0">
            <div className="flex gap-1 px-2 h-9 items-center gap-x-1.5">
              {CATEGORY_TABS.map((item) => {
                const active = tab === item.key;
                let count = notifications.length;
                if (item.key === "tabUnread") count = unreadCount;
                else if (item.category) {
                  count = notifications.filter((n) => {
                    return String(n.category ?? "").toUpperCase() === item.category;
                  }).length;
                }
                return (
                  <button
                    key={item.key}
                    onClick={() => {
                      setTab(item.key);
                      void fetchNotifications();
                    }}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all shrink-0 whitespace-nowrap ${
                      active
                        ? "bg-blue-600 text-white shadow-sm shadow-blue-500/20"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    {t(item.key, item.key)}
                    <span className={`px-1 py-0 rounded-md text-[9px] ${
                      active ? "bg-blue-700 text-white" : "bg-slate-100 text-slate-600"
                    }`}>{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {loading && notifications.length === 0 ? (
              <div className="flex items-center justify-center py-8 text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin" />
              </div>
            ) : notifications.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-xs text-slate-600">
                  {t("notifEmptyTitle", "No notifications")}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  {t(
                    "notifEmptyDesc",
                    "You're all caught up. New alerts will appear here.",
                  )}
                </p>
              </div>
            ) : (
              filtered.map((item) => (
                <div role="button" tabIndex={0} onKeyDown={activateOnKey}
                  key={item.id}
                  onClick={(e) => handleItemClick(item, e)}
                  className={`flex items-start gap-2.5 px-4 py-3 transition-colors cursor-pointer ${
                    item.isRead ? "bg-white hover:bg-slate-50" : "bg-blue-50/40 hover:bg-blue-50/70"
                  }`}
                >
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      item.isRead ? "bg-transparent" : "bg-blue-600"
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md text-[10px] font-bold px-1.5 py-0.05 ${
                          item.isRead
                            ? "bg-slate-100 text-slate-500"
                            : "bg-blue-50 text-blue-600"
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
                      {item.createdAt && (
                        <span className="shrink-0 text-[10px] font-medium text-slate-400">
                          {formatRelativeTime(item.createdAt, t)}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs font-semibold text-slate-900 truncate">
                      {item.title}
                    </p>
                    {item.message && (
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">
                        {item.message}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={(e) => void handleDelete(item.id, e)}
                    aria-label={t("notifDelete", "Delete notification")}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-slate-400 hover:text-rose-600 transition-all cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))
            )}
          </div>

          {viewAllHref && (
            <div className="border-t border-slate-100 px-4 py-2.5 text-center bg-slate-50/50 shrink-0">
              <Link
                href={viewAllHref}
                onClick={() => setOpen(false)}
                className="text-[11px] font-bold text-blue-600 hover:text-blue-700 block"
              >
                {t("viewAllNotifications", "View all notifications")}
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
