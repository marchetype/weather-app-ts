import { getForecast, type Day, type Place } from "./weather";

export async function getCachedForecast(
  place: Place
): Promise<{ days: Day[]; savedAt?: number }> {
  const key = `forecast:${place.latitude},${place.longitude}`;
  let cached: { days: Day[]; time: number } | undefined;

  try {
    cached = JSON.parse(localStorage.getItem(key) ?? "null") ?? undefined;
  } catch {
    // no usable saved copy
  }

  // Under 30 minutes old: show it instantly
  if (cached && Date.now() - cached.time < 30 * 60_000) {
    return { days: cached.days };
  }

  try {
    const days = await getForecast(place);
    try {
      localStorage.setItem(key, JSON.stringify({ days, time: Date.now() }));
    } catch {
      // storage full or blocked; still show the forecast
    }
    return { days };
  } catch {
    const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD
    const days = cached?.days.filter((day) => day.date >= today);
    if (cached && days?.length) return { days, savedAt: cached.time };
    throw new Error("Couldn't load the forecast. Check your connection.");
  }
}