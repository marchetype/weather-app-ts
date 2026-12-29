import "./style.css";
import { findPlace, getForecast, type Place } from "./weather";

const HOME_KEY = "hometown";
const FAVORITES_KEY = "favorites";
const MAX_FAVORITES = 5;

const get = <T extends Element>(selector: string) =>
  document.querySelector<T>(selector)!;

const form = get<HTMLFormElement>("#search-form");
const input = get<HTMLInputElement>("#location");
const searchButton = get<HTMLButtonElement>("#search-form button");
const homeButton = get<HTMLButtonElement>("#set-home");
const favoriteButton = get<HTMLButtonElement>("#toggle-favorite");
const homeIndicator = get<HTMLDivElement>("#home-indicator");
const statusText = get<HTMLParagraphElement>("#status");
const message = get<HTMLParagraphElement>("#message");
const list = get<HTMLUListElement>("#forecast");
const favoritesList = get<HTMLUListElement>("#favorites-list");

let currentPlace: Place | undefined;

let messageTimer: number | undefined;

function showTemporaryMessage(text: string) {
  window.clearTimeout(messageTimer); // restart the countdown
  message.textContent = text;
  messageTimer = window.setTimeout(() => {
    message.textContent = "";
  }, 10_000); // 10 seconds, in milliseconds
}

function load<T>(key: string, fallback: T): T {
  try {
    const saved = localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : fallback;
  } catch {
    return fallback;
  }
}

function save(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    message.textContent = "Couldn't save in this browser.";
    return false;
  }
}

const getHometown = () => load<Place | undefined>(HOME_KEY, undefined);
const getFavorites = () => load<Place[]>(FAVORITES_KEY, []);

const samePlace = (a?: Place, b?: Place) =>
  !!a && !!b && a.latitude === b.latitude && a.longitude === b.longitude;

// Hometown first, then the other favorites, with no duplicates
function menuPlaces(home = getHometown()): Place[] {
  const others = getFavorites().filter((p) => !samePlace(p, home));
  return home ? [home, ...others] : others;
}

function renderFavorites() {
  favoritesList.replaceChildren();

  for (const place of menuPlaces()) {
    const item = document.createElement("li");
    const link = document.createElement("button");
    link.type = "button";
    link.textContent = place.name;
    // Hover text tells apart cities with the same name
    link.title = [place.admin1, place.country].filter(Boolean).join(", ");
    link.addEventListener("click", () => showForecast(() => place));
    item.append(link);
    favoritesList.append(item);
  }
}

function updateControls(place: Place) {
  const isHome = samePlace(place, getHometown());
  const isFavorite = getFavorites().some((p) => samePlace(p, place));

  homeIndicator.hidden = !isHome;
  homeButton.hidden = isHome;
  favoriteButton.hidden = isHome; // hometown is already in the menu
  favoriteButton.textContent = isFavorite
    ? "Remove favorite"
    : "Add to favorites";
}

async function showForecast(getPlace: () => Place | Promise<Place>) {
  if (searchButton.disabled) return; // a forecast is already loading
  searchButton.disabled = true;

  try {
    currentPlace = undefined;
    homeButton.hidden = true;
    favoriteButton.hidden = true;
    homeIndicator.hidden = true;
    message.textContent = "";
    statusText.textContent = "Loading...";
    list.replaceChildren();

    const place = await getPlace();
    const days = await getForecast(place);

    currentPlace = place;
    statusText.textContent = [place.name, place.admin1, place.country]
      .filter(Boolean)
      .join(", ");

    for (const day of days) {
      const item = document.createElement("li");
      const label = new Date(`${day.date}T00:00`).toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
      });
      item.textContent = `${label}\nHigh ${day.high}°F\nLow ${day.low}°F`;
      list.append(item);
    }

    updateControls(place);
  } catch (error) {
    statusText.textContent =
      error instanceof Error ? error.message : "Something went wrong";
  } finally {
    searchButton.disabled = false;
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const query = input.value.trim();
  if (query) showForecast(() => findPlace(query));
});

homeButton.addEventListener("click", () => {
  if (!currentPlace) return;
  const place = currentPlace;

  // Everything in the menu now, including the old hometown
  const menu = menuPlaces();
  const updated = menu.some((p) => samePlace(p, place))
    ? menu
    : [...menu, place];

  if (updated.length > MAX_FAVORITES) {
    showTemporaryMessage("Favorites are full. Remove one first.");
    return;
  }

  if (save(FAVORITES_KEY, updated) && save(HOME_KEY, place)) {
    message.textContent = "";
    updateControls(place);
    renderFavorites();
  }
});

favoriteButton.addEventListener("click", () => {
  const place = currentPlace;
  if (!place) return;

  const favorites = getFavorites();
  const others = favorites.filter((p) => !samePlace(p, place));
  const adding = others.length === favorites.length;

  if (adding && menuPlaces().length >= MAX_FAVORITES) {
    showTemporaryMessage("Favorites are full. Remove one first.");
    return;
  }
  if (save(FAVORITES_KEY, adding ? [...favorites, place] : others)) {
    message.textContent = "";
    updateControls(place);
    renderFavorites();
  }
});

renderFavorites();
const hometown = getHometown();
if (hometown) showForecast(() => hometown);