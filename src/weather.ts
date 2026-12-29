export interface Place {
  name: string;
  country?: string;
  admin1?: string; // state or region
  latitude: number;
  longitude: number;
}

export interface Day {
  date: string;
  high: number;
  low: number;
  cloudCover: number | null;
  rainChance: number | null;
  precipitation: number | null;
}

interface ForecastResponse {
  daily: {
    time: string[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    cloud_cover_mean: (number | null)[];
    precipitation_probability_max: (number | null)[];
    precipitation_sum: (number | null)[];
  };
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Request failed (${response.status})`);
  }
  return (await response.json()) as T;
}

export async function findPlace(query: string): Promise<Place> {
  const params = new URLSearchParams({ name: query, count: "1" });
  const data = await getJson<{ results?: Place[] }>(
    `https://geocoding-api.open-meteo.com/v1/search?${params}`
  );

  const place = data.results?.[0];
  if (!place) {
    throw new Error(`No location found for "${query}"`);
  }
  return place;
}

export async function getForecast(place: Place): Promise<Day[]> {
  const params = new URLSearchParams({
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    daily: "temperature_2m_max,temperature_2m_min,cloud_cover_mean,precipitation_probability_max,precipitation_sum",
    precipitation_unit: "inch",
    temperature_unit: "fahrenheit",
    timezone: "auto",
    forecast_days: "5",
  });
  const { daily } = await getJson<ForecastResponse>(
    `https://api.open-meteo.com/v1/forecast?${params}`
  );

  return daily.time.map((date, i) => ({
  date,
  high: daily.temperature_2m_max[i],
  low: daily.temperature_2m_min[i],
  cloudCover: daily.cloud_cover_mean[i],
  rainChance: daily.precipitation_probability_max[i],
  precipitation: daily.precipitation_sum[i],
  }));
}