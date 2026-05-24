// Open-Meteo API client — free, no API key required
// Geocoding: https://geocoding-api.open-meteo.com
// Forecast:  https://api.open-meteo.com

export interface GeoResult {
  id: number;
  name: string;
  country: string;
  country_code?: string;
  admin1?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

export interface CurrentWeather {
  temperature: number;
  apparent: number;
  humidity: number;
  windSpeed: number;
  windDir: number;
  pressure: number;
  cloudCover: number;
  precipitation: number;
  weatherCode: number;
  isDay: number;
  uvIndex: number;
  visibility: number;
  time: string;
}

export interface HourlyPoint {
  time: string;
  temp: number;
  code: number;
  precipProb: number;
  isDay: number;
}

export interface DailyPoint {
  date: string;
  tempMax: number;
  tempMin: number;
  code: number;
  precipSum: number;
  precipProbMax: number;
  windMax: number;
  sunrise: string;
  sunset: string;
  uvMax: number;
}

export interface WeatherBundle {
  current: CurrentWeather;
  hourly: HourlyPoint[];
  daily: DailyPoint[];
  timezone: string;
}

export async function geocode(query: string, signal?: AbortSignal): Promise<GeoResult[]> {
  if (!query.trim()) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=8&language=en&format=json`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error("Geocoding failed");
  const data = await res.json();
  return (data.results ?? []) as GeoResult[];
}

export async function reverseGeocode(lat: number, lon: number): Promise<GeoResult | null> {
  // Open-Meteo has no reverse geocode; use a name lookup based on coords via fallback
  // Trick: search nearest by querying with a tiny radius isn't available. Use Nominatim-free? Skip — return synthetic.
  const url = `https://geocoding-api.open-meteo.com/v1/reverse?latitude=${lat}&longitude=${lon}&language=en&format=json`;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.results?.[0]) return data.results[0] as GeoResult;
  } catch {}
  return { id: 0, name: "Current Location", country: "", latitude: lat, longitude: lon };
}

export async function fetchWeather(lat: number, lon: number, unit: "celsius" | "fahrenheit" = "celsius"): Promise<WeatherBundle> {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,visibility,uv_index",
    hourly: "temperature_2m,precipitation_probability,weather_code,is_day",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max",
    timezone: "auto",
    forecast_days: "7",
    temperature_unit: unit,
    wind_speed_unit: "kmh",
  });
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
  if (!res.ok) throw new Error("Weather fetch failed");
  const d = await res.json();

  const current: CurrentWeather = {
    temperature: d.current.temperature_2m,
    apparent: d.current.apparent_temperature,
    humidity: d.current.relative_humidity_2m,
    windSpeed: d.current.wind_speed_10m,
    windDir: d.current.wind_direction_10m,
    pressure: d.current.pressure_msl,
    cloudCover: d.current.cloud_cover,
    precipitation: d.current.precipitation,
    weatherCode: d.current.weather_code,
    isDay: d.current.is_day,
    uvIndex: d.current.uv_index,
    visibility: d.current.visibility,
    time: d.current.time,
  };

  // Next 24 hourly points starting from current hour
  const nowIdx = d.hourly.time.findIndex((t: string) => new Date(t).getTime() >= new Date(d.current.time).getTime() - 30 * 60 * 1000);
  const startIdx = Math.max(0, nowIdx);
  const hourly: HourlyPoint[] = d.hourly.time.slice(startIdx, startIdx + 24).map((t: string, i: number) => ({
    time: t,
    temp: d.hourly.temperature_2m[startIdx + i],
    code: d.hourly.weather_code[startIdx + i],
    precipProb: d.hourly.precipitation_probability?.[startIdx + i] ?? 0,
    isDay: d.hourly.is_day[startIdx + i],
  }));

  const daily: DailyPoint[] = d.daily.time.map((date: string, i: number) => ({
    date,
    tempMax: d.daily.temperature_2m_max[i],
    tempMin: d.daily.temperature_2m_min[i],
    code: d.daily.weather_code[i],
    precipSum: d.daily.precipitation_sum[i],
    precipProbMax: d.daily.precipitation_probability_max?.[i] ?? 0,
    windMax: d.daily.wind_speed_10m_max[i],
    sunrise: d.daily.sunrise[i],
    sunset: d.daily.sunset[i],
    uvMax: d.daily.uv_index_max[i],
  }));

  return { current, hourly, daily, timezone: d.timezone };
}

// WMO weather code → label + icon + gradient
export interface WeatherMeta {
  label: string;
  icon: string; // lucide name
  gradient: string;
}

export function describeWeather(code: number, isDay = 1): WeatherMeta {
  const day = isDay === 1;
  if (code === 0) return { label: day ? "Clear sky" : "Clear night", icon: day ? "Sun" : "Moon", gradient: day ? "from-amber-400 to-orange-500" : "from-indigo-500 to-purple-700" };
  if (code === 1) return { label: "Mainly clear", icon: day ? "SunDim" : "CloudMoon", gradient: "from-sky-400 to-blue-500" };
  if (code === 2) return { label: "Partly cloudy", icon: day ? "CloudSun" : "CloudMoon", gradient: "from-sky-400 to-indigo-500" };
  if (code === 3) return { label: "Overcast", icon: "Cloud", gradient: "from-slate-400 to-slate-600" };
  if (code === 45 || code === 48) return { label: "Foggy", icon: "CloudFog", gradient: "from-slate-300 to-slate-500" };
  if (code >= 51 && code <= 57) return { label: "Drizzle", icon: "CloudDrizzle", gradient: "from-sky-500 to-blue-600" };
  if (code >= 61 && code <= 67) return { label: "Rainy", icon: "CloudRain", gradient: "from-blue-500 to-indigo-700" };
  if (code >= 71 && code <= 77) return { label: "Snowy", icon: "CloudSnow", gradient: "from-sky-200 to-blue-400" };
  if (code >= 80 && code <= 82) return { label: "Rain showers", icon: "CloudRainWind", gradient: "from-blue-600 to-indigo-800" };
  if (code >= 85 && code <= 86) return { label: "Snow showers", icon: "CloudSnow", gradient: "from-sky-300 to-blue-500" };
  if (code >= 95) return { label: "Thunderstorm", icon: "CloudLightning", gradient: "from-purple-600 to-indigo-900" };
  return { label: "Unknown", icon: "Cloud", gradient: "from-slate-400 to-slate-600" };
}

export function windDirText(deg: number): string {
  const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  return dirs[Math.round(deg / 22.5) % 16];
}

export function countryFlag(code?: string): string {
  if (!code || code.length !== 2) return "🌍";
  return code.toUpperCase().replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)));
}
