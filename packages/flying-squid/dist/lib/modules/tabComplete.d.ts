/** What a completion type gets besides the looked at block: the word being typed and the arguments before it. */
export type TabCompleteContext = {
    player?: Player;
    lookedAtBlock?: {
        x: number;
        y: number;
        z: number;
    } | null;
    /** the word being completed (matches are filtered by it, and replace it in the client) */
    typed: string;
    /** the arguments typed before it (the command name not included) */
    args: string[];
};
export type TabCompleteType = (lookedAtBlock: any, typed: string, ctx: TabCompleteContext) => string[] | undefined | null;
/** Commands the player may run (op commands only for ops), by every name they answer to (aliases included). */
export declare function commandNamesFor(serv: Server, player?: Player): string[];
export declare const server: (serv: Server) => void;
export declare const player: (player: Player, serv: Server) => void;
declare global {
    interface Server {
        /** `serv.tabComplete` holds the argument types commands complete with (`tab: ['blockX', 'block', ...]` in `serv.commands.add`)
         *
         * You can provide your types:
         * ```js
         * serv.tabComplete.add('tabId', (lookedAtBlock, typed, { args, player }) => {
         *   return ['some', 'values', 'in array', 'ONLY STRINGS!']
         * })
         * ```
         */
        'tabComplete': {
            types: Record<string, TabCompleteType>;
            add: (id: string, cb: TabCompleteType) => void;
            /** the completions of a type for the word being typed */
            matches: (id: string | undefined, lookedAtBlock?: any, typed?: string, ctx?: Partial<TabCompleteContext>) => string[];
            /** @deprecated does nothing; completions are answered per player */
            use: (id?: any, otherData?: any, existingContent?: string) => void;
        };
    }
}
