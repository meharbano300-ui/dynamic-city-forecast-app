import sunImg from "@/assets/weather-sun.png";
import cloudImg from "@/assets/weather-cloud.png";
import partlyImg from "@/assets/weather-partly.png";
import rainImg from "@/assets/weather-rain.png";
import thunderImg from "@/assets/weather-thunder.png";
import snowImg from "@/assets/weather-snow.png";
import nightImg from "@/assets/weather-night.png";

export type WeatherImageKey =
  | "sun" | "cloud" | "partly" | "rain" | "thunder" | "snow" | "night" | "fog";

const map: Record<WeatherImageKey, string> = {
  sun: sunImg,
  cloud: cloudImg,
  partly: partlyImg,
  rain: rainImg,
  thunder: thunderImg,
  snow: snowImg,
  night: nightImg,
  fog: cloudImg,
};

export function WeatherImage({
  name,
  className,
  alt = "",
}: {
  name: WeatherImageKey;
  className?: string;
  alt?: string;
}) {
  return (
    <img
      src={map[name]}
      alt={alt}
      className={className}
      loading="lazy"
      draggable={false}
    />
  );
}

/** Map WMO weather code + day/night flag to one of our real images */
export function codeToImage(code: number, isDay = 1): WeatherImageKey {
  if (code === 0) return isDay ? "sun" : "night";
  if (code === 1) return isDay ? "sun" : "night";
  if (code === 2) return isDay ? "partly" : "night";
  if (code === 3) return "cloud";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 67) return "rain";
  if (code >= 71 && code <= 77) return "snow";
  if (code >= 80 && code <= 82) return "rain";
  if (code >= 85 && code <= 86) return "snow";
  if (code >= 95) return "thunder";
  return "cloud";
}
