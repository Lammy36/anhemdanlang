import { Vec3 } from 'vec3';
export declare const player: (player: Player, serv: Server) => void;
export declare const entity: (entity: Entity, serv: Server) => void;
export declare const server: (serv: Server) => void;
declare global {
    interface Player {
        /** Timestamp of last damage taken, used for movement anti-cheat */
        lastDamageTime?: number;
    }
    interface Entity {
        /** Whether the entity is invincible to all damage */
        invincible: boolean;
        /** How many half-hearts an entity has of health (e.g. Player has 20). Not really used for objects, only players and mobs. */
        health: number;
        /** * sound: Sound to play (default is game.player.hurt)
         * * damage: Damage to deal (default is based off player's weapon, player's potions, attackEntity's potions, and attackedEntity armor)
         * * velocity: Which way should attackedEntity move when hit
         * * maxVelocity: maxVelocity from consecutive hits
         * * animation: Play death/hit animation
         */
        'takeDamage': ({ sound, damage, velocity, maxVelocity, animation, source }: {
            sound?: string | undefined;
            damage?: number | undefined;
            velocity?: any;
            maxVelocity?: any;
            animation?: boolean | undefined;
            source?: Entity;
        }) => void;
        /** mobs: called when a player hits it, before the damage is applied */
        attackedBy?: (attacker: Player, damage: number) => void;
    }
    interface PlayerBehaviorInputMap {
        'attack': {
            _input: {
                attackedEntity: Entity;
                velocity: Vec3;
                sound?: string;
                damage?: number;
                maxVelocity?: Vec3;
                animation?: boolean;
            };
        };
    }
}
