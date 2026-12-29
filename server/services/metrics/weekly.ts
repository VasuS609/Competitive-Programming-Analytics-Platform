import { MetricDay, MetricCoverage, MetricWeek } from "../../types";
import { toUTCDateString } from "../../utils/dates";
const {calendar} = require("./config")

export function shiftDay(day: string, days : number) : string{
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);

  const shifted = toUTCDateString(date);

  if(!shifted) throw new RangeError("Unable to shift UTC dates");
  return shifted;
}


export function monday(day: string) : string{
  const weekday = new Date(day + "T00:00:00Z").getUTCDay();
  
  return shiftDay(day, -((weekday + calendar.daysPerWeek - 1 ) % calendar.daysPerWeek));
}

export function calendarDays({from, to, complete} : MetricCoverage) : Map<string, MetricDay>{
  if(!from || !to || toUTCDateString(from) !== from || toUTCDateString(to) !== to || from > to){
    throw RangeError("Invalid Range passed");
  }

  const days = new Map();

  for(let date = from; date <= to; date = shiftDay(date, 1)){
    days.set(date, {
      date,
      points : complete ? 0 : null,
      activeDays : complete ? false : null
    })
  }
  return days;
}

export function weekly(daily : MetricDay[], coverage : MetricCoverage) : MetricWeek[] {
  const weeks = new Map();

  for(const day of daily){
    const week = monday(day.date);

    const hasComplete = coverage.complete;
    const mondayWithinRange = week >= coverage.from;
    const sundayWithinWeek = shiftDay(week, 6) <= coverage.to

    if(!weeks.has(week)){ weeks.set(week, {
        week,
        points : null,
        activeDays : null,
        complete : hasComplete && mondayWithinRange && sundayWithinWeek
      })
    }

    const row = weeks.get(week);
    if(day.points != null) row.points = (row.points ?? 0) + day.points
    if(day.activeDay != null) row.activeDays = (row.activeDays ?? 0) + day.activeDay;
  }

  return [...weeks.values()];
}

export function baselineMedian(WeeklyRows : MetricWeek[], asOf : string) : number | null{
  const end = monday(asOf);
  const start = monday(shiftDay(asOf, -56)) //7days * 8weeks

  const values = WeeklyRows.filter((row) => {
    return row.week >= start && row.week < end && row.complete && typeof row.points === "number" && Number.isFinite(row.points)
  })
  .map((row) => row.points as number )
  .sort((a, b) => a - b);

  if(values.length < calendar.minimumWeeks) return null;
  const middle = Math.floor(values.length / 2);

  if(values.length %2 == 0) return (values[middle - 1] + values[middle]) / 2;

  return values[middle];
}

export function activeDays(...series : MetricDay[][]) : Array<{date : string, activeDay : boolean | null}>{
  const rows = series.map((days) => new Map(days.map((day) => [day.date,day.activeDay])));

  const date = new Set(rows.flatMap((day) => [...day.keys()]));

  return [...date].sort().map((date) => {
    const flags = rows.map((days) => days.get(date))

    const active = flags.includes(true) ? true : flags.every((flag) => flag === false) ? false : null;

    return {date, activeDay: active}
  })

} 