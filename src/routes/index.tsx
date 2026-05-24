import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Search, MapPin, Wind, Droplets, Eye, Gauge, Sunrise, Sunset,
  Thermometer, Activity, X, Loader2, LocateFixed, RefreshCw,
  Menu, Heart, Trash2, ArrowUp,
} from "lucide-react";
import {
  geocode, fetchWeather, describeWeather, windDirText, countryFlag,
  type GeoResult, type WeatherBundle,
} from "@/lib/weather";
import { WeatherImage, codeToImage } from "@/components/WeatherIcon";
import { AppSidebar, SIDEBAR_ITEMS } from "@/components/AppSidebar";
import { CityMap } from "@/components/CityMap";
import logo from "@/assets/skycast-logo.png";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SkyCast — Real-time Global Weather Dashboard" },
      { name: "description", content: "Live weather, hourly & 7-day forecast, interactive map and air conditions for any city on Earth." },
    ],
  }),
  component: Index,
});

const DEFAULT_CITY: GeoResult = {
  id: 1, name: "London", country: "United Kingdom", country_code: "GB",
  latitude: 51.5074, longitude: -0.1278, admin1: "England",
};

const QUICK_CITIES: GeoResult[] = [
  { id: 2, name: "New York", country: "United States", country_code: "US", latitude: 40.7128, longitude: -74.006 },
  { id: 3, name: "Tokyo", country: "Japan", country_code: "JP", latitude: 35.6762, longitude: 139.6503 },
  { id: 4, name: "Dubai", country: "United Arab Emirates", country_code: "AE", latitude: 25.2048, longitude: 55.2708 },
  { id: 5, name: "Sydney", country: "Australia", country_code: "AU", latitude: -33.8688, longitude: 151.2093 },
  { id: 6, name: "Paris", country: "France", country_code: "FR", latitude: 48.8566, longitude: 2.3522 },
  { id: 7, name: "Singapore", country: "Singapore", country_code: "SG", latitude: 1.3521, longitude: 103.8198 },
  { id: 8, name: "Karachi", country: "Pakistan", country_code: "PK", latitude: 24.8607, longitude: 67.0011 },
  { id: 9, name: "Istanbul", country: "Türkiye", country_code: "TR", latitude: 41.0082, longitude: 28.9784 },
];

const FAV_KEY = "skycast.favorites.v1";

function loadFavs(): GeoResult[] {
  if (typeof localStorage === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(FAV_KEY) ?? "[]"); } catch { return []; }
}
function saveFavs(list: GeoResult[]) {
  try { localStorage.setItem(FAV_KEY, JSON.stringify(list)); } catch {}
}

