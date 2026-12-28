export interface ScoreboardLine {
    name: string;
    value: number;
}
export interface Objective {
    name: string;
    displayText: string;
    scores: Map<string, number>;
    _oldLines?: ScoreboardLine[];
    useTeams?: boolean;
    _teams?: Set<string>;
    _fakePlayers?: Map<string, string>;
}
export declare const server: (serv: Server, options: Options) => void;
declare global {
    interface Server {
        objectives: Record<string, Objective>;
        sidebarObjectives: Record<string, boolean>;
        createSidebarScoreboard: (name: string, displayText: string, useTeams?: boolean) => Objective;
        updateScoreboard: (objective: Objective, lines: ScoreboardLine[] | string[]) => void;
        displayScoreboard: (objective: Objective) => void;
        removeScoreboard: (objective: Objective) => void;
    }
}
