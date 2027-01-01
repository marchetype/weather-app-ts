import "./style.css";
import { type Place } from "./weather";
import { getCachedForecast } from "./cache";
import { setupSuggestions } from "./suggestions";
import { setupDeck } from "./carousel";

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
const resetDeck = setupDeck(
  list,
  get<HTMLButtonElement>("#prev-day"),
  get<HTMLButtonElement>("#next-day")
);
const favoritesList = get<HTMLUListElement>("#favorites-list");
const hometownSlot = get<HTMLDivElement>("#hometown-slot");

let currentPlace: Place | undefined;
let messageTimer: number | undefined;

function showTemporaryMessage(text: string) {
  window.clearTimeout(messageTimer);
  message.textContent = text;
  messageTimer = window.setTimeout(() => {
    message.textContent = "";
  }, 10_000);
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

function createCityButton(place: Place) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "city";
  button.textContent = place.name;
  button.title = [place.admin1, place.country].filter(Boolean).join(", ");
  button.addEventListener("click", () => showForecast(() => place));
  return button;
}

function createFavoriteRow(place: Place, rowPlaces: WeakMap<Element, Place>) {
  const item = document.createElement("li");
  const handle = document.createElement("span");
  handle.className = "handle";
  handle.title = "Drag to reorder";

  handle.addEventListener("pointerdown", (start) => {
    if (start.button !== 0) return;
    start.preventDefault();
    item.classList.add("dragging");

    const move = (event: PointerEvent) => {
      if (event.pointerId !== start.pointerId) return;
      const next = Array.from(favoritesList.children).find((row) => {
        const box = row.getBoundingClientRect();
        return row !== item && event.clientY < box.top + box.height / 2;
      });
      favoritesList.insertBefore(item, next ?? null);
    };

    const stop = (event: PointerEvent) => {
      if (event.pointerId !== start.pointerId) return;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      item.classList.remove("dragging");

      const ordered = Array.from(
        favoritesList.children,
        (row) => rowPlaces.get(row)!
      );
      const home = getHometown();
      save(FAVORITES_KEY, home ? [home, ...ordered] : ordered);
      renderFavorites();
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  });

  item.append(createCityButton(place), handle);
  rowPlaces.set(item, place);
  return item;
}

function renderFavorites() {
  hometownSlot.replaceChildren();
  favoritesList.replaceChildren();

  const home = getHometown();
  const rowPlaces = new WeakMap<Element, Place>();

  for (const place of menuPlaces(home)) {
    if (samePlace(place, home)) {
      const button = createCityButton(place);
      const star = homeIndicator.querySelector("svg")!.cloneNode(true);
      button.prepend(star);
      hometownSlot.append(button);
    } else {
      favoritesList.append(createFavoriteRow(place, rowPlaces));
    }
  }
}

function updateControls(place: Place) {
  const isHome = samePlace(place, getHometown());
  const isFavorite = getFavorites().some((p) => samePlace(p, place));

  homeIndicator.hidden = !isHome;
  homeButton.hidden = isHome;
  favoriteButton.hidden = isHome;
  favoriteButton.textContent = isFavorite
    ? "Remove favorite"
    : "Add to favorites";
}

async function showForecast(getPlace: () => Place | Promise<Place>) {
  if (searchButton.disabled) return;
  searchButton.disabled = true;

  try {
    currentPlace = undefined;
    homeButton.hidden = true;
    favoriteButton.hidden = true;
    homeIndicator.hidden = true;
    message.textContent = "";
    statusText.textContent = "Loading...";
    list.replaceChildren();
    resetDeck();

    const place = await getPlace();
    const { days, savedAt } = await getCachedForecast(place);

    if (savedAt) {
      message.textContent = `Connection problem. Showing forecast saved ${new Date(savedAt).toLocaleString()}.`;
    }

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
      resetDeck();
      const front = document.createElement("div");
      front.className = "face";
      front.textContent = [
        label,
        `High ${day.high}°F`,
        `Low ${day.low}°F`,
        `Clouds ${day.cloudCover ?? "–"}%`,
        `Precip. chance ${day.rainChance ?? "–"}%`,
        `Amount ${day.precipitation ?? "–"} in`,
      ].join("\n");

      const sky =
        day.cloudCover === null ? "Sky unknown"
        : day.cloudCover < 30 ? "Mostly clear"
        : day.cloudCover < 70 ? "Partly cloudy"
        : "Mostly cloudy";

      const umbrella =
        day.rainChance === null ? "Rain chance unknown"
        : day.rainChance >= 40 ? "Bring an umbrella"
        : "Umbrella likely not needed";

      const back = document.createElement("div");
      back.className = "face back";
      back.textContent = [
        label,
        sky,
        `${Math.round(day.high - day.low)}°F swing`,
        umbrella,
      ].join("\n");

const flipper = document.createElement("div");
flipper.className = "flipper";
flipper.append(front, back);
item.append(flipper);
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

setupSuggestions(form, input, (place) => showForecast(() => place));

homeButton.addEventListener("click", () => {
  if (!currentPlace) return;
  const place = currentPlace;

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