import { findPlaces, type Place } from "./weather";

export function setupSuggestions(
  form: HTMLFormElement,
  input: HTMLInputElement,
  onSelect: (place: Place) => void
) {
  const menu = document.querySelector<HTMLUListElement>("#suggestions")!;
  let timer: number | undefined;
  let latest = 0;

  function close() {
    window.clearTimeout(timer);
    latest++; // ignore any request still on its way
    menu.hidden = true;
  }

  function showNote(text: string) {
    const item = document.createElement("li");
    item.textContent = text;
    menu.replaceChildren(item);
    menu.hidden = false;
  }

  async function search() {
    window.clearTimeout(timer);
    const request = ++latest;
    const query = input.value.trim();
    if (query.length < 2) {
      menu.hidden = true;
      return;
    }

    try {
      const places = await findPlaces(query);
      if (request !== latest) return; // the user has typed more since

      if (!places.length) {
        showNote("No matching cities");
        return;
      }

      menu.replaceChildren(
        ...places.map((place) => {
          const item = document.createElement("li");
          const button = document.createElement("button");
          button.type = "button";
          button.textContent = [place.name, place.admin1, place.admin2, place.country]
            .filter(Boolean)
            .join(", ");
          button.title = button.textContent; // full text on hover
          button.addEventListener("click", () => {
            close();
            input.value = place.name;
            onSelect(place);
          });
          item.append(button);
          return item;
        })
      );
      menu.hidden = false;
    } catch {
      if (request === latest) showNote("Search failed. Try again.");
    }
  }

  input.addEventListener("input", () => {
    close();
    timer = window.setTimeout(search, 300); // wait for a pause in typing
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    search();
  });

  // Close on Escape, or when clicking or tabbing elsewhere
  const closeIfOutside = (event: Event) => {
    if (!form.parentElement!.contains(event.target as Node)) close();
  };
  document.addEventListener("pointerdown", closeIfOutside);
  document.addEventListener("focusin", closeIfOutside);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
  });
}