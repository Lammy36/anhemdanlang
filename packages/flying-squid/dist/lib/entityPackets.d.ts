export declare function teleportAngles(serv: Server, entity: Entity): {
    dx: number;
    dy: number;
    dz: number;
    flags: {};
    yaw: number;
    pitch: number;
} | {
    yaw: number;
    pitch: number;
    dx?: undefined;
    dy?: undefined;
    dz?: undefined;
    flags?: undefined;
};
export declare function displayText(serv: Server, text: string): string | {
    type: string;
    value: string;
};
