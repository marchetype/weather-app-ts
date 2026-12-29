

export function setupDeck(
  list: HTMLElement,
  prev: HTMLButtonElement,
  next: HTMLButtonElement
) {
  let current = 0;
  let startX: number | undefined;

  const cards = () => Array.from(list.children) as HTMLElement[];

  function render() {
  const all = cards();
  const half = Math.floor(all.length / 2);

  all.forEach((card, i) => {
    // 0 is the front card, negative fans left, positive fans right
    const offset = ((i - current + half + all.length) % all.length) - half;
    card.style.setProperty("--offset", String(offset));
    card.style.setProperty("--drag", "0px");
    card.style.zIndex = String(all.length - Math.abs(offset));
    card.setAttribute("aria-hidden", String(offset !== 0));
  });
  prev.hidden = next.hidden = all.length === 0;
}

  function move(step: number) {
    const total = cards().length;
    if (!total) return;
    current = (current + step + total) % total; // wraps at both ends
    render();
  }

  prev.addEventListener("click", () => move(-1));
  next.addEventListener("click", () => move(1));

  list.addEventListener("pointerdown", (event) => {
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
    } else {
      render(); // snap back
    }
  }

  list.addEventListener("pointerup", endSwipe);
  list.addEventListener("pointercancel", endSwipe);

  return function reset() {
    current = 0;
    render();
  };
}