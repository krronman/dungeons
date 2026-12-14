import { walk } from "./map.js";
export const tickMs = 1000 / 30;
// Keep only a short history of confirmed positions. The simulation never reads render coordinates.
export class Motion {
  tracks = new Map();
  reset() {
    this.tracks.clear();
    this.floor = null;
  }
  push(g, now) {
    if (g.phase !== "play") {
      this.reset();
      return;
    }
    if (g.floor !== this.floor || g.tick < this.tick) {
      this.reset();
      this.floor = g.floor;
    }
    this.tick = g.tick;
    for (const actor of g.actors) this.record(actor, g, now, false);
    for (const foe of g.foes) this.record(foe, g, now, true);
    for (const [key, track] of this.tracks)
      if (track.tick !== g.tick || track.packet !== g.actors)
        this.tracks.delete(key);
  }
  record(entity, g, now, foe) {
    const key = foe ? "m" + entity.id : entity.id;
    let track = this.tracks.get(key);
    const gap = track ? g.tick - track.tick : 0;
    const last = track?.points.at(-1);
    const snap =
      !last ||
      gap > 6 ||
      now - track.received > 220 ||
      track.warp !== entity.warp ||
      track.alive !== !!entity.hp ||
      Math.hypot(entity.x - last.x, entity.y - last.y) >
        Math.max(1, gap) * 4.33;
    if (snap) {
      track = {
        points: [],
        pose: {},
        warp: entity.warp,
        alive: !!entity.hp,
        origin: now - g.tick * tickMs,
        delay: entity.id === g.id && !foe ? 1 : 1.6,
      };
      this.tracks.set(key, track);
    } else if (gap > 0) {
      // Keep a stable playback clock under arrival jitter and absorb short packet gaps.
      const error = now - (track.origin + g.tick * tickMs);
      track.origin += Math.max(-2, Math.min(2, error * 0.1));
      track.delay = Math.max(
        entity.id === g.id && !foe ? 1 : 1.6,
        track.delay * 0.95,
        Math.min(4, gap),
      );
    }
    if (!snap && !gap) track.points.pop();
    track.points.push({ tick: g.tick, x: entity.x, y: entity.y });
    if (track.points.length > 8) track.points.shift();
    track.tick = g.tick;
    track.received = now;
    track.packet = g.actors;
    Object.assign(track.pose, entity);
  }
  sample(entity, g, now, foe = false) {
    const track = this.tracks.get(foe ? "m" + entity.id : entity.id);
    if (!track) return entity;
    const points = track.points;
    const time = Math.min(
      track.tick,
      Math.max(
        track.cursor ?? -Infinity,
        (now - track.origin) / tickMs - track.delay,
      ),
    );
    track.cursor = time;
    while (points.length > 1 && points[1].tick <= time) points.shift();
    const [a, b] = points,
      pose = track.pose;
    const t = b ? Math.max(0, (time - a.tick) / (b.tick - a.tick)) : 0;
    pose.x = b ? a.x + (b.x - a.x) * t : a.x;
    pose.y = b ? a.y + (b.y - a.y) * t : a.y;
    if (!foe && b && !walk(g, pose)) {
      pose.x = a.x;
      pose.y = a.y;
    }
    return pose;
  }
}
export const motion = new Motion();
