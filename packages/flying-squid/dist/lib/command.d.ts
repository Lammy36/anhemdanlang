export type Ctx<P extends boolean> = (P extends true ? {
    player: Player;
} : {
    player?: Player;
});
type NonFalsey<T> = T extends false ? never : NonNullable<T>;
type AddParams<T, P extends boolean = false> = {
    base: string;
    aliases?: string[];
    info: string;
    usage: string;
    onlyPlayer?: P;
    op?: boolean;
    parse?: (string: string, ctx: Ctx<P>) => T;
    action: (data: NonFalsey<T>, ctx: Ctx<P>) => any;
    tab?: string[];
    merged?: boolean;
    commandBlock?: boolean;
};
declare class Command {
    params: any;
    parent?: any;
    hash: any;
    uniqueHash: any;
    parentBase: any;
    base: any;
    path: string;
    commandBlock: boolean;
    constructor(params: any, parent?: any, hash?: any);
    find(command: any): any[] | undefined;
    use(command: string, ctx: Ctx<false>, op?: boolean): Promise<string | {
        success: any;
        error?: undefined;
    } | {
        error: string;
        success?: undefined;
    } | undefined>;
    updateHistory(): void;
    add<T, P extends boolean>(params: AddParams<T, P>): Command;
    space(end?: boolean): " " | "";
    setOp(op: any): void;
    tab(command: any, i: any): any;
}
export default Command;
