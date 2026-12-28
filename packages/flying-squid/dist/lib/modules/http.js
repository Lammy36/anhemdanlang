"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.server = void 0;
const server = function (serv, options) {
    serv.endpointsHandlers ??= {};
    if (options.debugEndpoints) {
        serv.endpointsHandlers['/log'] = (_req, res) => {
            const lines = serv._logBuffer?.join('\n') ?? 'No logs yet\n';
            res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end(lines);
        };
        serv.endpointsHandlers['/errors'] = (_req, res) => {
            const lines = serv._errorBuffer?.join('\n') ?? 'No errors yet\n';
            res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end(lines);
        };
    }
};
exports.server = server;
