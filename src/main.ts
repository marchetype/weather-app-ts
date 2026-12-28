import "./style.css";
import { findPlace, getForecast, type Place } from "./weather";

const HOME_KEY = "hometown";

const form = document.querySelector<HTMLFormElement>("#search-form")!;
const input = document.querySelector<HTMLInputElement>("#location")!;
const button = form.querySelector("button")!;
const homeButton = document.querySelector<HTMLButtonElement>("#set-home")!;
const statusText = document.querySelector<HTMLParagraphElement>("#status")!;
const list = document.querySelector<HTMLUListElement>("#forecast")!;

let currentPlace: Place | undefined;

const homeIndicator = document.querySelector<HTMLDivElement>("#home-indicator")!;

function getHometown(): Place | undefined {
  try {
    const saved = localStorage.getItem(HOME_KEY);
    return saved ? (JSON.parse(saved) as Place) : undefined;
  } catch {
    return undefined;
  }
}

function updateHomeDisplay(place: Place) {
  const home = getHometown();
  const isHome =
    home?.latitude === place.latitude && home?.longitude === place.longitude;

  homeIndicator.hidden = !isHome;
  homeButton.hidden = isHome;
  homeButton.textContent = "Set as hometown";
}

async function showForecast(getPlace: () => Place | Promise<Place>) {
  button.disabled = true;

  try {
  homeButton.hidden = true;
  homeIndicator.hidden = true;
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

    updateHomeDisplay(place);
  } catch (error) {
    statusText.textContent =
      error instanceof Error ? error.message : "Something went wrong";
  } finally {
    button.disabled = false;
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const query = input.value.trim();
  if (query) showForecast(() => findPlace(query));
});

homeButton.addEventListener("click", () => {
  if (!currentPlace) return;
  try {
    localStorage.setItem(HOME_KEY, JSON.stringify(currentPlace));
    updateHomeDisplay(currentPlace);
  } catch {
    homeButton.textContent = "Couldn't save";
  }
});

const hometown = getHometown();
if (hometown) showForecast(() => hometown);