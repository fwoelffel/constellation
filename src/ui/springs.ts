/** A star away from its place: how far, and how fast it moves, in px and seconds. */
export type Body = { x: number; y: number; vx: number; vy: number; isHeld: boolean };
/** `home` pulls a star back to its place, `bond` pulls linked stars after each other, `drag` slows them all down. */
export type Feel = Readonly<{ home: number; bond: number; drag: number }>;

const STEP = 1 / 240; // short enough for the stiffest links not to blow up
const BOND_DRAG = 6; // or linked stars buzz against each other

export const atHome = (): Body => ({ x: 0, y: 0, vx: 0, vy: 0, isHeld: false });

/** Bonds act on the distance from home, so a constellation at rest keeps the shape its layout gave it. */
export function advance(bodies: readonly Body[], bonds: readonly (readonly [Body, Body])[], feel: Feel, seconds: number) {
  const count = Math.max(1, Math.round(seconds / STEP));
  const dt = seconds / count;
  for (let i = 0; i < count; i++) {
    for (const body of bodies) {
      body.vx -= (feel.home * body.x + feel.drag * body.vx) * dt;
      body.vy -= (feel.home * body.y + feel.drag * body.vy) * dt;
    }
    for (const [a, b] of bonds) {
      const pullX = (feel.bond * (b.x - a.x) + BOND_DRAG * (b.vx - a.vx)) * dt;
      const pullY = (feel.bond * (b.y - a.y) + BOND_DRAG * (b.vy - a.vy)) * dt;
      a.vx += pullX;
      a.vy += pullY;
      b.vx -= pullX;
      b.vy -= pullY;
    }
    for (const body of bodies) {
      if (body.isHeld) body.vx = body.vy = 0;
      body.x += body.vx * dt;
      body.y += body.vy * dt;
    }
  }
}

export const isResting = ({ x, y, vx, vy, isHeld }: Body) => !isHeld && Math.hypot(x, y) < 0.15 && Math.hypot(vx, vy) < 3;
