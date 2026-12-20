/** Current calendar date in Thailand, in YYYY-MM-DD form. */
export function getTodayBangkokISO(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

/** Format an ISO calendar date consistently without shifting it through UTC. */
export function formatDisplayDate(
  isoDate: string,
  lang: 'th' | 'en' = 'th',
  options: Intl.DateTimeFormatOptions = {}
): string {
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(isoDate || '');
  if (!match) return isoDate || '-';

  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), 12));
  if (Number.isNaN(date.getTime())) return isoDate;

  return new Intl.DateTimeFormat(lang === 'th' ? 'th-TH' : 'en-US', {
    timeZone: 'Asia/Bangkok',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...options,
  }).format(date);
}
