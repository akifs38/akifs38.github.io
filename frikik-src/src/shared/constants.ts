/** Units: metres, seconds, kilograms, radians. x across the pitch, y up, z along the pitch. */
export const TICK = 60, DT = 1 / TICK, G = 9.81;
export const BALL = { r: 0.11, m: 0.43, /** hollow sphere */ inertia: 2 / 3 * 0.43 * 0.11 * 0.11, area: Math.PI * 0.11 * 0.11 };
export const AIR = 1.2;
export interface GoalSize { w: number; h: number; post: number; top: number; bottom: number }
export const GOAL: GoalSize = { w: 7.32, h: 2.44, post: 0.06, top: 0.9, bottom: 2.0 };
export const SMALL_GOAL: GoalSize = { w: 4.4, h: 2.0, post: 0.05, top: 0.8, bottom: 1.5 };
export const PITCH = { w: 68, l: 105, boxW: 40.32, boxL: 16.5, sixW: 18.32, sixL: 5.5, spot: 11, circle: 9.15 };
/** the small walled pitch of the 1 v 1 mode */
export const ARENA = { w: 24, l: 38, wall: 1.1, boxW: 11, boxL: 5.5 };
export const WALL_DISTANCE = 9.15;
