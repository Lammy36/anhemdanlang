import { IncomingMessage, ServerResponse } from 'http';
export declare const server: (serv: Server, options: Options) => void;
declare global {
    interface Options {
        debugEndpoints?: boolean;
    }
    interface Server {
        _globalHttpHandler: any;
        endpointsHandlers: {
            [path: string]: (req: IncomingMessage, res: ServerResponse) => void;
        };
    }
}
