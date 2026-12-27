"use client";

import { activateOnKey } from '@/lib/a11y';
import React, { useState, useEffect } from "react";
import DashboardCard from "@/components/common/DashboardCard";
import { 
  User, 
  Shield, 
  Bell, 
  Globe, 
  Monitor, 
  ChevronRight, 
  Check, 
  Loader2 
} from "lucide-react";
import api from "@/services/api";
import {
  getStoredTheme,
  useTheme,
  type AppTheme,
  type SidebarWidthMode,
} from "@/components/providers/ThemeProvider";
import { useLocale } from "@/components/providers/LocaleProvider";
import { getLocalizedErrorMessage } from "@/lib/error";
import { useToast } from "@/hooks/useToast";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { formatAdminRole } from "@/lib/admin-role";

type AdminSettingsTab = "Account" | "Security" | "Notification" | "Language" | "Theme";
type AdminThemeOption = "Light" | "Blue Dark" | "Teal";

function normalizeAdminTheme(value?: string | null): AdminThemeOption {
  const normalized = (value ?? "").trim().toLowerCase();
  if (normalized === "dark" || normalized === "blue dark") return "Blue Dark";
  if (normalized === "teal") return "Teal";
  return "Light";
}

interface AdminSecurityPayload {
  twoFactor: boolean;
  autoSession: boolean;
  loginAlerts: boolean;
  apiAccess: boolean;
  currentPassword?: string;
  newPassword?: string;
}

