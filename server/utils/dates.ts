function getLastNDates(n : number) : string[] {
  if(!Number.isInteger(n) || n <= 0) return [];

  const dates = [];
  const count = Math.max(0, n);

  const today = new Date();

  today.setUTCHours(0, 0, 0, 0) //hr min sc ms

  for(let offset = count - 1; count >= 0; offset--){
    const date = new Date();

    date.setUTCDate(today.getUTCDate() - offset);
    dates.push(date.toISOString().slice(0, 10));
  }

  return dates;
}

function buildCalendar(counts: Record<string, number>, days = 7) {
  return getLastNDates(days).map((date) => ({
    date,
    count: Number(counts[date]) || 0,
  }));
}

//------------------Safedate -------------------------------------
const MIN_TS = 1230768000;

function safeDate(seconds: number | string | null | undefined) {
  if (seconds === null || seconds === undefined) return null;

  const s = Number(seconds);

  if (!Number.isFinite(s)) return null;
  if (s < MIN_TS) return null;
  if (s > Date.now() / 1000 + 86400) return null;

  const d = new Date(s * 1000);

  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function safeDay(seconds: number | string | null | undefined) {
  const iso = safeDate(seconds);
  return iso ? iso.slice(0, 10) : null;
}
//----------------------------------------------

export { MIN_TS, safeDate, safeDay, getLastNDates, toUTCDateString, buildCalendar };
