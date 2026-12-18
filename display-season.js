/* Both displays share one blower feed. Only the in-season display may use it. */
const displaySeason = (() => {
  const easternDate = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric'
  });
  return function (now = new Date()) {
    const parts = Object.fromEntries(easternDate.formatToParts(now).map(({type, value}) => [type, value]));
    const year = Number(parts.year);
    const month = Number(parts.month);
    const day = Number(parts.day);
    const mmdd = month * 100 + day;
    // Thanksgiving is the fourth Thursday in November; Santa starts the next day.
    const novemberFirst = new Date(Date.UTC(year, 10, 1)).getUTCDay();
    const blackFriday = 23 + ((4 - novemberFirst + 7) % 7);
    if (mmdd >= 901 && mmdd <= 1110) return 'pumpkin';
    if (mmdd <= 110 || mmdd >= 1100 + blackFriday) return 'santa';
    return 'off';
  };
})();
