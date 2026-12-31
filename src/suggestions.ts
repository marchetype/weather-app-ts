import { findPlaces, type Place } from "./weather";

export function setupSuggestions(
  form: HTMLFormElement,
  input: HTMLInputElement,
  onSelect: (place: Place) => void
) {
  const box = document.querySelector<HTMLDivElement>("#search-box")!;
  const menu = document.querySelector<HTMLUListElement>("#suggestions")!;
  let timer: number | undefined;
  let latest = 0;

  const isActive = () => box.contains(document.activeElement);

  function close() {
    window.clearTimeout(timer);
    latest++; // ignore any request still on its way
    menu.hidden = true;
  }

  function show(...items: HTMLLIElement[]) {
    menu.replaceChildren(...items);
    menu.hidden = !isActive();
  }

  function note(text: string) {
    const item = document.createElement("li");
    item.textContent = text;
    return item;
  }

  async function search() {
    close();
    const request = latest;
    const query = input.value.trim();
    if (query.length < 2) return;

    try {
      const places = await findPlaces(query);
      if (request !== latest) return;

      if (!places.length) {
        show(note("No matching cities"));
        return;
      }

      show(
        ...places.map((place) => {
          const item = document.createElement("li");
          const button = document.createElement("button");
          button.type = "button";
          button.textContent = [place.name, place.admin1, place.admin2, place.country]
            .filter(Boolean)
            .join(", ");
          button.title = button.textContent;
          button.addEventListener("click", () => {
            close();
            input.value = place.name;
            input.blur();
            onSelect(place);
          });
          item.append(button);
          return item;
        })
      );
    } catch {
      if (request === latest) show(note("Search failed. Try again."));
    }
  }

  input.addEventListener("input", () => {
    close();
    timer = window.setTimeout(search, 300);
  });
  input.addEventListener("focus", search);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    input.focus();
    search();
  });

  // Keep the cursor in the input while clicking the list or Search button
    box.addEventListener("mousedown", (event) => {
    if (event.target !== input && event.target !== menu) event.preventDefault();
    });

  box.addEventListener("focusout", (event) => {
    if (!box.contains(event.relatedTarget as Node | null)) close();
  });

  box.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
  });
}