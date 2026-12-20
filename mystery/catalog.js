// One dis is the avatar's seven-cell outline at three world pixels per cell.
// Zoom is a camera transform only. Server positions are always in world pixels.
export const DIS = 7 * 3,
  ROUND_SECONDS = 180,
  GOLD_LIMIT = 50;
export const categories = {
  knife: "Knife Skins",
  gun: "Gun Skins",
  trail: "Knife Effects",
  kill: "Kill Effects",
  murderer: "Murderer Skills",
  innocent: "Innocent Skills",
};
export const items = {
  steel: {
    slot: "knife",
    name: "Steel",
    text: "Polished steel blade with a leather grip.",
  },
  jade: {
    slot: "knife",
    name: "Sea glass",
    text: "A jade blade with a bright mint edge.",
  },
  iron: { slot: "gun", name: "Iron", text: "Classic brushed metal revolver." },
  brass: {
    slot: "gun",
    name: "Sunset",
    text: "Warm brass finish with a dark grip.",
  },
  arc: {
    slot: "trail",
    name: "Moon arc",
    text: "A blue crescent follows each knife swing.",
  },
  sparks: {
    slot: "kill",
    name: "Stardust",
    text: "Violet sparks mark an elimination.",
  },
  ghost: {
    slot: "murderer",
    name: "Ghost",
    price: 1200,
    duration: 3000,
    cooldown: 40000,
    speed: 1.05,
    text: "Press F to vanish for 3 seconds and move 5% faster. Attacks still hit. Cooldown starts on activation and lasts 40 seconds.",
  },
  magnet: {
    slot: "innocent",
    name: "Magnet",
    price: 800,
    radius: 2 * DIS,
    text: "Automatically draw in visible gold within 2 dis. Walls block attraction. No cooldown.",
  },
};
export function starter() {
  return {
    owned: Object.keys(items).filter((id) => !items[id].price),
    equipped: { knife: "steel", gun: "iron", trail: "arc", kill: "sparks" },
  };
}
