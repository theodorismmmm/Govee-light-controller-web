"use client";

import { CUSTOM_BACKGROUND_ID, getBackground } from "@/lib/backgrounds";

type Props = {
  backgroundId: string;
  customBackground: string | null;
};

export function HomeBackground({ backgroundId, customBackground }: Props) {
  const preset = getBackground(backgroundId) ?? getBackground("living-evening");
  const useCustom = backgroundId === CUSTOM_BACKGROUND_ID && customBackground;
  const src = useCustom ? customBackground : (preset?.src ?? "");
  const tone = useCustom ? "dark" : (preset?.tone ?? "dark");

  return (
    <>
      <div
        className="home-wallpaper"
        style={{ backgroundImage: src ? `url("${src}")` : undefined }}
        aria-hidden
      />
      <div className="home-wallpaper-dim" data-tone={tone} aria-hidden />
    </>
  );
}
