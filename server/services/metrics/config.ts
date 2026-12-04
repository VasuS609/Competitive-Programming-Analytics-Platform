module.exports = {
  dsa: { easy: 1, medium: 3, hard: 6, unknown: 1 },
  cp: {
    near: 200,
    stretch: 400,
    belowPoints: 0.5,
    nearPoints: 1,
    stretchPoints: 2,
    abovePoints: 3,
    unratedPoints: 1,
  },

  dev: { commit: 1, commitCap: 5, openedPR: 3, review: 2, issue: 1 },

  calendar: {
    daysPerWeek: 7,
    baselineWeeks: 8,
    minimumWeeks: 4,
    nearFraction: 0.2,
    ratingMonths: 6,
  },

  goals: { dsa: 12, cp: 8, dev: 10 },

  range: { defaultWeeks: 8, minWeeks: 1, maxWeeks: 12 },

  github: { pageSize: 100, maxRepositories: 25 },
};
