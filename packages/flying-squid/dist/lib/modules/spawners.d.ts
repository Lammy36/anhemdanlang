/** entity id of a spawner block entity (1.21 `SpawnData.entity.id`, 1.18 `SpawnData.id`, 1.8 `EntityId`, `SpawnPotentials`) */
export declare function spawnerEntityOf(be: any): string | undefined;
export declare const server: (serv: Server, options: Options) => void;
declare global {
    interface Entity {
        /** key of the spawner block that made this mob */
        spawnerKey?: string;
    }
}
