import { Vec3 } from 'vec3';
/**
 * Axis aligned box physics for server side entities (items, mobs, projectiles).
 *
 * The old physics probed a single point per axis, so a falling item could end up inside a block and then keep sinking, and anything moving diagonally clipped corners. This
 * moves the entity's box one axis at a time (y, x, z like vanilla) against the real collision shapes of the blocks it sweeps through:
 *  - unloaded chunks count as solid, nothing falls into the void while its chunk is not there,
 *  - an entity that starts inside blocks (spawned in a wall, a block was placed on it) is lifted out through the top,
 *  - liquids slow entities down and let light things float.
 */
export type Box = [number, number, number, number, number, number];
export interface PhysicsWorld {
    sync: {
        getBlock(pos: Vec3): any;
    };
}
export interface Body {
    position: Vec3;
    velocity: Vec3;
    /** width (x), height (y), depth (z) */
    size: Vec3;
    /** m/s^2 on each axis (negative y = down) */
    gravity?: Vec3;
    terminalvelocity?: Vec3;
    /** deceleration (m/s^2) of x / z while standing on something */
    friction?: Vec3;
    /** floats up in liquids (items, boats) */
    buoyant?: boolean;
    /** ignores liquid drag (flying mobs) */
    flying?: boolean;
    onGround?: boolean;
    inWater?: boolean;
    inLava?: boolean;
    /** set by the step: velocity components that were stopped by a block */
    hitX?: boolean;
    hitY?: boolean;
    hitZ?: boolean;
}
/** world space collision boxes of the blocks overlapping `aabb` */
export declare function collisionBoxes(world: PhysicsWorld, aabb: Box, out?: Box[]): Box[];
/** advances `body` by `dt` seconds; returns false when its chunk is not loaded (nothing moved) */
export declare function stepBody(world: PhysicsWorld, body: Body, dt: number): boolean;
/** first solid block face hit by the segment `from` -> `to` (swept point); `at` is the last free position before it */
export declare function raycastBlocks(world: PhysicsWorld, from: Vec3, to: Vec3): {
    hit: boolean;
    at: Vec3;
    block?: Vec3;
};
