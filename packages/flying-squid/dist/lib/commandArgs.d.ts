/**
 * Splits command arguments on whitespace, keeping `[...]` and `{...}` groups (block states, NBT) in one argument:
 * `~ ~1 ~ furnace[ lit = true ] keep` -> ['~', '~1', '~', 'furnace[ lit = true ]', 'keep'].
 */
export declare function splitCommandArgs(str: string): string[];
