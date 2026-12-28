declare function _exports(version: any): {
    detectFrame: (world: any, startingPoint: any, directionV: any) => Promise<any[]>;
    findPotentialLines: (world: any, startingPoint: any, directionV: any) => Promise<{
        direction: Vec3;
        line: any[];
    }[]>;
    findBorder: (world: any, { line, direction }: {
        line: any;
        direction: any;
    }, directionV: any) => Promise<never[] | {
        bottom: any;
        left: any[];
        right: any[];
        top: any[];
    } | null>;
    getAir: (border: any) => any;
    generateLine: (startingPoint: any, direction: any, length: any) => any;
    generatePortal: (bottomLeft: any, direction: any, width: any, height: any) => {
        bottom: any;
        left: any;
        right: any;
        top: any;
        air: any;
    };
    addPortalToWorld: (world: any, portal: any, additionalAir: any, additionalObsidian: any, setBlockType?: any) => Promise<any>;
    makeWorldWithPortal: (portal: any, additionalAir: any, additionalObsidian: any) => Promise<any>;
};
export = _exports;
import Vec3_1 = require("vec3");
import Vec3 = Vec3_1.Vec3;
