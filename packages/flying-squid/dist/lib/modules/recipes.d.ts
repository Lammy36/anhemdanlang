import type { RecipeSpec } from 'minecraft-worldgen/dist/recipe/types';
export declare const server: (serv: Server, options: Options) => void;
export declare const player: (player: Player, serv: Server) => void;
declare global {
    interface Server {
        recipes: {
            apply: (name: string, spec: RecipeSpec, also?: Player) => Promise<string>;
            specs: Record<string, RecipeSpec>;
            state: (name: string) => any;
        };
    }
}
