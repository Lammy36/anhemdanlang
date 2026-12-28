import type { Block } from 'prismarine-block';
import type { Item } from 'prismarine-item';
/** What a broken block gives: item ids and counts, random like in vanilla */
export declare function blockDrops(serv: Server, block: Block, tool?: Item | null): Array<{
    id: number;
    count?: number;
}>;
