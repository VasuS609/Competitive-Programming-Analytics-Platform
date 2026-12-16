function getLastNDates(n : number) : string[] {
  if(!Number.isInteger(n) || n <= 0) return [];

  const dates = [];
  const count = n;

  const today = new Date();

  today.setUTCHours(0, 0, 0, 0) //hr min sc ms

  for(let offset = count - 1; offset >= 0; offset--){
    const date = new Date();

    date.setUTCDate(today.getUTCDate() - offset);
    dates.push(date.toISOString().slice(0, 10));
  }

  return dates;
}

function buildCalendar(count: Record<string, number>, days : number) {
  const dates : string[] = getLastNDates(days);
  
  return dates.map((date) => ({
    date, 
    count : count[date] ?? 0,
  }))
}


function toUTCDateString(value : unknown) : string | null{
  let date : Date;

  if(value instanceof Date){
    date = value;
  }
  else if(typeof value === "string" || typeof value === "number"){
    date = new Date(value);
  }
  else return null;

  if(Number.isNaN(date.getTime())) return null;

  return date.toISOString().slice(0, 10);
}


const MIN_TS = 1230768000; //1jan2009 -> min time acceptable

function safeDate(seconds : number | string | null | undefined) : string | null{
  
  if(seconds === null || seconds === undefined) return null;

  const num = Number(seconds);

  if(!Number.isFinite(num)) return null;
  if(num < MIN_TS) return null;

  if(num > Date.now() / 1000 + 86400) return null;

  const d = new Date(num * 1000);
  
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function safeDay(seconds : number | string | null | undefined) : string | null{
  const iso = safeDate(seconds);
  return iso? iso.slice(0, 10) : null;
}

export { MIN_TS, safeDate, safeDay, getLastNDates, toUTCDateString, buildCalendar };