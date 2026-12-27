"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, Clock3, Copy, Loader2, Plus, Trash2 } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { UtilityControls } from "@/components/ui/UtilityControls";
import { doctorConsultationHoursService, type ConsultationScheduleDay } from "@/services/doctor.service";
import { getErrorMessage } from "@/lib/error";
import { useStatusToasts } from "@/hooks/useStatusToasts";
import { useToast } from "@/hooks/useToast";

const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

type Weekday = (typeof WEEKDAYS)[number];
type TimeBlock = ConsultationScheduleDay["blocks"][number];

function defaultSchedule(): ConsultationScheduleDay[] {
  return WEEKDAYS.map((day) => ({
    day,
    enabled: !["Saturday", "Sunday"].includes(day),
    blocks: [{ startTime: "09:00", endTime: "17:00" }],
  }));
}

function parseSchedule(hours: string | null): ConsultationScheduleDay[] {
  if (!hours) return defaultSchedule();
  const parsed = new Map<Weekday, TimeBlock[]>();
  const closed = new Set<Weekday>();
  for (const entry of hours.split(";")) {
    const match = entry.match(/^\s*(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\s*:(.*)$/i);
    const day = WEEKDAYS.find(
      (weekday) => weekday.toLowerCase() === match?.[1].toLowerCase(),
    );
    if (!day) continue;
    const value = (match?.[2] ?? "").trim();
    const ranges = [...value.matchAll(/(\d{2}:\d{2})\s*[-–]\s*(\d{2}:\d{2})/g)];
    if (ranges.length > 0) {
      const current = parsed.get(day) ?? [];
      current.push(
        ...ranges.map((range) => ({
          startTime: range[1],
          endTime: range[2],
        })),
      );
      parsed.set(day, current);
    } else if (value.trim().toLowerCase() === "closed") {
      closed.add(day);
    }
  }

  if (parsed.size === 0 && closed.size === 0) return defaultSchedule();
  return WEEKDAYS.map((day) => {
    const blocks = parsed.get(day);
    return {
      day,
      enabled: Boolean(blocks?.length),
      blocks:
        blocks?.length
          ? blocks
          : [{ startTime: "09:00", endTime: "17:00" }],
    };
  });
}

function timeToMinutes(value: string): number {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

export default function DoctorConsultationHoursPage() {
  const router = useRouter();
  const { t, localeTag } = useLocale();
  const toast = useToast();
  const [days, setDays] = useState<ConsultationScheduleDay[]>(defaultSchedule);
  const [slotDurationMinutes, setSlotDurationMinutes] = useState(30);
  const [bufferMinutes, setBufferMinutes] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useStatusToasts({ error });

  useEffect(() => {
    let active = true;
    doctorConsultationHoursService
      .get()
      .then((profile) => {
        if (!active) return;
        setDays(parseSchedule(profile.consultationHours));
        setSlotDurationMinutes(profile.slotDurationMinutes || 30);
        setBufferMinutes(profile.bufferMinutes || 0);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setLoadFailed(true);
          setError(
            getErrorMessage(loadError, t("consultationHoursSetupError")),
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t]);

  const dayLabels = useMemo(
    () =>
      WEEKDAYS.map((_, index) =>
        new Intl.DateTimeFormat(localeTag, { weekday: "long" }).format(
          new Date(Date.UTC(2024, 0, index + 1)),
        ),
      ),
    [localeTag],
  );

  const summary = useMemo(() => {
    let weeklyMinutes = 0;
    let weeklySlots = 0;
    for (const day of days) {
      if (!day.enabled) continue;
      for (const block of day.blocks) {
        const duration = timeToMinutes(block.endTime) - timeToMinutes(block.startTime);
        if (duration <= 0) continue;
        weeklyMinutes += duration;
        weeklySlots +=
          duration >= slotDurationMinutes
            ? Math.floor(
                (duration - slotDurationMinutes) /
                  (slotDurationMinutes + bufferMinutes),
              ) + 1
            : 0;
      }
    }
    return { weeklyMinutes, weeklySlots };
  }, [days, slotDurationMinutes, bufferMinutes]);

  const updateDay = (
    dayName: Weekday,
    updater: (day: ConsultationScheduleDay) => ConsultationScheduleDay,
  ) => {
    setDays((current) =>
      current.map((day) => (day.day === dayName ? updater(day) : day)),
    );
    setError("");
  };

  const toggleDay = (dayName: Weekday) => {
    updateDay(dayName, (day) => ({
      ...day,
      enabled: !day.enabled,
      blocks:
        day.blocks.length > 0
          ? day.blocks
          : [{ startTime: "09:00", endTime: "17:00" }],
    }));
  };

  const updateBlock = (
    dayName: Weekday,
    index: number,
    field: keyof TimeBlock,
    value: string,
  ) => {
    updateDay(dayName, (day) => ({
      ...day,
      blocks: day.blocks.map((block, blockIndex) =>
        blockIndex === index ? { ...block, [field]: value } : block,
      ),
    }));
  };

  const handleCopyMonday = () => {
    const monday = days.find((day) => day.day === "Monday");
    if (!monday) return;
    setDays((current) =>
      current.map((day) =>
        ["Tuesday", "Wednesday", "Thursday", "Friday"].includes(day.day)
          ? { ...day, enabled: monday.enabled, blocks: monday.blocks.map((block) => ({ ...block })) }
          : day,
      ),
    );
    setError("");
  };

  const validate = (): string | null => {
    const enabledDays = days.filter((day) => day.enabled);
    if (enabledDays.length === 0) return t("consultationHoursRequired");
    for (const day of enabledDays) {
      if (day.blocks.length === 0) return t("consultationHoursInvalidRange");
      const blocks = [...day.blocks].sort(
        (a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime),
      );
      let previousEnd = -1;
      for (const block of blocks) {
        const start = timeToMinutes(block.startTime);
        const end = timeToMinutes(block.endTime);
        if (end <= start) return t("consultationHoursInvalidRange");
        if (start < previousEnd) return t("consultationHoursOverlap");
        previousEnd = end;
      }
    }
    return null;
  };

  const handleSave = async () => {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    setError("");
    try {
      await doctorConsultationHoursService.save({
        days,
        slotDurationMinutes,
        bufferMinutes,
      });
      toast.success(t("toastScheduleUpdated", "Consultation hours updated"));
      router.replace("/auth/doctor/pending-verification");
    } catch (saveError: unknown) {
      setError(
        getErrorMessage(saveError, t("consultationHoursSaveError")),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = () => router.replace("/auth/doctor/pending-verification");

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-8">
      <div className="absolute end-4 top-4 z-10 sm:end-8 sm:top-8">
        <UtilityControls />
      </div>
      <div className="mx-auto max-w-4xl space-y-6 pt-12 sm:pt-8">
        <header className="rounded-3xl bg-gradient-to-br from-blue-700 to-teal-600 p-6 text-white shadow-lg sm:p-8">
          <div className="flex items-start gap-4">
            <div className="rounded-2xl bg-white/15 p-3">
              <CalendarClock className="h-7 w-7" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold sm:text-3xl">
                {t("consultationSetupTitle")}
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-blue-50">
                {t("consultationSetupDescription")}
              </p>
            </div>
          </div>
        </header>

        {error && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-bold text-slate-900">{t("consultationSetupTitle")}</h2>
            <button
              type="button"
              onClick={handleCopyMonday}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
            >
              <Copy className="h-4 w-4" />
              {t("copyMondayHours")}
            </button>
          </div>

          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
            </div>
          ) : (
            <div className="space-y-3">
              {days.map((day, index) => (
                <article
                  key={day.day}
                  className={`rounded-xl border p-3 sm:p-4 ${
                    day.enabled ? "border-blue-100 bg-blue-50/30" : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={day.enabled}
                        aria-label={`${dayLabels[index]} ${t("workingDay")}`}
                        onClick={() => toggleDay(day.day as Weekday)}
                        className={`relative flex h-6 w-11 shrink-0 items-center rounded-full p-1 transition-colors ${day.enabled ? "bg-blue-600" : "bg-slate-300"}`}
                      >
                        <span className={`h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${day.enabled ? "translate-x-5 rtl:-translate-x-5" : "translate-x-0"}`} />
                      </button>
                      <span className="min-w-24 text-sm font-bold text-slate-800">{dayLabels[index]}</span>
                      <span className="text-xs text-slate-500">{day.enabled ? t("workingDay") : t("closed", "Closed")}</span>
                    </div>
                    {day.enabled && (
                      <button
                        type="button"
                        onClick={() =>
                          updateDay(day.day as Weekday, (current) => ({
                            ...current,
                            blocks:
                              current.blocks.length >= 4
                                ? current.blocks
                                : [...current.blocks, { startTime: "17:00", endTime: "21:00" }],
                          }))
                        }
                        disabled={day.blocks.length >= 4}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 disabled:opacity-50"
                      >
                        <Plus className="h-4 w-4" />
                        {t("addTimeBlock")}
                      </button>
                    )}
                  </div>
                  {day.enabled && (
                    <div className="mt-3 space-y-2">
                      {day.blocks.map((block, blockIndex) => (
                        <div key={`${day.day}-${blockIndex}`} className="flex flex-wrap items-end gap-3 rounded-lg bg-white p-3">
                          <label className="flex min-w-32 flex-1 flex-col gap-1 text-xs font-semibold text-slate-600">
                            <span>{t("startTime")}</span>
                            <span className="flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-2">
                              <Clock3 className="h-4 w-4 text-slate-400" />
                              <input
                                type="time"
                                value={block.startTime}
                                onChange={(event) => updateBlock(day.day as Weekday, blockIndex, "startTime", event.target.value)}
                                className="w-full bg-transparent text-sm text-slate-800 outline-none"
                              />
                            </span>
                          </label>
                          <label className="flex min-w-32 flex-1 flex-col gap-1 text-xs font-semibold text-slate-600">
                            <span>{t("endTime")}</span>
                            <span className="flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-2">
                              <Clock3 className="h-4 w-4 text-slate-400" />
                              <input
                                type="time"
                                value={block.endTime}
                                onChange={(event) => updateBlock(day.day as Weekday, blockIndex, "endTime", event.target.value)}
                                className="w-full bg-transparent text-sm text-slate-800 outline-none"
                              />
                            </span>
                          </label>
                          {day.blocks.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                updateDay(day.day as Weekday, (current) => ({
                                  ...current,
                                  blocks: current.blocks.filter((_, itemIndex) => itemIndex !== blockIndex),
                                }))
                              }
                              aria-label={t("removeTimeBlock")}
                              className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 sm:p-6">
          <label className="flex flex-col gap-2 text-sm font-semibold text-slate-700">
            {t("slotDuration")}
            <select
              value={slotDurationMinutes}
              onChange={(event) => setSlotDurationMinutes(Number(event.target.value))}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
            >
              {[15, 20, 30, 45, 60].map((minutes) => (
                <option key={minutes} value={minutes}>{minutes} min</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-2 text-sm font-semibold text-slate-700">
            {t("bufferTime")}
            <select
              value={bufferMinutes}
              onChange={(event) => setBufferMinutes(Number(event.target.value))}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
            >
              {[0, 5, 10, 15].map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes === 0 ? t("noBuffer") : `${minutes} min`}
                </option>
              ))}
            </select>
          </label>
        </section>

        <section className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-teal-100 bg-teal-50 p-4">
            <p className="text-xs font-semibold text-teal-800">{t("weeklyHours")}</p>
            <p className="mt-1 text-2xl font-extrabold text-teal-900">
              {(summary.weeklyMinutes / 60).toFixed(1)} h
            </p>
          </div>
          <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4">
            <p className="text-xs font-semibold text-blue-800">{t("weeklyBookableSlots")}</p>
            <p className="mt-1 text-2xl font-extrabold text-blue-900">{summary.weeklySlots}</p>
          </div>
        </section>

        <footer className="flex flex-col-reverse items-stretch justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <button type="button" onClick={handleSkip} className="text-sm font-semibold text-slate-600 hover:text-slate-900">
              {t("skipForNow")}
            </button>
            <p className="mt-1 text-xs text-slate-500">{t("configureLaterNote")}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving || loading || loadFailed}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? t("savingConsultationHours") : t("saveConsultationHours")}
          </button>
        </footer>
        <p className="text-center text-xs text-slate-500">
          <Link href="/auth/doctor/sign-in" className="underline underline-offset-2">
            {t("backToDoctorSignIn")}
          </Link>
        </p>
      </div>
    </main>
  );
}
