/// <reference types="google.maps" />
import type { Day, Place } from "./weather";

let loading: Promise<void> | undefined;

function loadGoogle() {
  loading ??= new Promise<void>((resolve, reject) => {
    (window as any).mapsReady = () => resolve();
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${import.meta.env.VITE_GOOGLE_MAPS_KEY}&loading=async&callback=mapsReady`;
    script.onerror = () => {
      loading = undefined;
      reject(new Error("Google Maps didn't load"));
    };
    document.head.append(script);
  });
  return loading;
}

const INDOOR = ["museum", "bowling alley", "aquarium", "art gallery", "indoor climbing gym", "escape room"];
const OUTDOOR = ["park", "hiking trail", "botanical garden", "zoo", "outdoor market", "scenic viewpoint"];

const pick = <T>(items: T[]) => items[Math.floor(Math.random() * items.length)];

function element(tag: string, className: string, text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function link(text: string, url: string) {
  const a = document.createElement("a");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener";
  a.textContent = text;
  return a;
}

export async function showActivity(card: HTMLElement, place: Place, day: Day) {
  if (card.dataset.state) return; // already loading or loaded
  card.dataset.state = "busy";
  card.textContent = "Finding an activity…";

  const indoors =
    (day.rainChance ?? 0) >= 40 ||
    (day.precipitation ?? 0) > 0.1 ||
    day.high < 45 ||
    day.high > 95;

  try {
    await loadGoogle();
    const { Place: GooglePlace } = (await google.maps.importLibrary(
      "places"
    )) as google.maps.PlacesLibrary;

    const { places } = await GooglePlace.searchByText({
      textQuery: pick(indoors ? INDOOR : OUTDOOR),
      fields: [
        "displayName", "formattedAddress", "photos", "googleMapsURI",
        "rating", "userRatingCount", "businessStatus",
        "primaryTypeDisplayName",
      ],
      locationBias: {
        center: { lat: place.latitude, lng: place.longitude },
        radius: 15000, // meters
      },
      maxResultCount: 10,
    });

    const options = places.filter(
      (p) => p.photos?.length && p.businessStatus === "OPERATIONAL"
    );
    if (!options.length) throw new Error("No matches");

    const spot = pick(options);
    const photo = spot.photos![0];

    const image = document.createElement("img");
    image.src = photo.getURI({ maxWidth: 500 });
    image.alt = spot.displayName ?? "Activity";

    const credit = element("div", "tcg-credit", "Google Maps · Photo: ");
    for (const author of photo.authorAttributions) {
      credit.append(
        author.uri ? link(author.displayName, author.uri) : author.displayName
      );
    }

    const details = element("div", "tcg-text");
    details.append(
      element("p", "", spot.formattedAddress ?? ""),
      element("p", "", spot.rating ? `★ ${spot.rating} (${spot.userRatingCount} ratings)` : "Not yet rated")
    );
    if (spot.googleMapsURI) {
      details.append(link("View on Google Maps", spot.googleMapsURI));
    }

    card.classList.toggle("indoor", indoors);
    card.replaceChildren(
      element("div", "tcg-name", spot.displayName ?? "Activity"),
      image,
      element("div", "tcg-type", `${indoors ? "Indoor" : "Outdoor"} · ${spot.primaryTypeDisplayName ?? "Activity"}`),
      details,
      credit
    );
    card.dataset.state = "done";
  } catch (error) {
    console.error(error);
    delete card.dataset.state; // flip again to retry
    card.textContent = "Couldn't find an activity. Flip twice to retry.";
  }
}