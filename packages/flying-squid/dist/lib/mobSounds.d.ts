/** The sound of a mob that is hurt or dies: `entity.cow.hurt`. `known`: the sounds of the version, a generic sound is taken for a mob without its own. */
export declare const mobSound: (mob: string, what: "hurt" | "death", known?: Record<string, unknown>) => string;
