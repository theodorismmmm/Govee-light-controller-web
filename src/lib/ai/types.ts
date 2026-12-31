export const ANIMATION_KINDS = [
  "none",
  "breathe",
  "pulse",
  "rainbow",
  "candle",
  "sunrise",
  "sunset",
  "wave",
] as const;

export type AnimationKind = (typeof ANIMATION_KINDS)[number];

export type LightCommandTarget = {
  scope: "all" | "room" | "group" | "lights";
  room?: string;
  group?: string;
  deviceKeys?: string[];
};

export type LightCommand = {
  target: LightCommandTarget;
  power?: boolean;
  brightness?: number;
  color?: { r: number; g: number; b: number };
  colorTem?: number;
  presetId?: string;
};

export type LightAnimation = {
  kind: AnimationKind;
  target: LightCommandTarget;
  durationMs: number;
  loop: boolean;
};

export type LightingPlan = {
  reply: string;
  commands: LightCommand[];
  animation: LightAnimation | null;
};

export type LightCatalogItem = {
  key: string;
  name: string;
  room: string;
  group: boolean;
  power: boolean;
  brightness: number;
};