export default function AdminSettingsPage() {
  const { setTheme: applyGlobalTheme, setSidebarWidth: applyGlobalSidebarWidth } = useTheme();
  const [activeTab, setActiveTab] = useState<AdminSettingsTab>("Account");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const toast = useToast();
  /** Inline banner + matching toast for every save outcome. */
  const notify = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    if (type === 'success') toast.success(text);
    else toast.error(text);
  };

  // Account State
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [organization, setOrganization] = useState("");
  const [role, setRole] = useState("Super Admin");
  const [bio, setBio] = useState("");

  // Security State
  const [twoFactor, setTwoFactor] = useState(true);
  const [autoSession, setAutoSession] = useState(true);
  const [loginAlerts, setLoginAlerts] = useState(true);
  const [apiAccess, setApiAccess] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Notification Preferences State
  const [notifVerification, setNotifVerification] = useState(true);
  const [notifSecurity, setNotifSecurity] = useState(true);
  const [notifSystem, setNotifSystem] = useState(true);
  const [notifAdminUpdates, setNotifAdminUpdates] = useState(false);
  const [notifEmailDigest, setNotifEmailDigest] = useState(true);
  const [notifSms, setNotifSms] = useState(false);

  // Language & Regional State
  // Language is the global locale so a change applies to the UI immediately.
  const { t, language, setLanguage } = useLocale();
  const [dateFormat, setDateFormat] = useState("MM/DD/YYYY");
  const [timeZone, setTimeZone] = useState("UTC");

  // Theme State
  const [selectedTheme, setSelectedTheme] = useState<AdminThemeOption>("Light");
  const [sidebarWidth, setSidebarWidth] = useState<"Compact" | "Default" | "Wide">("Default");

  useEffect(() => {
    async function loadSettings() {
      try {
        setLoading(true);
        const [profileRes, settingsRes] = await Promise.all([
          api.get('/admin/profile'),
          api.get('/admin/settings').catch(() => null),
        ]);

        const data = profileRes.data || profileRes;
        if (data) {
          setFullName(data.fullName || data.adminProfile?.fullName || "Admin User");
          setEmail(data.email || "");
          setOrganization(data.organization || "PulmoAI Administration");
          setRole(data.adminRole || data.role || "Super Admin");
          setBio(data.bio || "");
        }

        const settings = settingsRes?.data?.settings || settingsRes?.data;
        if (settings) {
          setTwoFactor(settings.twoFactor ?? true);
          setAutoSession(settings.autoSession ?? true);
          setLoginAlerts(settings.loginAlerts ?? true);
          setApiAccess(settings.apiAccess ?? false);

          setNotifVerification(settings.notifVerification ?? true);
          setNotifSecurity(settings.notifSecurity ?? true);
          setNotifSystem(settings.notifSystem ?? true);
          setNotifAdminUpdates(settings.notifAdminUpdates ?? false);
          setNotifEmailDigest(settings.notifEmailDigest ?? true);
          setNotifSms(settings.notifSms ?? false);

          if (settings.dateFormat) setDateFormat(settings.dateFormat);
          if (settings.timeZone) setTimeZone(settings.timeZone);
          const localTheme = getStoredTheme("admin");
          if (localTheme) {
            setSelectedTheme(normalizeAdminTheme(localTheme));
          } else if (settings.theme) {
            setSelectedTheme(normalizeAdminTheme(settings.theme));
            applyGlobalTheme(normalizeAdminTheme(settings.theme) as AppTheme);
          }
          if (settings.sidebarWidth) {
            setSidebarWidth(settings.sidebarWidth);
            applyGlobalSidebarWidth(settings.sidebarWidth as SidebarWidthMode);
          }
        }
      } catch (err: unknown) {
        setMessage({ type: 'error', text: getLocalizedErrorMessage(err, t, "failedLoadSettings", "Couldn't load your settings.") });
      } finally {
        setLoading(false);
      }
    }

    void loadSettings();
    // `t` only words the load-error banner; switching language must not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applyGlobalTheme, applyGlobalSidebarWidth]);

const handleSave = async () => {
    try {
      setSaving(true);
      setMessage(null);

      if (activeTab === "Account") {
        await api.patch('/admin/profile', {
          fullName,
          organization,
          bio,
        });
        notify('success', t("toastSettingsSaved", "Settings saved"));
      } else if (activeTab === "Security") {
        if (newPassword || currentPassword) {
          if (!currentPassword || !newPassword || !confirmPassword) {
            notify('error', t("fillAllPasswordFields", "Please fill in all password fields."));
            setSaving(false);
            return;
          }
          if (newPassword !== confirmPassword) {
            notify('error', t("passwordsDoNotMatchNew", "New passwords do not match."));
            setSaving(false);
            return;
          }
        }

        const payload: AdminSecurityPayload = {
          twoFactor,
          autoSession,
          loginAlerts,
          apiAccess,
        };

        if (newPassword) {
          payload.currentPassword = currentPassword;
          payload.newPassword = newPassword;
        }

        console.log("Sending settings payload:", payload);
        const res = await api.patch('/admin/settings', payload);
        console.log("Settings response:", res);

        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");

        notify(
          'success',
          newPassword
            ? t("toastPasswordChangedAlert", "Password changed. A security notification was sent.")
            : t("toastSettingsSaved", "Settings saved"),
        );
      } else if (activeTab === "Notification") {
        await api.patch('/admin/settings', {
          notifVerification,
          notifSecurity,
          notifSystem,
          notifAdminUpdates,
          notifEmailDigest,
          notifSms,
        });
        notify('success', t("toastSettingsSaved", "Settings saved"));
      } else if (activeTab === "Language") {
        await api.patch('/admin/settings', {
          language,
          dateFormat,
          timeZone,
        });
        notify('success', t("toastLanguageChanged", "Language changed"));
      } else {
        applyGlobalTheme(selectedTheme as AppTheme);
        applyGlobalSidebarWidth(sidebarWidth as SidebarWidthMode);
        await api.patch('/admin/settings', {
          theme: selectedTheme,
          sidebarWidth,
        });
        notify('success', t("toastSettingsSaved", "Settings saved"));
      }

      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: unknown) {
      console.error("Settings save error details:", err);
      const errorMsg = getLocalizedErrorMessage(err, t, "failedSaveChanges", "Failed to save changes.");
      notify('error', errorMsg);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };
  const navItems: ReadonlyArray<{ name: AdminSettingsTab; icon: typeof User }> = [
    { name: "Account", icon: User },
    { name: "Security", icon: Shield },
    { name: "Notification", icon: Bell },
    { name: "Language", icon: Globe },
    { name: "Theme", icon: Monitor },
  ];

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">Settings</h1>
        <p className="text-xs sm:text-sm text-slate-400 font-medium mt-0.5">Manage your account preferences and platform configuration.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        <div className="lg:col-span-1">
          <DashboardCard className="p-2">
            <nav className="flex flex-row overflow-x-auto lg:flex-col gap-1 pb-1 lg:pb-0">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.name;
                return (
                  <button
                    key={item.name}
                    onClick={() => setActiveTab(item.name)}
                    className={`flex items-center justify-between px-3 sm:px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 lg:shrink lg:w-full ${
                      isActive
                        ? "bg-blue-50 text-blue-600 shadow-xs"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 sm:gap-3">
                      <Icon className={`w-4 h-4 ${isActive ? "text-blue-600" : "text-slate-400"}`} />
                      <span>{item.name}</span>
                    </div>
                    {isActive && <ChevronRight className="w-4 h-4 text-blue-600 hidden lg:block" />}
                  </button>
                );
              })}
            </nav>
          </DashboardCard>
        </div>

        <div className="lg:col-span-3 space-y-4">
          {/* SUCCESS / ERROR MESSAGE BANNER */}
          {message && (
            <div className={`p-4 rounded-2xl text-xs font-bold border transition-all animate-in fade-in ${
              message.type === 'success' 
                ? 'bg-teal-50 border-teal-200 text-teal-700 shadow-sm' 
                : 'bg-rose-50 border-rose-200 text-rose-700 shadow-sm'
            }`}>
              {message.text}
            </div>
          )}

          <DashboardCard>
            {activeTab === "Account" && (
              <div className="space-y-6">
                <h3 className="text-base font-extrabold text-slate-900 pb-4 border-b border-slate-100">Account Settings</h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="full-name-input" className="text-xs font-bold text-slate-700">Full Name</label>
                    <input id="full-name-input"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="email-address-read-only-input" className="text-xs font-bold text-slate-700">Email Address (Read-only)</label>
                    <input id="email-address-read-only-input"
                      type="email"
                      value={email}
                      disabled
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-500 bg-slate-100 cursor-not-allowed"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="organization-input" className="text-xs font-bold text-slate-700">Organization</label>
                  <input id="organization-input"
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="admin-role-input" className="text-xs font-bold text-slate-700">Admin Role</label>
                  <input id="admin-role-input"
                    type="text"
                    value={formatAdminRole(role, t)}
                    disabled
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-500 bg-slate-100 cursor-not-allowed"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="bio-notes-input" className="text-xs font-bold text-slate-700">Bio / Notes</label>
                  <textarea id="bio-notes-input"
                    rows={4}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Optional admin notes..."
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 resize-none"
                  />
                </div>
              </div>
            )}

            {activeTab === "Security" && (
              <div className="space-y-6">
                <h3 className="text-base font-extrabold text-slate-900 pb-4 border-b border-slate-100">Security Settings</h3>

                <div className="space-y-5 divide-y divide-slate-100">
                  <div className="flex items-start sm:items-center justify-between gap-3 pt-2">
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-slate-900">Two-Factor Authentication</h4>
                      <p className="text-[11px] text-slate-400">Require a second verification step on every login.</p>
                    </div>
                    <button
                      onClick={() => setTwoFactor(!twoFactor)}
                      className={`w-11 h-6 shrink-0 flex items-center rounded-full p-1 transition-colors cursor-pointer ${twoFactor ? "bg-blue-600 justify-end" : "bg-slate-300 justify-start"}`}
                    >
                      <div className="bg-white w-4 h-4 rounded-full shadow-md" />
                    </button>
                  </div>

                  <div className="flex items-start sm:items-center justify-between gap-3 pt-4">
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-slate-900">Auto Session Timeout</h4>
                      <p className="text-[11px] text-slate-400">Automatically log out after 30 minutes of inactivity.</p>
                    </div>
                    <button
                      onClick={() => setAutoSession(!autoSession)}
                      className={`w-11 h-6 shrink-0 flex items-center rounded-full p-1 transition-colors cursor-pointer ${autoSession ? "bg-blue-600 justify-end" : "bg-slate-300 justify-start"}`}
                    >
                      <div className="bg-white w-4 h-4 rounded-full shadow-md" />
                    </button>
                  </div>

                  <div className="flex items-start sm:items-center justify-between gap-3 pt-4">
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-slate-900">Login Alerts</h4>
                      <p className="text-[11px] text-slate-400">Receive email notifications for new sign-ins to your account.</p>
                    </div>
                    <button
                      onClick={() => setLoginAlerts(!loginAlerts)}
                      className={`w-11 h-6 shrink-0 flex items-center rounded-full p-1 transition-colors cursor-pointer ${loginAlerts ? "bg-blue-600 justify-end" : "bg-slate-300 justify-start"}`}
                    >
                      <div className="bg-white w-4 h-4 rounded-full shadow-md" />
                    </button>
                  </div>

                  <div className="flex items-start sm:items-center justify-between gap-3 pt-4">
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-slate-900">API Access</h4>
                      <p className="text-[11px] text-slate-400">Allow programmatic access to the admin API.</p>
                    </div>
                    <button
                      onClick={() => setApiAccess(!apiAccess)}
                      className={`w-11 h-6 shrink-0 flex items-center rounded-full p-1 transition-colors cursor-pointer ${apiAccess ? "bg-blue-600 justify-end" : "bg-slate-300 justify-start"}`}
                    >
                      <div className="bg-white w-4 h-4 rounded-full shadow-md" />
                    </button>
                  </div>
                </div>

                <div className="pt-4 space-y-4 border-t border-slate-100">
                  <h4 className="text-xs font-extrabold text-slate-900">Change Password</h4>
                  <div className="space-y-1.5">
                    <label htmlFor="current-password-input" className="text-[11px] font-bold text-slate-600">Current Password</label>
                    <PasswordInput id="current-password-input"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="new-password-input" className="text-[11px] font-bold text-slate-600">New Password</label>
                    <PasswordInput id="new-password-input"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="confirm-new-password-input" className="text-[11px] font-bold text-slate-600">Confirm New Password</label>
                    <PasswordInput id="confirm-new-password-input"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === "Notification" && (
              <div className="space-y-6">
                <h3 className="text-base font-extrabold text-slate-900 pb-4 border-b border-slate-100">Notification Preferences</h3>

                <div className="space-y-5 divide-y divide-slate-100">
                  {[
                    { title: "Verification Requests", desc: "Get notified when a clinic submits a verification request.", val: notifVerification, set: setNotifVerification },
                    { title: "Security Alerts", desc: "Receive alerts for suspicious activity and unauthorized access.", val: notifSecurity, set: setNotifSecurity },
                    { title: "System Announcements", desc: "Platform maintenance and update notifications.", val: notifSystem, set: setNotifSystem },
                    { title: "Administrative Updates", desc: "Changes to admin accounts, roles, and permissions.", val: notifAdminUpdates, set: setNotifAdminUpdates },
                    { title: "Email Digest", desc: "Weekly summary of platform activity delivered to your inbox.", val: notifEmailDigest, set: setNotifEmailDigest },
                    { title: "SMS Alerts", desc: "Receive critical security alerts via text message.", val: notifSms, set: setNotifSms },
                  ].map((item, idx) => (
                    <div key={item.title} className={`flex items-start sm:items-center justify-between gap-3 ${idx > 0 ? "pt-4" : "pt-2"}`}>
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-slate-900">{item.title}</h4>
                        <p className="text-[11px] text-slate-400">{item.desc}</p>
                      </div>
                      <button
                        onClick={() => item.set(!item.val)}
                        className={`w-11 h-6 shrink-0 flex items-center rounded-full p-1 transition-colors cursor-pointer ${item.val ? "bg-blue-600 justify-end" : "bg-slate-300 justify-start"}`}
                      >
                        <div className="bg-white w-4 h-4 rounded-full shadow-md" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "Language" && (
              <div className="space-y-6">
                <h3 className="text-base font-extrabold text-slate-900 pb-4 border-b border-slate-100">Language Preferences</h3>

                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="interface-language-input" className="text-xs font-bold text-slate-700">Interface Language</label>
                    <select id="interface-language-input"
                      value={language === "English (US)" ? "English" : language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    >
                      <option value="English">English</option>
                      <option value="Spanish">Spanish</option>
                      <option value="French">French</option>
                      <option value="German">German</option>
                    <option value="Urdu">اردو</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="date-format-input" className="text-xs font-bold text-slate-700">Date Format</label>
                    <select id="date-format-input"
                      value={dateFormat}
                      onChange={(e) => setDateFormat(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    >
                      <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                      <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                      <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="time-zone-input" className="text-xs font-bold text-slate-700">Time Zone</label>
                    <select id="time-zone-input"
                      value={timeZone}
                      onChange={(e) => setTimeZone(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    >
                      <option value="UTC">UTC</option>
                      <option value="EST">EST</option>
                      <option value="PST">PST</option>
                      <option value="PKT">PKT</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "Theme" && (
              <div className="space-y-6">
                <h3 className="text-base font-extrabold text-slate-900 pb-4 border-b border-slate-100">Theme Preferences</h3>

                <div className="space-y-3">
                  <span id="admin-theme-label" className="text-xs font-bold text-slate-700">Color Theme</span>
                  <div role="group" aria-labelledby="admin-theme-label" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {([
                      { name: "Light", previewBg: "bg-white", accent: "bg-blue-500" },
                      { name: "Blue Dark", previewBg: "bg-slate-900", accent: "bg-blue-500" },
                      { name: "Teal", previewBg: "bg-emerald-50/50", accent: "bg-teal-500" },
                    ] as const).map((theme) => {
                      const isSelected = selectedTheme === theme.name;
                      return (
                        <div role="button" tabIndex={0} onKeyDown={activateOnKey}
                          key={theme.name}
                          onClick={() => {
                            setSelectedTheme(theme.name);
                            applyGlobalTheme(theme.name as AppTheme);
                          }}
                          className={`rounded-2xl border-2 p-4 cursor-pointer transition-all flex flex-col items-center gap-3 ${
                            isSelected ? "border-blue-600 bg-blue-50/20 shadow-md" : "border-slate-200 hover:border-slate-300"
                          }`}
                        >
                          <div className={`w-full h-16 rounded-xl ${theme.previewBg} border border-slate-200 p-2 flex gap-2`}>
                            <div className={`w-8 h-full rounded-md ${theme.accent}`} />
                            <div className="flex-1 bg-slate-100 rounded-md" />
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-800">{theme.name}</span>
                            {isSelected && <Check className="w-3.5 h-3.5 text-blue-600" />}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3 pt-4 border-t border-slate-100">
                  <span id="admin-sidebar-width-label" className="text-xs font-bold text-slate-700">Sidebar Width</span>
                  <div role="group" aria-labelledby="admin-sidebar-width-label" className="flex items-center gap-2">
                    {(["Compact", "Default", "Wide"] as const).map((width) => (
                      <button
                        key={width}
                        onClick={() => {
                          setSidebarWidth(width);
                          applyGlobalSidebarWidth(width as SidebarWidthMode);
                        }}
                        className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          sidebarWidth === width
                            ? "bg-blue-600 text-white shadow-sm shadow-blue-500/20"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {width}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-6 mt-6 border-t border-slate-100">
              <button
                onClick={() => void handleSave()}
                disabled={saving}
                className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-500/20 transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </DashboardCard>
        </div>
      </div>
    </div>
  );
}