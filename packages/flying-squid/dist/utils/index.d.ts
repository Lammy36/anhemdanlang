export { generateSpiralMatrix } from './spiral';
export declare class ViewRect {
    x0: number;
    x1: number;
    z0: number;
    z1: number;
    constructor(cx: number, cz: number, viewDistance: number);
    contains(x: any, z: any): boolean;
}
export declare const versionToNumber: (ver: string) => number;
