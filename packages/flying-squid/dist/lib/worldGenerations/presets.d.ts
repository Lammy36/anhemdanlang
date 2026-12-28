/** `preset` of the noise generator -> vanilla's noise settings */
export declare const PRESET_SETTINGS: Record<string, string>;
/** what `preset` can be: vanilla's settings and the built-in recipes */
export declare const NOISE_PRESETS: any[];
/** a world type of its own, saved in level.dat by this name */
export declare const isNoisePreset: (name: string | undefined) => name is string;
