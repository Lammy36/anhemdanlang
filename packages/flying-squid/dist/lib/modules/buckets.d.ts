/**
 * Buckets and the obsidian that comes with them: pick up a water or lava source, pour it somewhere else.
 *
 * Fluids do not flow in flying-squid, so a poured bucket is one still source block and the standard recipes are replaced by their result:
 *  - water poured onto / next to a lava *source* turns the lava into obsidian, next to *flowing* lava into cobblestone,
 *  - water poured into lava does the same at that spot (no water is placed),
 *  - lava poured next to water becomes obsidian.
 * That makes obsidian (nether portals) obtainable: iron -> bucket, water from any ocean or river, a lava lake in a cave, pour, mine with a pickaxe.
 *
 * Survival players swap the bucket; creative players keep their bucket (like vanilla). Fish / milk / powder snow buckets are not handled.
 */
export declare const server: (serv: Server) => void;
