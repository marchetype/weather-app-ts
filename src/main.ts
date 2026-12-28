import "./style.css";
import { findPlace, getForecast } from "./weather";
const form = document.querySelector<HTMLFormElement>("#search-form")!;
const input = document.querySelector<HTMLInputElement>("#location")!;
const button = form.querySelector("button")!;
const statusText = document.querySelector<HTMLParagraphElement>("#status")!;
const list = document.querySelector<HTMLUListElement>("#forecast")!;

form.addEventListener("submit", async (event) => {
  event.preventDefault(); // stop the page from reloading

  const query = input.value.trim();
  if (!query) return;

  button.disabled = true;
  statusText.textContent = "Loading...";
  list.replaceChildren();

  try {
    const place = await findPlace(query);
    const days = await getForecast(place);

    statusText.textContent = [place.name, place.admin1, place.country]
      .filter(Boolean)
      .join(", ");

    for (const day of days) {
      const item = document.createElement("li");
      // Adding a time makes the date parse as local, not UTC
      const label = new Date(`${day.date}T00:00`).toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
      });
      item.textContent = `${label}: high ${day.high}°F, low ${day.low}°F`;
      list.append(item);
    }
  } catch (error) {
    statusText.textContent =
      error instanceof Error ? error.message : "Something went wrong";
  } finally {
    button.disabled = false;
  }
});