import { Vec3 } from 'vec3';
/**
 * Mobs with a small AI: they walk (or fly) at the nearest player and hurt it, wander when nothing is around, take damage, die and drop things.
 * Everything is simplified on purpose: straight line movement with jumping over one block steps (no path finding), no line of sight, no spawning rules
 * (mobs come from spawners, `/summon` and spawn eggs), no persistence.
 *
 *  - `serv.mobDefs`            behaviour table by mob name
 *  - `serv.entityTypeId`       entity type id of a name for this version (`ender_pearl`, `blaze`, ...)
 *  - `serv.dropItem`           drops an item entity
 *  - `serv.hurt`               damage with armour, i-frames and knockback for players and mobs
 *  - `serv.explode`            explosion: damage, knockback and (optionally) broken blocks
 *  - `serv.projectiles`        see projectiles.ts
 */
export type MobAi = 'melee' | 'creeper' | 'skeleton' | 'blaze' | 'wander' | 'neutral' | 'dragon' | 'none';
export interface MobDef {
    health: number;
    ai: MobAi;
    /** blocks per second */
    speed?: number;
    /** half hearts */
    damage?: number;
    /** blocks a player is noticed from */
    aggro?: number;
    flies?: boolean;
    xp?: number;
    /** [item, min, max, chance 0..1] */
    drops?: Array<[string, number, number, number?]>;
    /** [width, height] when minecraft-data has none */
    size?: [number, number];
}
export declare const defOf: (name: string | undefined) => MobDef | undefined;
/** armour points (half chestplates) of the armour a player wears: the sum over the four armour slots, 5..8 of the inventory window */
export declare function armorPoints(player: Player): number;
/** half hearts of damage a player deals with the item in hand */
export declare function weaponDamage(name: string | undefined): number;
export declare const server: (serv: Server, options: Options) => void;
/** mob side: damage, death, knockback bookkeeping */
export declare const entity: (entity: Entity, serv: Server) => void;
declare global {
    interface Entity {
        ai?: {
            kind: MobAi;
            def: MobDef;
            state: Record<string, any>;
        };
        dead?: boolean;
        maxHealth?: number;
        lastHurt?: number;
        lastHurtDamage?: number;
        stunUntil?: number;
        hitWall?: boolean;
        yawDeg?: number;
        sentYaw?: number;
        /** not removed when far from every player */
        persistent?: boolean;
        deathAnimationMs?: number;
        /** called instead of the default removal when a non-player entity runs out of health */
        die: (killer?: Entity) => void;
    }
    interface Server {
        mobDefs: Record<string, MobDef>;
        entityTypeId: (names: string | string[], kind?: 'object' | 'mob') => number | undefined;
        dropItem: (world: any, position: Vec3, name: string, count?: number, velocity?: Vec3) => Entity | undefined;
        hurt: (target: Entity, damage: number, opts?: {
            source?: Entity;
            from?: Vec3;
            knockback?: number;
            maxDamage?: number;
        }) => boolean;
        explode: (world: any, pos: Vec3, power: number, opts?: {
            breakBlocks?: boolean;
            source?: Entity;
            maxDamage?: number;
            fire?: boolean;
        }) => Promise<void>;
        killMob: (mob: Entity, killer?: Entity) => void;
        faceTowards: (mob: Entity, dx: number, dz: number, force?: boolean) => void;
        projectiles?: {
            shootArrow: (shooter: Entity, at: Vec3, opts?: {
                damage?: number;
                speed?: number;
            }) => void;
            shootFireball: (shooter: Entity, at: Vec3) => void;
        };
    }
}
