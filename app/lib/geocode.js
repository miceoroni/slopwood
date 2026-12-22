'use strict';
// Place search for the weather location, through Open-Meteo's free geocoder (no key). It takes a
// place name or a ZIP code, optionally narrowed with a state after a comma ("Tulsa, OK").
// weather.gov only covers the US, so results are limited to the US.
const ENDPOINT = 'https://geocoding-api.open-meteo.com/v1/search';

/** The geocoder's results as { label, name, state, county, lat, lon }. */
function placesFrom(json) {
  return ((json && json.results) || [])
    .filter((r) => Number.isFinite(r.latitude) && Number.isFinite(r.longitude))
    .map((r) => ({
      name: r.name,
      state: r.admin1 || '',
      county: r.admin2 || '',
      lat: Math.round(r.latitude * 10000) / 10000,
      lon: Math.round(r.longitude * 10000) / 10000,
      label: [r.name, r.admin2 && r.admin2 !== r.name ? r.admin2 : '', r.admin1].filter(Boolean).join(', '),
    }));
}

async function searchPlaces(query, fetchImpl = globalThis.fetch) {
  const q = String(query || '').trim().slice(0, 80);
  if (q.length < 2) return [];
  const url = `${ENDPOINT}?name=${encodeURIComponent(q)}&count=8&language=en&format=json&countryCode=US`;
  const res = await fetchImpl(url, { headers: { 'User-Agent': 'Hollywood-Guide' }, signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`place search failed (HTTP ${res.status})`);
  return placesFrom(await res.json());
}

module.exports = { searchPlaces, placesFrom };
