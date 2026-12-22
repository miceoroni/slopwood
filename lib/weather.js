'use strict';
// Local weather from the National Weather Service API (api.weather.gov), reduced to what the
// original guide showed: the city, "Today" with the current icon and temperature, and the next
// three days with icon and high/low (see usp_grd_weather_display in the guide database).

const API = 'https://api.weather.gov';
const MAX_AGE_MS = 3 * 3600000; // Weather_Max_Hours = 3: older data is not shown
const REFRESH_MS = 15 * 60000;
const RETRY_MS = 2 * 60000;

// weather.gov icon codes -> the guide's icon names ([day, night] where they differ)
const CODES = {
  skc: ['sunny', 'night'],
  few: ['mclear', 'nmclear'],
  sct: ['ptlycld', 'nptlycld'],
  bkn: ['cloudy', 'ncloudy'],
  ovc: 'overcast',
  hot: ['sunny', 'night'],
  cold: ['sunny', 'night'],
  rain: 'rain',
  rain_showers: 'showers',
  rain_showers_hi: 'showers',
  tsra: 'thndrstr',
  tsra_sct: 'thndrstr',
  tsra_hi: 'thndrstr',
  tornado: 'thndrstr',
  hurricane: 'thndrstr',
  tropical_storm: 'thndrstr',
  snow: 'snow',
  blizzard: 'snow',
  sleet: 'sleet',
  rain_snow: 'sleet',
  rain_sleet: 'sleet',
  snow_sleet: 'sleet',
  fzra: 'sleet',
  rain_fzra: 'sleet',
  snow_fzra: 'sleet',
  fog: 'fog',
  haze: 'mist',
  smoke: 'mist',
  dust: 'mist',
};

const pick = (value, day) => (Array.isArray(value) ? value[day ? 0 : 1] : value);

/** ".../icons/land/night/tsra_sct,40/rain,20?size=medium" -> "thndrstr" */
function iconFromUrl(url) {
  const m = /\/icons\/[a-z]+\/(day|night)\/([a-z_]+)/.exec(url || '');
  if (!m) return null;
  const code = m[2].replace(/^wind_/, '');
  return CODES[code] ? pick(CODES[code], m[1] === 'day') : null;
}

/** Fallback when there is no icon URL: read the words of the forecast. */
function iconFromText(text, day) {
  const t = String(text || '').toLowerCase();
  const rules = [
    [/thunder|t-storm|tstorm/, 'thndrstr'],
    [/freezing|sleet|ice|wintry|mix/, 'sleet'],
    [/snow|flurr|blizzard/, 'snow'],
    [/shower/, 'showers'],
    [/rain|drizzle/, 'rain'],
    [/fog/, 'fog'],
    [/haze|smoke|dust|mist/, 'mist'],
    [/overcast/, 'overcast'],
    [/partly/, ['ptlycld', 'nptlycld']],
    [/mostly (sunny|clear)/, ['mclear', 'nmclear']],
    [/cloud/, ['cloudy', 'ncloudy']],
    [/sunny|clear|fair/, ['sunny', 'night']],
  ];
  for (const [re, icon] of rules) if (re.test(t)) return pick(icon, day);
  return null;
}

const icon = (url, text, day) => iconFromUrl(url) || iconFromText(text, day) || (day ? 'sunny' : 'night');

function temperature(value, unit, units) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return null;
  let f = Number(value);
  if (/degC|^C$/i.test(unit || '')) f = f * 9 / 5 + 32;
  const out = units === 'C' ? (f - 32) * 5 / 9 : f;
  return Math.round(out);
}

/** "YYYY-MM-DD" for an instant, in the forecast's own time zone. */
function localDate(ms, timeZone) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(ms));
}

function addDays(date, n) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const dayName = (date) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });

/**
 * Pure: turns weather.gov responses into what the panel shows.
 * observation: /stations/{id}/observations/latest properties (or null)
 * periods: /gridpoints/.../forecast periods; hourly: /gridpoints/.../forecast/hourly periods
 */
