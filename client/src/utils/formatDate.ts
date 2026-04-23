const MS_PER_DAY = 24 * 60 * 60 * 1000;

const timeFormatter = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
});

const sameYearFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
});

const priorYearFormatter = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
});

function startOfLocalDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function formatDate(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);

  const startOfToday = startOfLocalDay(now);
  const startOfDate = startOfLocalDay(date);
  const dayDiff = Math.round((startOfToday - startOfDate) / MS_PER_DAY);

  if (dayDiff === 0) {
    return `Today, ${timeFormatter.format(date)}`;
  }

  if (dayDiff === 1) {
    return 'Yesterday';
  }

  if (date.getFullYear() === now.getFullYear()) {
    return sameYearFormatter.format(date);
  }

  return priorYearFormatter.format(date);
}
