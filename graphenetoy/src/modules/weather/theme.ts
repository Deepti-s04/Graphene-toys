/**
 * Weather → scene for the landing hero's background. Shared by server and browser (no secrets).
 *
 * The server reports the weather (condition, temperature, place) or, with no location, the
 * Indian season. The browser adds the time of day from its own clock and builds the scene:
 * sky tint, sun / low sun / moon and stars, clouds, rain / drizzle / storm / snow / mist, and
 * temperature and season touches (frost and a few flakes when cold, heat haze when hot,
 * fireflies on warm nights, petals in spring, leaves in autumn).
 *
 * Codes are WMO weather interpretation codes, as returned by Open-Meteo.
 */

export type Condition = "clear" | "partly" | "overcast" | "fog" | "drizzle" | "rain" | "storm" | "snow";
export type Season = "winter" | "spring" | "summer" | "monsoon" | "autumn";
export type TimeOfDay = "dawn" | "day" | "dusk" | "night";

export type WeatherMood = {
  condition: Condition;
  /** Rounded °C, when real weather was found. */
  temperatureC: number | null;
  /** Town name, when known (IP location only gives this on Vercel). */
  place: string | null;
  /** Indian season for the month. */
  season: Season;
  /** "weather": live conditions; "season": no location, so a typical day for the season. */
  source: "weather" | "season";
};

export function conditionFromCode(code: number): Condition {
  if (code === 0 || code === 1) return "clear";
  if (code === 2) return "partly";
  if (code === 3) return "overcast";
  if (code === 45 || code === 48) return "fog";
  if ((code >= 51 && code <= 57) || code === 80) return "drizzle";
  if ((code >= 61 && code <= 67) || code === 81 || code === 82) return "rain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95) return "storm";
  return "partly";
}

/** Indian seasons: Dec–Jan winter, Feb–Mar spring, Apr–Jun summer, Jul–Sep monsoon, Oct–Nov autumn. */
export function seasonFor(date: Date): Season {
  const month = date.getMonth() + 1;
  if (month === 12 || month === 1) return "winter";
  if (month <= 3) return "spring";
  if (month <= 6) return "summer";
  if (month <= 9) return "monsoon";
  return "autumn";
}

/** Typical weather for the season, used when there's no location. */
const SEASON_CONDITION: Record<Season, Condition> = {
  winter: "clear",
  spring: "clear",
  summer: "clear",
  monsoon: "rain",
  autumn: "partly",
};

export function seasonMood(date: Date): WeatherMood {
  const season = seasonFor(date);
  return { condition: SEASON_CONDITION[season], temperatureC: null, place: null, season, source: "season" };
}

/** From the browser's clock: dawn 5–7, day 7–17, dusk 17–19, night otherwise. */
export function timeOfDayFor(date: Date): TimeOfDay {
  const hour = date.getHours() + date.getMinutes() / 60;
  if (hour >= 5 && hour < 7) return "dawn";
  if (hour >= 7 && hour < 17) return "day";
  if (hour >= 17 && hour < 19) return "dusk";
  return "night";
}

export type Scene = {
  condition: Condition;
  season: Season;
  time: TimeOfDay;
  /** 14 °C or below (or winter, without a reading). */
  cold: boolean;
  /** 33 °C or above (or a summer day, without a reading). */
  hot: boolean;
};

export function sceneFor(mood: WeatherMood, time: TimeOfDay): Scene {
  const t = mood.temperatureC;
  return {
    condition: mood.condition,
    season: mood.season,
    time,
    cold: t !== null ? t <= 14 : mood.season === "winter",
    hot: t !== null ? t >= 33 : mood.season === "summer" && time === "day",
  };
}

const CONDITION_LABEL: Record<Condition, string> = {
  clear: "Clear",
  partly: "Partly cloudy",
  overcast: "Cloudy",
  fog: "Misty",
  drizzle: "Drizzly",
  rain: "Rainy",
  storm: "Stormy",
  snow: "Snowy",
};

const SEASON_TAGLINE: Record<Season, Record<TimeOfDay, string>> = {
  winter: {
    dawn: "Frosty morning, cosy toys",
    day: "Sunny and chilly: snug toys for winter",
    dusk: "Chilly evening, warm play",
    night: "Snug toys for cold winter nights",
  },
  spring: {
    dawn: "Fresh spring morning",
    day: "Spring is blooming: time to play outside",
    dusk: "Soft spring evening",
    night: "Calm spring night, quiet play",
  },
  summer: {
    dawn: "Early start before the heat",
    day: "Hot summer day: cool indoor picks",
    dusk: "Warm summer evening",
    night: "Warm summer night, fireflies out",
  },
  monsoon: {
    dawn: "Rainy monsoon morning",
    day: "Monsoon rain: cosy indoor picks",
    dusk: "Rainy evening, puddle-jump weather",
    night: "Rainy night, snug and dry",
  },
  autumn: {
    dawn: "Crisp autumn morning",
    day: "Golden autumn day",
    dusk: "Autumn sunset, leaves falling",
    night: "Cool autumn night",
  },
};

/** "Clear night & chilly in Pune · 9°C" for live weather; a seasonal line otherwise. */
export function sceneLine(mood: WeatherMood, scene: Scene): string {
  if (mood.source !== "weather") return SEASON_TAGLINE[scene.season][scene.time];
  let label = CONDITION_LABEL[scene.condition];
  if (scene.condition === "clear") {
    label = { dawn: "Clear sunrise", day: "Sunny", dusk: "Clear sunset", night: "Clear night" }[scene.time];
  } else if (scene.time === "night") {
    label += " night";
  }
  if (scene.cold && scene.condition !== "snow") label += " & chilly";
  if (scene.hot) label += " & hot";
  const place = mood.place ? ` in ${mood.place}` : "";
  const temp = mood.temperatureC !== null ? ` · ${mood.temperatureC}°C` : "";
  return `${label}${place}${temp}`;
}

export function sceneIcon(scene: Scene): string {
  switch (scene.condition) {
    case "storm":
      return "⛈️";
    case "rain":
      return "🌧️";
    case "drizzle":
      return "🌦️";
    case "snow":
      return "❄️";
    case "fog":
      return "🌫️";
    case "overcast":
      return "☁️";
    case "partly":
      return scene.time === "night" ? "☁️" : "⛅";
    default:
      if (scene.time === "night") return "🌙";
      if (scene.time === "dawn") return "🌅";
      if (scene.time === "dusk") return "🌇";
      return scene.cold ? "🌤️" : "☀️";
  }
}
