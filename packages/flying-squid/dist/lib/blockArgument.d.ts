/** A block state property as minecraft-data describes it (`blocks[id].states`). */
type BlockStateProperty = {
    name: string;
    type: 'enum' | 'bool' | 'int' | string;
    num_values: number;
    values?: string[];
};
type RegistryBlock = {
    id: number;
    name: string;
    minStateId?: number;
    maxStateId?: number;
    defaultState?: number;
    states?: BlockStateProperty[];
};
type BlockRegistry = {
    blocksByName: Record<string, RegistryBlock | undefined>;
    blocks: Record<number, RegistryBlock | undefined>;
    blocksArray: RegistryBlock[];
};
export type ParsedBlockArgument = {
    block: RegistryBlock;
    stateId: number;
    /** only the properties written in the argument (`stone[]` and `stone` give {}), used to compare blocks like /testforblock */
    properties: Record<string, string>;
};
/** Values of a property in state index order (bool: index 0 is true, like the game's state ids). */
export declare function propertyValues(property: BlockStateProperty): string[];
/** Property values of a state id, e.g. ladder 4659 -> { facing: 'west', waterlogged: 'false' }. */
export declare function blockStateProperties(block: RegistryBlock, stateId: number): Record<string, string>;
/** State id of a block with the given property values (the others from the default state). */
export declare function blockStateIdFromProperties(block: RegistryBlock, properties: Record<string, string>): number;
/**
 * Parses a vanilla block argument: `stone`, `minecraft:ladder[facing=west]`, `redstone_wire[power=15,east=side]`.
 * Unknown blocks, properties and values are a UserError that names what is wrong and what is allowed.
 * Pre-flattening versions (no block states) also take a numeric id; the data value is up to the command.
 */
export declare function parseBlockArgument(registry: BlockRegistry, input: string): ParsedBlockArgument;
/** True when the state id is the block and has every property written in the argument (vanilla /testforblock, /execute if block). */
export declare function blockMatchesArgument(registry: BlockRegistry, parsed: ParsedBlockArgument, stateId: number): boolean;
/**
 * Tab completion for a block argument being typed: block names, then `name[` with the property names, then the values
 * of the property being typed, `,` / `]` after a complete pair. Returns full tokens (the client replaces the last word).
 */
export declare function completeBlockArgument(registry: BlockRegistry, typed: string): string[];
export {};
