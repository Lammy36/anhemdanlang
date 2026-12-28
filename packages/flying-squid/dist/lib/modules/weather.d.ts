export declare const server: (serv: Server) => void;
declare global {
    interface Server {
        raining?: boolean;
    }
}
