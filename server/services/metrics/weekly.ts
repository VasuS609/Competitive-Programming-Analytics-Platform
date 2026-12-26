import { MetricDay, MetricCoverage, MetricWeek } from "../../types";
import { toUTCDateString } from "../../utils/dates";
const {calendar} = require("./config")

function shiftDay(day: string, days : number) : string{
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);

  const shifted = toUTCDateString(date);

  if(!shifted) throw new RangeError("Unable to shift UTC dates");
  return shifted;
}


function monday(day: string) : string{
  const weekday = new Date(day + "T00:00:00Z").getUTCDay();
  
  return shiftDay(day, -((weekday + calendar.daysPerWeek - 1 ) % calendar.daysPerWeek));
}

function calendarDays({from, to, complete} : MetricCoverage) : Map<string, MetricDay>{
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

function weekly(daily : MetricDay[], coverage : MetricCoverage) : MetricWeek[] {
  const weeks = new Map();

  for(const day of daily){
    const week = monday(day.date);

    const hasComplete = coverage.complete;
    const mondayWithinRange = coverage.from;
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