function Index() {
  const [unit, setUnit] = useState<"celsius" | "fahrenheit">("celsius");
  const [city, setCity] = useState<GeoResult>(DEFAULT_CITY);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeoResult[]>([]);
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [weather, setWeather] = useState<WeatherBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [active, setActive] = useState("dashboard");
  const [favorites, setFavorites] = useState<GeoResult[]>([]);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Mount + clock (client-only to avoid hydration mismatch)
  useEffect(() => {
    setMounted(true);
    setNow(new Date());
    setFavorites(loadFavs());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  // Debounced global city search
  useEffect(() => {
    if (!query.trim()) { setResults([]); setSearching(false); return; }
    setSearching(true);
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await geocode(query, ctrl.signal);
        setResults(r);
      } catch {} finally { setSearching(false); }
    }, 250);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [query]);

  // Fetch weather whenever city or unit changes; auto-refresh every 5 min
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const w = await fetchWeather(city.latitude, city.longitude, unit);
      setWeather(w);
    } catch (e) {
      setError((e as Error).message);
    } finally { setLoading(false); }
  }, [city, unit]);

  useEffect(() => {
    load();
    const t = setInterval(load, 5 * 60 * 1000);
    return () => clearInterval(t);
  }, [load]);

  const pickCity = (c: GeoResult) => {
    setCity(c); setOpen(false); setQuery(""); setResults([]);
    setActive("dashboard");
    requestAnimationFrame(() => scrollTo("dashboard"));
  };

  const scrollTo = (id: string) => {
    setActive(id);
    const el = document.getElementById(`sec-${id}`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) { setError("Geolocation not available"); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => setCity({
        id: 0, name: "My Location", country: "",
        latitude: pos.coords.latitude, longitude: pos.coords.longitude,
      }),
      () => setError("Could not get your location"),
    );
  };

  const isFav = useMemo(
    () => favorites.some(f => Math.abs(f.latitude - city.latitude) < 0.01 && Math.abs(f.longitude - city.longitude) < 0.01),
    [favorites, city]
  );

  const toggleFav = () => {
    const next = isFav
      ? favorites.filter(f => !(Math.abs(f.latitude - city.latitude) < 0.01 && Math.abs(f.longitude - city.longitude) < 0.01))
      : [{ ...city }, ...favorites].slice(0, 10);
    setFavorites(next);
    saveFavs(next);
  };

  const removeFav = (c: GeoResult) => {
    const next = favorites.filter(f => f.id !== c.id || f.latitude !== c.latitude);
    setFavorites(next); saveFavs(next);
  };

  const unitSym = unit === "celsius" ? "°C" : "°F";
  const speedUnit = "km/h";
  const meta = weather ? describeWeather(weather.current.weatherCode, weather.current.isDay) : null;
  const heroImg = weather ? codeToImage(weather.current.weatherCode, weather.current.isDay) : "sun";
  const isDay = weather?.current.isDay === 1;

  const localTime = useMemo(() => {
    if (!mounted || !now) return null;
    if (!weather) return now;
    try { return new Date(new Date().toLocaleString("en-US", { timeZone: weather.timezone })); } catch { return now; }
  }, [now, weather, mounted]);

  return (
    <div className="flex min-h-screen w-full">
      <AppSidebar
        active={active}
        onNavigate={scrollTo}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        favoritesCount={favorites.length}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 glass-strong border-b">
          <div className="mx-auto max-w-[1400px] px-4 py-3 flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden size-10 grid place-items-center glass rounded-xl"
              aria-label="Open menu"
            >
              <Menu className="size-5" />
            </button>

            <div className="hidden sm:flex items-center gap-2.5 lg:hidden">
              <img src={logo} alt="SkyCast" className="size-8" />
              <div className="font-display font-bold text-base">SkyCast</div>
            </div>

            {/* Search */}
            <div className="relative flex-1 max-w-2xl mx-auto" ref={wrapRef}>
              <div className="flex items-center gap-2 glass rounded-2xl h-12 px-4 focus-within:ring-2 focus-within:ring-primary/60 transition">
                <Search className="size-4 text-primary" />
                <input
                  value={query}
                  onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
                  onFocus={() => setOpen(true)}
                  placeholder="Search any city worldwide…"
                  className="bg-transparent outline-none flex-1 text-sm placeholder:text-muted-foreground font-medium"
                />
                {searching && <Loader2 className="size-4 animate-spin text-primary" />}
                {query && !searching && (
                  <button onClick={() => { setQuery(""); setResults([]); }} className="text-muted-foreground hover:text-foreground">
                    <X className="size-4" />
                  </button>
                )}
              </div>
              {open && (query || results.length > 0) && (
                <div className="absolute top-full mt-2 left-0 right-0 glass-strong rounded-2xl overflow-hidden shadow-elevated z-50 max-h-96 overflow-y-auto scrollbar-thin animate-fade-up">
                  {results.length === 0 && !searching && query && (
                    <div className="p-6 text-sm text-muted-foreground text-center">No cities match "{query}"</div>
                  )}
                  {results.map((r) => (
                    <button
                      key={`${r.id}-${r.latitude}`}
                      onClick={() => pickCity(r)}
                      className="w-full flex items-center gap-3 px-4 py-3 hover:bg-primary/10 transition border-b border-border last:border-0 text-left"
                    >
                      <span className="text-2xl">{countryFlag(r.country_code)}</span>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-sm truncate">{r.name}</div>
                        <div className="text-xs text-muted-foreground truncate">
                          {[r.admin1, r.country].filter(Boolean).join(", ")}
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-muted-foreground">
                        {r.latitude.toFixed(2)}, {r.longitude.toFixed(2)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button onClick={useMyLocation} title="Use my location"
                className="size-10 grid place-items-center glass rounded-xl hover:border-primary/50 hover:text-primary transition">
                <LocateFixed className="size-4" />
              </button>
              <button onClick={load} title="Refresh"
                className="size-10 grid place-items-center glass rounded-xl hover:border-primary/50 hover:text-primary transition">
                <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
              </button>
              <div className="hidden sm:flex glass rounded-xl overflow-hidden">
                {(["celsius", "fahrenheit"] as const).map((u) => (
                  <button key={u} onClick={() => setUnit(u)}
                    className={`px-3 h-10 text-xs font-bold transition ${unit === u ? "bg-cyan-gradient text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                    °{u === "celsius" ? "C" : "F"}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 space-y-8">
          {error && (
            <div className="glass rounded-2xl p-4 border-destructive/40 text-destructive-foreground bg-destructive/20 text-sm flex items-center justify-between">
              <span>{error}</span>
              <button onClick={() => setError(null)}><X className="size-4" /></button>
            </div>
          )}

          {/* DASHBOARD */}
          <section id="sec-dashboard" className="grid lg:grid-cols-3 gap-6 scroll-mt-24">
            {/* Hero */}
            <div className={`relative glass rounded-3xl overflow-hidden shadow-elevated lg:col-span-2 ${isDay ? "bg-hero-day" : "bg-hero-night"}`}>
              <div className="absolute inset-0 grid-bg opacity-20" />
              <div className="absolute -top-24 -right-24 size-80 rounded-full bg-accent/20 blur-3xl animate-pulse-glow" />
              <div className="absolute -bottom-24 -left-24 size-80 rounded-full bg-primary/25 blur-3xl animate-pulse-glow" />
              {/* Decorative real clouds */}
              <WeatherImage name="cloud" className="pointer-events-none select-none absolute top-4 left-6 w-24 md:w-32 opacity-70 animate-float-slow drop-shadow-[0_10px_20px_rgba(0,0,0,0.25)]" />
              <WeatherImage name="cloud" className="pointer-events-none select-none absolute top-10 right-1/3 w-16 md:w-20 opacity-50 animate-float drop-shadow-[0_8px_16px_rgba(0,0,0,0.2)]" />
              <WeatherImage name="cloud" className="pointer-events-none select-none absolute bottom-24 right-10 w-20 md:w-28 opacity-60 animate-float-slow drop-shadow-[0_10px_20px_rgba(0,0,0,0.2)]" />
              {isDay && (
                <WeatherImage name="sun" className="pointer-events-none select-none absolute -top-6 -right-6 w-28 md:w-36 opacity-80 animate-spin-slow drop-shadow-[0_0_40px_rgba(255,200,80,0.5)]" />
              )}

              <div className="relative grid md:grid-cols-2 gap-4 p-6 md:p-8">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 text-sm">
                      <MapPin className="size-4 text-primary-foreground/80" />
                      <span className="font-display font-bold text-primary-foreground">{city.name}</span>
                      {city.country && <span className="text-primary-foreground/70">· {city.country}</span>}
                      {city.country_code && <span className="text-lg leading-none">{countryFlag(city.country_code)}</span>}
                    </div>
                    <button
                      onClick={toggleFav}
                      title={isFav ? "Remove from favorites" : "Add to favorites"}
                      className={`ml-auto md:ml-0 size-8 grid place-items-center rounded-lg transition ${isFav ? "bg-accent/30 text-accent" : "bg-white/10 text-white/70 hover:text-white"}`}
                    >
                      <Heart className={`size-4 ${isFav ? "fill-current" : ""}`} />
                    </button>
                  </div>

                  <div className="text-xs font-mono text-primary-foreground/70" suppressHydrationWarning>
                    {localTime ? localTime.toLocaleString(undefined, { weekday: "long", hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—"}
                  </div>

                  {loading && !weather ? (
                    <div className="h-32 flex items-center"><Loader2 className="size-8 animate-spin text-primary-foreground" /></div>
                  ) : weather ? (
                    <>
                      <div className="flex items-end gap-4 mt-2">
                        <div className="text-7xl md:text-8xl font-display font-bold tracking-tighter text-primary-foreground leading-none drop-shadow-lg">
                          {Math.round(weather.current.temperature)}<span className="text-3xl">{unitSym}</span>
                        </div>
                        <div className="pb-3">
                          <div className="text-lg font-display font-semibold text-primary-foreground">{meta?.label}</div>
                          <div className="text-xs text-primary-foreground/80">Feels {Math.round(weather.current.apparent)}{unitSym}</div>
                          <div className="text-xs text-primary-foreground/80 font-mono">
                            H {Math.round(weather.daily[0]?.tempMax ?? 0)}° / L {Math.round(weather.daily[0]?.tempMin ?? 0)}°
                          </div>
                        </div>
                      </div>
                    </>
                  ) : null}
                </div>

                <div className="flex items-center justify-center relative min-h-[180px]">
                  {weather && (
                    <WeatherImage
                      name={heroImg}
                      alt={meta?.label ?? "Weather"}
                      className="w-44 h-44 md:w-60 md:h-60 object-contain animate-float drop-shadow-[0_20px_30px_rgba(0,0,0,0.35)]"
                    />
                  )}
                </div>
              </div>

              {/* Quick stats strip */}
              {weather && (
                <div className="relative grid grid-cols-2 sm:grid-cols-4 gap-px bg-white/10 border-t border-white/10">
                  <HeroStat icon={<Wind className="size-4" />} label="Wind" value={`${Math.round(weather.current.windSpeed)} ${speedUnit}`} hint={windDirText(weather.current.windDir)} />
                  <HeroStat icon={<Droplets className="size-4" />} label="Humidity" value={`${weather.current.humidity}%`} />
                  <HeroStat icon={<Gauge className="size-4" />} label="Pressure" value={`${Math.round(weather.current.pressure)} hPa`} />
                  <HeroStat icon={<Eye className="size-4" />} label="Visibility" value={`${(weather.current.visibility / 1000).toFixed(1)} km`} />
                </div>
              )}
            </div>

            {/* Map */}
            <div id="sec-map" className="glass rounded-3xl p-3 overflow-hidden flex flex-col scroll-mt-24 min-h-[360px]">
              <div className="flex items-center justify-between px-2 pt-1 pb-2">
                <h2 className="font-display font-semibold text-sm tracking-wide uppercase text-muted-foreground flex items-center gap-2">
                  <MapPin className="size-4 text-primary" /> Live Map
                </h2>
                <span className="text-[10px] font-mono text-muted-foreground">
                  {city.latitude.toFixed(3)}, {city.longitude.toFixed(3)}
                </span>
              </div>
              <div className="flex-1 min-h-[300px] rounded-2xl overflow-hidden">
                {mounted && (
                  <CityMap lat={city.latitude} lon={city.longitude} label={`${city.name}${city.country ? ", " + city.country : ""}`} />
                )}
              </div>
            </div>
          </section>

          {/* HOURLY */}
          {weather && (
            <section id="sec-hourly" className="glass rounded-3xl p-5 md:p-6 scroll-mt-24">
              <div className="flex items-center justify-between mb-5 flex-wrap gap-2">
                <div>
                  <h2 className="font-display font-bold text-xl">Next 24 Hours</h2>
                  <p className="text-xs text-muted-foreground">Temperature & precipitation outlook · {weather.timezone}</p>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-cyan-gradient" /> Temp</span>
                  <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-accent" /> Rain %</span>
                </div>
              </div>
              <HourlyStrip weather={weather} unitSym={unitSym} />
            </section>
          )}

          {/* 7-DAY FORECAST */}
          {weather && (
            <section id="sec-forecast" className="glass rounded-3xl p-5 md:p-6 scroll-mt-24">
              <div className="flex items-center justify-between mb-5 flex-wrap gap-2">
                <div>
                  <h2 className="font-display font-bold text-xl">7-Day Forecast</h2>
                  <p className="text-xs text-muted-foreground">Daily high / low with rain chance</p>
                </div>
              </div>
              <DailyList weather={weather} unitSym={unitSym} speedUnit={speedUnit} />
            </section>
          )}

          {/* DETAILS / AIR & SUN */}
          {weather && (
            <section id="sec-details" className="grid md:grid-cols-2 lg:grid-cols-4 gap-4 scroll-mt-24">
              <DetailCard icon={<Thermometer className="size-5" />} label="Feels Like" value={`${Math.round(weather.current.apparent)}${unitSym}`} hint="Apparent temperature" tint="cyan" />
              <DetailCard icon={<Activity className="size-5" />} label="UV Index" value={String(Math.round(weather.current.uvIndex))} hint={uvLabel(weather.current.uvIndex)} tint="warm" progress={Math.min(weather.current.uvIndex / 11, 1)} />
              <DetailCard icon={<Sunrise className="size-5" />} label="Sunrise" value={fmtTime(weather.daily[0]?.sunrise)} hint="Local time" tint="warm" />
              <DetailCard icon={<Sunset className="size-5" />} label="Sunset" value={fmtTime(weather.daily[0]?.sunset)} hint="Local time" tint="cyan" />
              <DetailCard icon={<Droplets className="size-5" />} label="Humidity" value={`${weather.current.humidity}%`} hint={humidityHint(weather.current.humidity)} tint="cyan" progress={weather.current.humidity / 100} />
              <DetailCard icon={<Wind className="size-5" />} label="Wind" value={`${Math.round(weather.current.windSpeed)} ${speedUnit}`} hint={windDirText(weather.current.windDir)} tint="cyan" progress={Math.min(weather.current.windSpeed / 60, 1)} />
              <DetailCard icon={<Gauge className="size-5" />} label="Pressure" value={`${Math.round(weather.current.pressure)} hPa`} hint={pressureHint(weather.current.pressure)} tint="warm" />
              <DetailCard icon={<Eye className="size-5" />} label="Visibility" value={`${(weather.current.visibility / 1000).toFixed(1)} km`} hint={visibilityHint(weather.current.visibility)} tint="cyan" progress={Math.min(weather.current.visibility / 20000, 1)} />
            </section>
          )}

          {/* FAVORITES */}
          <section id="sec-favorites" className="scroll-mt-24">
            <div className="flex items-end justify-between mb-3 px-1">
              <div>
                <h2 className="font-display font-bold text-xl">Favorite Cities</h2>
                <p className="text-xs text-muted-foreground">Saved locally on this device</p>
              </div>
              <span className="text-[11px] text-muted-foreground font-mono">{favorites.length}/10</span>
            </div>
            {favorites.length === 0 ? (
              <div className="glass rounded-3xl p-8 text-center text-sm text-muted-foreground">
                Tap the <Heart className="inline size-3.5 mx-1" /> on any city to save it here.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {favorites.map((c) => (
                  <div key={`fav-${c.id}-${c.latitude}`}
                    className="glass rounded-2xl p-4 group relative hover:border-primary/50 transition cursor-pointer"
                    onClick={() => pickCity(c)}>
                    <button onClick={(e) => { e.stopPropagation(); removeFav(c); }}
                      className="absolute top-2 right-2 size-6 grid place-items-center rounded-md opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition">
                      <Trash2 className="size-3" />
                    </button>
                    <div className="text-2xl mb-2">{countryFlag(c.country_code)}</div>
                    <div className="font-display font-semibold text-sm truncate">{c.name}</div>
                    <div className="text-xs text-muted-foreground truncate">{c.country || `${c.latitude.toFixed(2)}, ${c.longitude.toFixed(2)}`}</div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* HIGHLIGHTS — popular cities */}
          <section id="sec-highlights" className="scroll-mt-24">
            <div className="flex items-end justify-between mb-3 px-1">
              <div>
                <h2 className="font-display font-bold text-xl">Popular Cities</h2>
                <p className="text-xs text-muted-foreground">Quick jump to top destinations</p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {QUICK_CITIES.map((c) => (
                <button key={c.id} onClick={() => pickCity(c)}
                  className="glass rounded-2xl p-4 text-left hover:border-primary/50 hover:shadow-glow transition group flex items-center gap-3">
                  <div className="text-3xl">{countryFlag(c.country_code)}</div>
                  <div className="flex-1 min-w-0">
                    <div className="font-display font-semibold text-sm group-hover:text-primary transition truncate">{c.name}</div>
                    <div className="text-xs text-muted-foreground truncate">{c.country}</div>
                  </div>
                  <ArrowUp className="size-4 -rotate-45 text-muted-foreground group-hover:text-primary transition" />
                </button>
              ))}
            </div>
          </section>

          {/* SETTINGS */}
          <section id="sec-settings" className="glass rounded-3xl p-6 scroll-mt-24">
            <h2 className="font-display font-bold text-xl mb-1">Settings</h2>
            <p className="text-xs text-muted-foreground mb-5">Customize how SkyCast displays data.</p>
            <div className="space-y-4">
              <SettingRow label="Temperature unit" hint="Switch between metric and imperial">
                <div className="flex glass rounded-xl overflow-hidden">
                  {(["celsius", "fahrenheit"] as const).map((u) => (
                    <button key={u} onClick={() => setUnit(u)}
                      className={`px-4 h-10 text-xs font-bold transition ${unit === u ? "bg-cyan-gradient text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                      °{u === "celsius" ? "C" : "F"}
                    </button>
                  ))}
                </div>
              </SettingRow>
              <SettingRow label="Auto refresh" hint="Live data refreshes every 5 minutes">
                <span className="text-xs font-mono text-success">● ON</span>
              </SettingRow>
              <SettingRow label="Clear favorites" hint="Removes all saved cities">
                <button onClick={() => { setFavorites([]); saveFavs([]); }}
                  className="px-3 h-10 rounded-xl text-xs font-bold text-destructive bg-destructive/15 hover:bg-destructive/25 transition">
                  Clear
                </button>
              </SettingRow>
            </div>
          </section>

         
        </main>
      </div>
    </div>
  );
}

/* ============== Sub-components ============== */

function HeroStat({ icon, label, value, hint }: { icon: React.ReactNode; label: string; value: string; hint?: string }) {
  return (
    <div className="px-4 py-3 bg-black/15 backdrop-blur">
      <div className="flex items-center gap-1.5 text-primary-foreground/80 text-[10px] uppercase tracking-wider font-semibold">{icon}{label}</div>
      <div className="mt-1 font-mono font-bold text-base md:text-lg text-primary-foreground">
        {value} {hint && <span className="text-xs text-primary-foreground/70 font-normal ml-1">{hint}</span>}
      </div>
    </div>
  );
}

function HourlyStrip({ weather, unitSym }: { weather: WeatherBundle; unitSym: string }) {
  const temps = weather.hourly.map(h => h.temp);
  const min = Math.min(...temps);
  const max = Math.max(...temps);
  const range = Math.max(max - min, 1);
  return (
    <div className="flex gap-3 overflow-x-auto hide-scrollbar pb-2 -mx-1 px-1">
      {weather.hourly.map((h, i) => {
        const img = codeToImage(h.code, h.isDay);
        const d = new Date(h.time);
        const tempPct = ((h.temp - min) / range) * 100;
        return (
          <div key={h.time}
            className="flex-shrink-0 w-24 glass rounded-2xl p-3 flex flex-col items-center gap-2 hover:border-primary/40 hover:-translate-y-0.5 transition">
            <div className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">
              {i === 0 ? "Now" : d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
            </div>
            <WeatherImage name={img} className="size-12 object-contain animate-float-slow" />
            <div className="font-mono font-bold text-lg">{Math.round(h.temp)}°</div>
            {/* Temp bar */}
            <div className="w-full h-1 rounded-full bg-muted/40 overflow-hidden">
              <div className="h-full bg-cyan-gradient rounded-full transition-all" style={{ width: `${Math.max(tempPct, 8)}%` }} />
            </div>
            {/* Rain prob */}
            <div className="flex items-center gap-1 text-[10px] text-accent font-mono">
              <Droplets className="size-2.5" />{h.precipProb}%
            </div>
          </div>
        );
      })}
    </div>
  );
}

function DailyList({ weather, unitSym, speedUnit }: { weather: WeatherBundle; unitSym: string; speedUnit: string }) {
  const globalMin = Math.min(...weather.daily.map(x => x.tempMin));
  const globalMax = Math.max(...weather.daily.map(x => x.tempMax));
  const totalRange = Math.max(globalMax - globalMin, 1);
  return (
    <div className="space-y-2">
      {weather.daily.map((d, i) => {
        const img = codeToImage(d.code, 1);
        const m = describeWeather(d.code, 1);
        const date = new Date(d.date);
        const dayLabel = i === 0 ? "Today" : i === 1 ? "Tomorrow" : date.toLocaleDateString(undefined, { weekday: "long" });
        const left = ((d.tempMin - globalMin) / totalRange) * 100;
        const width = ((d.tempMax - d.tempMin) / totalRange) * 100;
        return (
          <div key={d.date}
            className="grid grid-cols-12 items-center gap-3 py-2.5 px-3 rounded-2xl hover:bg-primary/5 transition border border-transparent hover:border-primary/20">
            <div className="col-span-3 sm:col-span-2">
              <div className="font-display font-semibold text-sm">{dayLabel}</div>
              <div className="text-[10px] text-muted-foreground font-mono">{date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</div>
            </div>
            <div className="col-span-2 flex items-center gap-2">
              <WeatherImage name={img} className="size-10 object-contain" />
              <div className="hidden md:block text-xs text-muted-foreground truncate">{m.label}</div>
            </div>
            <div className="col-span-2 sm:col-span-1 flex items-center gap-1 text-xs text-accent font-mono">
              <Droplets className="size-3" />{d.precipProbMax}%
            </div>
            <div className="col-span-5 sm:col-span-7 flex items-center gap-2 sm:gap-3">
              <span className="text-xs font-mono text-muted-foreground w-10 text-right">{Math.round(d.tempMin)}°</span>
              <div className="relative flex-1 h-2 bg-muted/40 rounded-full overflow-hidden">
                <div
                  className="absolute h-full bg-gradient-to-r from-primary via-warm to-accent rounded-full shadow-glow"
                  style={{ left: `${left}%`, width: `${Math.max(width, 6)}%` }}
                />
              </div>
              <span className="text-xs font-mono font-bold w-10">{Math.round(d.tempMax)}°</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function DetailCard({
  icon, label, value, hint, tint = "cyan", progress,
}: {
  icon: React.ReactNode; label: string; value: string; hint?: string;
  tint?: "cyan" | "warm"; progress?: number;
}) {
  const bar = tint === "warm" ? "bg-warm-gradient" : "bg-cyan-gradient";
  return (
    <div className="glass rounded-2xl p-4 group hover:border-primary/40 transition">
      <div className="flex items-center justify-between text-muted-foreground text-xs">
        <div className="flex items-center gap-2 uppercase tracking-wider font-semibold">{icon}{label}</div>
        {hint && <span className="text-[10px] text-muted-foreground/80">{hint}</span>}
      </div>
      <div className="mt-3 font-mono font-bold text-2xl">{value}</div>
      {progress != null && (
        <div className="mt-3 h-1.5 w-full rounded-full bg-muted/40 overflow-hidden">
          <div className={`h-full ${bar} rounded-full transition-all duration-700`} style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      )}
    </div>
  );
}

function SettingRow({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-muted/20 border border-border">
      <div>
        <div className="font-display font-semibold text-sm">{label}</div>
        {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
      </div>
      <div>{children}</div>
    </div>
  );
}

function uvLabel(uv: number) {
  if (uv < 3) return "Low";
  if (uv < 6) return "Moderate";
  if (uv < 8) return "High";
  if (uv < 11) return "Very High";
  return "Extreme";
}
function humidityHint(h: number) { return h < 30 ? "Dry" : h < 60 ? "Comfortable" : h < 80 ? "Humid" : "Very humid"; }
function pressureHint(p: number) { return p < 1000 ? "Low" : p < 1020 ? "Normal" : "High"; }
function visibilityHint(v: number) { const km = v / 1000; return km < 1 ? "Poor" : km < 5 ? "Moderate" : km < 10 ? "Good" : "Excellent"; }
function fmtTime(iso?: string) { if (!iso) return "—"; return new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }); }
