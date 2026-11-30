export interface GtaMediaItem {
  id: string;
  title: string;
  shortLabel?: string;
  category: "Key Art" | "Screenshot" | "Location" | "Character";
  caption: string;
  src: string;
}

function backdrop(color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540"><rect width="960" height="540" fill="#111419"/><path d="M0 480 400 0h170L160 540H0zM440 540 860 0h100v80L610 540z" fill="${color}" opacity=".32"/><path d="M0 460 370 0M530 540 960 8" stroke="${color}" stroke-opacity=".5" stroke-width="2"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export const GTA_LOGO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 100"><text x="4" y="76" fill="#fff" font-size="70" font-family="sans-serif" font-weight="bold">VI Launcher</text></svg>')}`;
export const GTA_COVER_ART = backdrop("#586e84");

export const GTA_HERO_BACKGROUNDS: GtaMediaItem[] = [
  { id: "slate", title: "Slate", category: "Key Art", caption: "Slate launcher theme", src: GTA_COVER_ART },
  { id: "copper", title: "Copper", category: "Key Art", caption: "Copper launcher theme", src: backdrop("#a56a4f") },
  { id: "violet", title: "Violet", category: "Key Art", caption: "Violet launcher theme", src: backdrop("#765f99") },
];

export const GTA_GALLERY = GTA_HERO_BACKGROUNDS;
