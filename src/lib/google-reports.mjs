function dateOffset(date, offset) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + offset);
  return result.toISOString().slice(0, 10);
}

export function reportPeriods(now = new Date()) {
  const today = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  return {
    analytics: {
      current: {
        startDate: dateOffset(today, -27),
        endDate: dateOffset(today, 0),
      },
      previous: {
        startDate: dateOffset(today, -55),
        endDate: dateOffset(today, -28),
      },
    },
    searchConsole: {
      current: {
        startDate: dateOffset(today, -30),
        endDate: dateOffset(today, -3),
      },
      previous: {
        startDate: dateOffset(today, -58),
        endDate: dateOffset(today, -31),
      },
    },
  };
}

export function percentChange(current, previous) {
  const currentValue = Number(current);
  const previousValue = Number(previous);
  if (!Number.isFinite(currentValue) || !Number.isFinite(previousValue))
    return null;
  if (previousValue === 0) return currentValue === 0 ? 0 : null;
  return ((currentValue - previousValue) / Math.abs(previousValue)) * 100;
}
