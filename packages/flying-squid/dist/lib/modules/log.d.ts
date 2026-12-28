export declare const server: (serv: Server, settings: Options) => void;
export declare const player: (player: Player, serv: Server) => void;
declare global {
    interface Server {
        /** You can override this function so you can process the message before sending it to the console. */
        formatMessage(message: any): any;
        /** Logs a `message` */
        "log": (message: any, isError?: boolean) => void;
        /** Logs a `message` as info */
        "info": (message: any) => void;
        /** Logs a `message` as error */
        "err": (message: any) => void;
        /** Logs a `message` as warning */
        "warn": (message: any) => void;
        /** Get current log file path */
        "getLogPath": () => string | null;
    }
    interface Options {
        /** Whether to redirect console.log output to server log file. Defaults to true. */
        noConsoleLogRedirect?: boolean;
        logging?: boolean | string;
        /** Whether to clear the log file when server starts. Defaults to false. */
        clearLogOnStart?: boolean;
        /**
         * Maximum log file size in MB before rotation. When exceeded, keeps 70% of recent lines.
         * @default 30
         */
        maxLogFileSize?: number;
    }
}
