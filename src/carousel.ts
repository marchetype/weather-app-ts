export function setupDeck(
  list: HTMLElement,
  prev: HTMLButtonElement,
  next: HTMLButtonElement
) {
  let current = 0;
  let startX: number | undefined;

  const cards = () => Array.from(list.children) as HTMLElement[];
  const flip = () => {
  const card = cards()[current];
  if (card?.classList.toggle("flipped")) card.dispatchEvent(new Event("flip"));
  };

  function render() {
    const all = cards();
    const half = Math.floor(all.length / 2);

    all.forEach((card, i) => {
      const offset = ((i - current + half + all.length) % all.length) - half;
      card.style.setProperty("--offset", String(offset));
      card.style.setProperty("--drag", "0px");
      card.style.zIndex = String(all.length - Math.abs(offset));
      card.setAttribute("aria-hidden", String(offset !== 0));
      card.tabIndex = offset === 0 ? 0 : -1;
      if (offset !== 0) card.classList.remove("flipped");
    });
    prev.hidden = next.hidden = all.length === 0;
  }

  function move(step: number) {
    const total = cards().length;
    if (!total) return;
    current = (current + step + total) % total;
    render();
  }

  prev.addEventListener("click", () => move(-1));
  next.addEventListener("click", () => move(1));

  list.addEventListener("pointerdown", (event) => {
    if ((event.target as Element).closest("a")) return;
    if (!event.isPrimary || event.button !== 0) return;
    startX = event.clientX;
    list.setPointerCapture(event.pointerId);
    list.classList.add("swiping");
  });

  list.addEventListener("pointermove", (event) => {
    if (!event.isPrimary || startX === undefined) return;
    cards()[current]?.style.setProperty("--drag", `${event.clientX - startX}px`);
  });

  function endSwipe(event: PointerEvent) {
    if (!event.isPrimary || startX === undefined) return;
    const distance = event.clientX - startX;
    startX = undefined;
    list.classList.remove("swiping");

    if (event.type === "pointerup" && Math.abs(distance) > 50) {
      move(distance < 0 ? 1 : -1);
      return;
    }
    render(); // snap back

    // Barely moved, so treat it as a click
    const clicked = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest("li");
    if (
      event.type === "pointerup" &&
      Math.abs(distance) < 10 &&
      clicked === cards()[current]
    ) {
      flip();
    }
  }

  list.addEventListener("pointerup", endSwipe);
  list.addEventListener("pointercancel", endSwipe);

  list.addEventListener("keydown", (event) => {
    if ((event.target as Element).closest("a")) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      flip();
    }
  });

  return function reset() {
    current = 0;
    render();
  };
}