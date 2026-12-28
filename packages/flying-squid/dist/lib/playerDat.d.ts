export function forgetPlayers(): void;
/**
 * @param {string} uuid
 * @param {() => Promise<Vec3>} getSpawnPoint
 * @param {string | false} worldFolder
 * @param {boolean} useInMemoryStorage
 */
export function read(uuid: string, getSpawnPoint: () => Promise<Vec3>, worldFolder: string | false, useInMemoryStorage: boolean): Promise<any>;
export function save(player: any, ...args: any[]): Promise<any>;
export namespace playerDefaults {
    let health: number;
    let food: number;
    let heldItemSlot: number;
}
export function getNewPlayerData(player: any, snakeCase: any, theFlattening: any): {
    type: string;
    name: string;
    value: {
        HurtByTimestamp: {
            type: string;
            value: number;
        };
        SleepTimer: {
            type: string;
            value: number;
        };
        Attributes: {
            type: string;
            value: {
                type: string;
                value: {
                    Base: {
                        type: string;
                        value: number;
                    };
                    Name: {
                        type: string;
                        value: string;
                    };
                }[];
            };
        };
        Invulnerable: {
            type: string;
            value: number;
        };
        FallFlying: {
            type: string;
            value: number;
        };
        PortalCooldown: {
            type: string;
            value: number;
        };
        AbsorptionAmount: {
            type: string;
            value: number;
        };
        abilities: {
            type: string;
            value: {
                invulnerable: {
                    type: string;
                    value: number;
                };
                mayfly: {
                    type: string;
                    value: number;
                };
                instabuild: {
                    type: string;
                    value: number;
                };
                walkSpeed: {
                    type: string;
                    value: number;
                };
                mayBuild: {
                    type: string;
                    value: number;
                };
                flying: {
                    type: string;
                    value: any;
                };
                flySpeed: {
                    type: string;
                    value: number;
                };
            };
        };
        FallDistance: {
            type: string;
            value: number;
        };
        recipeBook: {
            type: string;
            value: {
                recipes: {
                    type: string;
                    value: {
                        type: string;
                        value: never[];
                    };
                };
                isFilteringCraftable: {
                    type: string;
                    value: number;
                };
                toBeDisplayed: {
                    type: string;
                    value: {
                        type: string;
                        value: never[];
                    };
                };
                isGuiOpen: {
                    type: string;
                    value: number;
                };
            };
        };
        DeathTime: {
            type: string;
            value: number;
        };
        XpSeed: {
            type: string;
            value: number;
        };
        XpTotal: {
            type: string;
            value: any;
        };
        playerGameType: {
            type: string;
            value: any;
        };
        seenCredits: {
            type: string;
            value: number;
        };
        Motion: {
            type: string;
            value: {
                type: string;
                value: number[];
            };
        };
        UUIDLeast: {
            type: string;
            value: number[];
        };
        Health: {
            type: string;
            value: any;
        };
        foodSaturationLevel: {
            type: string;
            value: number;
        };
        Air: {
            type: string;
            value: number;
        };
        OnGround: {
            type: string;
            value: number;
        };
        Dimension: {
            type: string;
            value: number;
        };
        Rotation: {
            type: string;
            value: {
                type: string;
                value: any[];
            };
        };
        XpLevel: {
            type: string;
            value: number;
        };
        Score: {
            type: string;
            value: number;
        };
        UUIDMost: {
            type: string;
            value: number[];
        };
        Sleeping: {
            type: string;
            value: number;
        };
        Pos: {
            type: string;
            value: {
                type: string;
                value: any[];
            };
        };
        Fire: {
            type: string;
            value: number;
        };
        XpP: {
            type: string;
            value: number;
        };
        EnderItems: {
            type: string;
            value: {
                type: string;
                value: never[];
            };
        };
        DataVersion: {
            type: string;
            value: number;
        };
        foodLevel: {
            type: string;
            value: any;
        };
        foodExhaustionLevel: {
            type: string;
            value: number;
        };
        HurtTime: {
            type: string;
            value: number;
        };
        SelectedItemSlot: {
            type: string;
            value: any;
        };
        Inventory: {
            type: string;
            value: {
                type: string;
                value: any[];
            };
        };
        foodTickTimer: {
            type: string;
            value: number;
        };
    };
};
import { Vec3 } from 'vec3';
