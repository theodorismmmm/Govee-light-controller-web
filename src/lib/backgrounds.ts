export type BackgroundTone = "dark" | "light";

export type HomeBackground = {
  id: string;
  name: string;
  src: string;
  tone: BackgroundTone;
};

export const HOME_BACKGROUNDS: HomeBackground[] = [
  {
    id: "living-evening",
    name: "Living room",
    src: "/backgrounds/bg-living-evening.jpg",
    tone: "dark",
  },
  {
    id: "bedroom-night",
    name: "Bedroom",
    src: "/backgrounds/bg-bedroom-night.jpg",
    tone: "dark",
  },
  {
    id: "kitchen-day",
    name: "Kitchen",
    src: "/backgrounds/bg-kitchen-day.jpg",
    tone: "light",
  },
  {
    id: "studio-dusk",
    name: "Studio",
    src: "/backgrounds/bg-studio-dusk.jpg",
    tone: "dark",
  },
  {
    id: "hallway-dusk",
    name: "Hallway",
    src: "/backgrounds/bg-hallway-dusk.jpg",
    tone: "dark",
  },
  {
    id: "night-house",
    name: "Night",
    src: "/backgrounds/bg-night-house.jpg",
    tone: "dark",
  },
];

export const CUSTOM_BACKGROUND_ID = "custom";

export function getBackground(id: string): HomeBackground | undefined {
  return HOME_BACKGROUNDS.find((item) => item.id === id);
}

export async function fileToWallpaper(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Choose a photo to use as the home background.");
  }

  const bitmap = await createImageBitmap(file);
  const maxEdge = 1800;
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not process that photo.");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
  if (dataUrl.length > 2_400_000) {
    throw new Error("That photo is too large. Try a smaller image.");
  }
  return dataUrl;
}
