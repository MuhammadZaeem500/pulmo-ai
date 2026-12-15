export type Translate = (key: string, fallback?: string) => string;

const CATEGORY_LABEL_KEYS: Record<string, string> = {
  APPOINTMENT: 'categoryAppointments',
  MEDICATION: 'categoryMedications',
  TEST: 'categoryTests',
  MESSAGE: 'categoryMessages',
  AUTH: 'categorySecurity',
  ADMIN_REQUEST: 'categoryRequests',
};

/** Localized badge text for a notification's category. */
export function categoryBadgeLabel(category: string | undefined, t: Translate): string {
  return category
    ? t(
        CATEGORY_LABEL_KEYS[String(category).toUpperCase()] ?? 'categoryAppointments',
        String(category),
      )
    : t('categoryAppointments', 'Appointment');
}

/** Short relative time such as "Just now", "5 m ago", or "2 d ago". */
export function formatRelativeTime(dateString: string | undefined, t: Translate): string {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '';
  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return t('justNow', 'Just now');
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} ${t('minutesAgoShort', 'm ago')}`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} ${t('hoursAgoShort', 'h ago')}`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} ${t('daysAgoShort', 'd ago')}`;
}
