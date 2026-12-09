(() => {
  const latitude = 41.8715;
  const longitude = -72.3687;
  const timeZone = 'America/New_York';
  const refreshEvery = 15 * 60 * 1000;
  const staleAfter = 90 * 60 * 1000;
  const root = document.documentElement;
  const summary = document.getElementById('weather-summary');
  const detail = document.getElementById('weather-detail');
  const localDate = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
  const localTime = new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
  const conditions = new Map([
    [0, ['clear', 'Clear skies']], [1, ['clear', 'Mostly clear']],
    [2, ['cloudy', 'Partly cloudy']], [3, ['cloudy', 'Overcast']],
    [45, ['fog', 'Foggy']], [48, ['fog', 'Freezing fog']],
    [51, ['rain', 'Light drizzle']], [53, ['rain', 'Drizzle']], [55, ['rain', 'Heavy drizzle']],
    [56, ['rain', 'Freezing drizzle']], [57, ['rain', 'Freezing drizzle']],
    [61, ['rain', 'Light rain']], [63, ['rain', 'Rain']], [65, ['rain', 'Heavy rain']],
    [66, ['rain', 'Freezing rain']], [67, ['rain', 'Freezing rain']],
    [71, ['snow', 'Light snow']], [73, ['snow', 'Snow']], [75, ['snow', 'Heavy snow']],
    [77, ['snow', 'Snow grains']], [80, ['rain', 'Rain showers']],
    [81, ['rain', 'Rain showers']], [82, ['rain', 'Heavy showers']],
    [85, ['snow', 'Snow showers']], [86, ['snow', 'Heavy snow showers']],
    [95, ['storm', 'Thunderstorms']], [96, ['storm', 'Thunderstorms with hail']],
    [97, ['storm', 'Heavy thunderstorms']], [99, ['storm', 'Thunderstorms with hail']]
  ]);
  const url = 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({
    latitude, longitude, current: 'temperature_2m,weather_code,wind_speed_10m',
    daily: 'sunrise,sunset', temperature_unit: 'fahrenheit', wind_speed_unit: 'mph',
    timezone: timeZone, timeformat: 'unixtime', forecast_days: 2
  });
  let daylight = [];
  let current;
  let pending = false;
  let retry;
  let lastAttempt = 0;

  function solarDay(now) {
    const date = new Date(now);
    const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1);
    const day = Math.floor((now - yearStart) / 86400000) + 1;
    const minutes = date.getUTCHours() * 60 + date.getUTCMinutes();
    const angle = 2 * Math.PI / 365 * (day - 1 + (minutes / 60 - 12) / 24);
    const equation = 229.18 * (0.000075 + 0.001868 * Math.cos(angle) - 0.032077 * Math.sin(angle)
      - 0.014615 * Math.cos(2 * angle) - 0.040849 * Math.sin(2 * angle));
    const declination = 0.006918 - 0.399912 * Math.cos(angle) + 0.070257 * Math.sin(angle)
      - 0.006758 * Math.cos(2 * angle) + 0.000907 * Math.sin(2 * angle)
      - 0.002697 * Math.cos(3 * angle) + 0.00148 * Math.sin(3 * angle);
    const solarMinutes = ((minutes + equation + 4 * longitude) % 1440 + 1440) % 1440;
    const hourAngle = (solarMinutes / 4 - 180) * Math.PI / 180;
    const lat = latitude * Math.PI / 180;
    const elevation = Math.sin(lat) * Math.sin(declination)
      + Math.cos(lat) * Math.cos(declination) * Math.cos(hourAngle);
    return elevation > Math.sin(-0.833 * Math.PI / 180);
  }

  function unavailable() {
    current = undefined;
    delete root.dataset.weather;
    root.dataset.windy = 'false';
    summary.textContent = 'Weather temporarily unavailable';
    detail.textContent = 'Local daylight still sets the scene. We’ll try again soon.';
  }

  function updateScene() {
    const now = Date.now();
    const today = localDate.format(now);
    const sun = daylight.find(day => localDate.format(day.sunrise) === today);
    const isDay = sun ? now >= sun.sunrise && now < sun.sunset : solarDay(now);
    root.dataset.time = isDay ? 'day' : 'night';
    if (current && now - current.time > staleAfter) unavailable();
  }

  function parseDaylight(data) {
    if (!Array.isArray(data?.sunrise) || !Array.isArray(data?.sunset)) return [];
    return data.sunrise.map((sunrise, index) => ({ sunrise: sunrise * 1000, sunset: data.sunset[index] * 1000 }))
      .filter(day => Number.isFinite(day.sunrise) && Number.isFinite(day.sunset)
        && day.sunrise > 0 && day.sunset > day.sunrise && day.sunset - day.sunrise < 86400000);
  }

  async function refreshWeather() {
    if (pending) return;
    pending = true;
    lastAttempt = Date.now();
    clearTimeout(retry);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(url, { cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw new Error('Weather unavailable');
      const data = await response.json();
      const weather = data.current;
      const age = Date.now() - weather?.time * 1000;
      if (!weather || !Number.isFinite(weather.time) || !Number.isFinite(age) || age < -300000 || age > staleAfter
        || !Number.isFinite(weather.temperature_2m) || weather.temperature_2m < -100 || weather.temperature_2m > 150
        || !Number.isFinite(weather.wind_speed_10m) || weather.wind_speed_10m < 0 || weather.wind_speed_10m > 250
        || !conditions.has(weather.weather_code) || data.current_units?.temperature_2m !== '°F'
        || !['mp/h', 'mph'].includes(data.current_units?.wind_speed_10m)
        || data.current_units?.time !== 'unixtime') throw new Error('Invalid weather');

      daylight = parseDaylight(data.daily);
      current = { time: weather.time * 1000 };
      const [scene, description] = conditions.get(weather.weather_code);
      root.dataset.weather = scene;
      root.dataset.windy = String(weather.wind_speed_10m >= 12);
      summary.textContent = `${Math.round(weather.temperature_2m)}°F · ${description}`;
      detail.textContent = `Wind ${Math.round(weather.wind_speed_10m)} mph · Updated ${localTime.format(current.time)}`;
    } catch {
      unavailable();
    } finally {
      clearTimeout(timeout);
      pending = false;
      updateScene();
      retry = setTimeout(refreshWeather, refreshEvery);
    }
  }

  updateScene();
  refreshWeather();
  setInterval(updateScene, 60000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    updateScene();
    if (Date.now() - lastAttempt >= refreshEvery) refreshWeather();
  });
})();