function summarize({ city, timeZone, observation, periods, hourly, now, units = 'F' }) {
  const today = localDate(now, timeZone);
  let current = null;
  if (observation && observation.temperature && observation.temperature.value !== null
    && now - Date.parse(observation.timestamp) <= MAX_AGE_MS) {
    const hour = Number(new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', hourCycle: 'h23' }).format(new Date(now)));
    const day = observation.icon ? !/\/night\//.test(observation.icon) : hour >= 6 && hour < 18;
    current = {
      temp: temperature(observation.temperature.value, observation.temperature.unitCode, units),
      icon: icon(observation.icon, observation.textDescription, day),
    };
  }
  if (!current && hourly && hourly.length) {
    const p = hourly.find((h) => Date.parse(h.endTime) > now) || hourly[0];
    current = { temp: temperature(p.temperature, p.temperatureUnit, units), icon: icon(p.icon, p.shortForecast, p.isDaytime) };
  }
  if (!current) current = { temp: null, icon: null };

  const days = [];
  for (let n = 1; n <= 3; n++) {
    const date = addDays(today, n);
    const of = (p) => String(p.startTime).slice(0, 10) === date;
    const dayP = (periods || []).find((p) => of(p) && p.isDaytime);
    const nightP = (periods || []).find((p) => of(p) && !p.isDaytime);
    if (!dayP && !nightP) continue;
    const main = dayP || nightP;
    days.push({
      name: dayName(date),
      icon: icon(main.icon, main.shortForecast, !!dayP),
      high: dayP ? temperature(dayP.temperature, dayP.temperatureUnit, units) : null,
      low: nightP ? temperature(nightP.temperature, nightP.temperatureUnit, units) : null,
    });
  }
  return { city: city || 'Local Weather', current, days, fetchedAt: now };
}

function startWeather(options, send, fetchImpl = globalThis.fetch) {
  const blank = (v) => v === null || v === undefined || String(v).trim() === '';
  if (blank(options.lat) || blank(options.lon)) return () => {}; // no location: no weather
  const lat = Number(options.lat);
  const lon = Number(options.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    console.warn('weather: lat and lon must be numbers');
    return () => {};
  }
  const units = String(options.units || 'F').toUpperCase() === 'C' ? 'C' : 'F';
  const headers = {
    // weather.gov asks every client to identify itself.
    'User-Agent': `hollywood-guide (${options.contact || 'personal TV listings display'})`,
    Accept: 'application/geo+json',
  };
  const get = async (url) => {
    const res = await fetchImpl(url, { headers, signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`${res.status} from ${url.replace(API, '')}`);
    return res.json();
  };

  let point = null;
  let stations = null;
  let last = null;
  let timer = null;
  let stopped = false;
  let lastError = '';

  const run = async () => {
    let wait = REFRESH_MS;
    try {
      if (!point) {
        const p = (await get(`${API}/points/${lat.toFixed(4)},${lon.toFixed(4)}`)).properties;
        const rel = p.relativeLocation && p.relativeLocation.properties;
        point = {
          forecast: p.forecast,
          hourly: p.forecastHourly,
          stations: p.observationStations,
          timeZone: p.timeZone,
          city: options.city || (rel ? `${rel.city}, ${rel.state}` : ''),
        };
      }
      if (!stations) {
        stations = (await get(point.stations)).features.slice(0, 3).map((f) => f.properties.stationIdentifier);
      }
      const [forecast, hourly] = await Promise.all([get(point.forecast), get(point.hourly).catch(() => null)]);
      let observation = null;
      for (const id of stations) {
        try {
          const o = (await get(`${API}/stations/${id}/observations/latest`)).properties;
          if (o.temperature && o.temperature.value !== null) { observation = o; break; }
        } catch { /* try the next station */ }
      }
      last = summarize({
        city: point.city,
        timeZone: point.timeZone,
        observation,
        periods: forecast.properties.periods,
        hourly: hourly && hourly.properties.periods,
        now: Date.now(),
        units,
      });
      lastError = '';
      if (!stopped) send(last);
    } catch (err) {
      wait = RETRY_MS;
      const why = err.name === 'TimeoutError' ? 'weather.gov did not answer' : err.message;
      if (why !== lastError) console.warn('weather:', why);
      lastError = why;
      // Like the original, stop showing weather once what we have is over 3 hours old.
      if (last && Date.now() - last.fetchedAt > MAX_AGE_MS) { last = null; if (!stopped) send(null); }
    }
    if (!stopped) timer = setTimeout(run, wait);
  };
  run();
  return () => { stopped = true; clearTimeout(timer); };
}

module.exports = { startWeather, summarize, iconFromUrl, iconFromText, temperature };
