export const categories = ["검", "활", "마력총", "방패", "창", "도끼"],
  classes = ["길잡이"],
  tiers = ["일반", "고급", "희귀", "유일", "전설", "신화"],
  colors = ["#cedbea", "#75eda1", "#58cfff", "#bd91ff", "#ffc05a", "#ff709a"],
  weights = [425, 350, 160, 50, 10, 5];
export function roll(n = Math.floor(Math.random() * 1000)) {
  return weights.findIndex((w) => (n -= w) < 0);
}
export const regions = [
  ["이끼 성채", "#33474e", "#71e5bb", "뿌리 군주"],
  ["노을 광산", "#543743", "#ffab67", "용암 거인"],
  ["달빛 지하묘지", "#39385e", "#ba9afa", "달의 망령"],
];
export const region = (f) => regions[Math.floor((f - 1) / 10) % regions.length];
export const stamina = { max: 100, drain: 20, regen: 15, restart: 20 };
export const playerWidth = 16,
  throwRange = 3 * playerWidth;
export const baseCost = 20;
export const upgradeCost = (item) => baseCost * 2 ** item.t;
export const scaling = { hp: 0.055, damage: 0.032 };
export function scaled(base, f, party = 1) {
  const depth = f - 1;
  return {
    hp: Math.round(base.hp * (1 + depth * scaling.hp) * party),
    dmg: Math.round(base.dmg * (1 + depth * scaling.damage)),
  };
}
export const rooms = {
  start: "시작 지점",
  exit: "출구",
  fight: "전투실",
  boss: "왕좌",
  shop: "상점",
  gift: "행운의 샘",
  buff: "축복의 제단",
  forge: "대장간",
  item: "보물고",
};
const names = [
  "낡은검 새벽칼 유리송곳 별의송가 월식",
  "버들활 솔바람 매의눈 서리시위 신기루",
  "불씨총 혜성포 별무리 수정총 뇌광포",
  "나무방패 철벽 빛의벽 거울성채 해일",
  "갈대창 용의이빨 번개창 얼음가시 하늘꿰기",
  "돌도끼 파도날 붉은달 산맥절단자 심판",
];
export const weapons = names.flatMap((row, k) =>
  row.split(" ").map((name, v) => {
    const [power, wait, reach, arc, wind] = [
      [15, 12, 43, 1.15, 3],
      [19, 16, 220, 0, 4],
      [10, 9, 177, 0, 2],
      [12, 19, 36, 1.5, 2],
      [20, 15, 66, 0.33, 3],
      [34, 23, 51, 1.4, 6],
    ][k];
    return {
      name,
      id: k * 5 + v,
      k,
      v,
      power: power + [0, 5, -2, 3, 9][v],
      wait: wait + [0, 2, -2, 0, 4][v],
      reach: reach + v * 3,
      arc: arc + v * 0.025,
      wind,
      shots: [1, 1, 3, 2, 1][v],
      speed: (k === 1 ? 8 : 10) + v,
      pierce: v === 4 ? 3 : 1,
      guard: k === 3 ? 12 + v : 0,
      crit: 0.06 + 0.04 * v,
    };
  }),
);
import { utilities } from "./utility.js";
export const label = (i) =>
  i
    ? tiers[i.t] +
      " · " +
      (i.util ? utilities[i.util].name : weapons[i.id].name)
    : "빈칸";
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
