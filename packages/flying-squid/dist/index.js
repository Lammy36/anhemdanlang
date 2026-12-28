"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.portal_detector = exports.UserError = exports.experience = exports.generations = exports.Command = exports.Behavior = exports.supportedVersions = void 0;
exports.createMCServer = createMCServer;
const minecraft_protocol_1 = require("minecraft-protocol");
const version_1 = require("./lib/version");
Object.defineProperty(exports, "supportedVersions", { enumerable: true, get: function () { return version_1.supportedVersions; } });
const command_1 = __importDefault(require("./lib/command"));
const builtinModules = __importStar(require("./lib/modules"));
const events_1 = require("events");
const prismarine_item_1 = __importDefault(require("prismarine-item"));
const prismarine_block_1 = __importDefault(require("prismarine-block"));
const minecraft_data_1 = __importDefault(require("minecraft-data"));
require("./types"); // include Server declarations from all modules
require("./modules");
const fixBlockData_1 = require("./lib/fixBlockData");
// #region RUNTIME PREPARE
if (typeof process !== 'undefined' && !process.browser && process.platform !== 'browser' && parseInt(process.versions.node.split('.')[0]) < 18) {
    console.error('[\x1b[31mCRITICAL\x1b[0m] Node.JS 18 or newer is required');
    console.error('[\x1b[31mCRITICAL\x1b[0m] You can download the new version from https://nodejs.org/');
    console.error(`[\x1b[31mCRITICAL\x1b[0m] Your current Node.JS version is: ${process.versions.node}`);
    process.exit(1);
}
if (process.env.NODE_ENV === 'dev') {
    
}
function createMCServer(options) {
    const mcServer = new MCServer();
    mcServer.connect({
        // defaults
        "max-entities": 100,
        ...options
    });
    return mcServer;
}
class MCServer extends events_1.EventEmitter {
    pluginsReady = false;
    abortController = new AbortController();
    constructor() {
        super();
        // every module may listen to the same event
        this.setMaxListeners(0);
    }
    connect(options) {
        if (globalThis.server) {
            // don't call quit so we don't disconnect players
            globalThis.server.cleanupFunctions.forEach(fn => fn());
        }
        const server = this;
        server.abortSignal = this.abortController.signal;
        server.cleanupFunctions = [
            () => this.abortController.abort()
        ];
        const mcData = (0, minecraft_data_1.default)(options.version);
        server.mcData = mcData;
        if (mcData === null)
            throw new Error(`Version ${options.version} is not supported as it doesn't have the data.`);
        (0, fixBlockData_1.fixBlockMaterials)(mcData);
        options.registerContent?.(mcData);
        const _version = mcData.version;
        if (!version_1.supportedVersions.some(v => v.includes(_version.majorVersion))) {
            console.warn(`Version ${_version.minecraftVersion} might not be supported.`);
        }
        server.supportFeature = (feature) => {
            if (feature === 'theFlattening')
                feature = 'blockStateId';
            if (feature === 'dimensionDataIsAvailable')
                return +options.version.split('.')[1] >= 16;
            return mcData.supportFeature(feature);
        };
        server.commands = new command_1.default({});
        server.PrismarineItem = (0, prismarine_item_1.default)(options.version);
        server.PrismarineBlock = (0, prismarine_block_1.default)(options.version);
        // pass version, motd, port, max-players, online-mode
        const oldServer = options.oldServerData;
        server._server = oldServer?._server ?? (0, minecraft_protocol_1.createServer)({
            ...options,
        });
        const connPendingUsernames = new Set();
        server._server.on('connection', (client) => {
            const loginOld = client['_events'].login_start;
            if (typeof loginOld === 'function') {
                client['_events'].login_start = async (packet) => {
                    const packetUsername = packet.username.toLowerCase();
                    if (connPendingUsernames.has(packetUsername)) {
                        client.end('A player with this username is already connecting');
                        return;
                    }
                    connPendingUsernames.add(packetUsername);
                    try {
                        const username = (await server.customGetUsername?.(packet, client)) ?? packetUsername;
                        if (client.ended || client['_endReason'])
                            return;
                        const existingPlayer = Object.values(server._server.clients)
                            .find(c => c.username?.toLowerCase?.() === username);
                        if (existingPlayer) {
                            client.end('A player with this username is already connected');
                        }
                        else {
                            loginOld({ ...packet, username });
                        }
                    }
                    catch (err) {
                        client.end('An error occurred while connecting to the server');
                    }
                    finally {
                        connPendingUsernames.delete(packetUsername);
                    }
                };
            }
        });
        patchServerSocket(server._server['socketServer'], server);
        if (oldServer) {
            server.players = oldServer.players;
            for (const [key, value] of Object.entries(oldServer.oldData)) {
                server[key] = value;
            }
        }
        const patchServer = (server) => {
            server.oldAddListener ??= server.on.bind(server);
            server.patchedAddListener = (name, ...args) => {
                server.oldAddListener(name, ...args);
                server.cleanupFunctions.push(() => server.removeListener(name, ...args));
            };
            server.on = server.patchedAddListener;
            server.addListener = server.patchedAddListener;
        };
        patchServer(server);
        const promises = [];
        const coreModules = ['utils', 'communication', 'tick', 'settings', 'commands', 'tabComplete', 'log'];
        server.modules = builtinModules.builtinPlugins;
        // Sort modules so core modules are first in specified order
        const sortedModules = {};
        // Add core modules first
        for (const moduleName of coreModules) {
            if (server.modules[moduleName]) {
                sortedModules[moduleName] = server.modules[moduleName];
                server.modules[moduleName].name = moduleName;
            }
        }
        // Add remaining modules
        for (const [name, module] of Object.entries(server.modules)) {
            if (!coreModules.includes(name)) {
                sortedModules[name] = module;
                server.modules[name].name = name;
            }
        }
        server.modules = sortedModules;
        for (const plugin of Object.values(server.modules)) {
            promises.push(plugin.server?.(server, options));
        }
        const requiredModules = [...coreModules, 'blocks', 'world', 'login', 'players'];
        Promise.allSettled(promises).then((values) => {
            for (const rejected of values.map((value, index) => ({ value, index })).filter(value => value.value.status === 'rejected')) {
                const moduleName = Object.keys(server.modules)[rejected.index];
                if (requiredModules.includes(moduleName)) {
                    const err = new Error(`Module ${moduleName} is required for the server to work. Error: ${rejected.value.reason}`);
                    err.stack = rejected.value.reason.stack;
                    throw err;
                }
                server._server.emit('error', rejected.value.reason, moduleName);
            }
            // handle successful results of promises
            for (const value of values.filter(value => value.status === 'fulfilled')) {
                // todo remove when updated to typescript 5.5
                //@ts-ignore
                if (typeof value.value === 'function') {
                    //@ts-ignore
                    server.cleanupFunctions.push(value.value);
                }
            }
            server.emit('pluginsReady');
            server.pluginsReady = true;
        });
        server._server.on('error', error => {
            server.emit('error', error);
        });
        server._server.on('listening', () => {
            server.emit('listening', server._server.socketServer.address().port);
        });
        server.emit('asap');
    }
}
const patchServerSocket = (socket, server) => {
    if (!socket)
        return;
    const oldConnection = socket._events.connection;
    socket._events.connection = (clientSocket) => {
        let buffer = Buffer.alloc(0);
        let handled = false;
        // Listen for initial data to determine protocol
        clientSocket.once('data', (data) => {
            if (handled)
                return;
            handled = true;
            buffer = Buffer.concat([buffer, data]);
            // Check if it's an HTTP request
            if (buffer.toString().match(/^(GET|POST|HEAD|OPTIONS)/)) {
                handleHttp(clientSocket, buffer);
            }
            else {
                // Pass to original Minecraft handler with initial data
                clientSocket.unshift(buffer);
                oldConnection(clientSocket);
            }
        });
        // Handle timeout and errors
        clientSocket.on('error', (error) => {
            if (!handled) {
                handled = true;
                socket.emit('error', error);
            }
        });
        clientSocket.on('timeout', () => {
            clientSocket.end();
        });
    };
    function handleHttp(clientSocket, buffer) {
        try {
            const head = buffer.toString();
            const requestLine = head.split('\r\n')[0] || '';
            const [method = 'GET', rawPath = '/'] = requestLine.split(' ');
            const pathOnly = rawPath.split('?')[0];
            // If an endpoint handler exists, delegate
            const handler = server.endpointsHandlers?.[pathOnly];
            if (typeof handler === 'function') {
                // Minimal req/res shims
                const resHeaders = {
                    'Connection': 'close',
                    'Access-Control-Allow-Origin': '*'
                };
                let statusCode = 200;
                const res = {
                    writeHead: (code, headers) => {
                        statusCode = code;
                        if (headers)
                            Object.assign(resHeaders, headers);
                    },
                    setHeader: (name, value) => {
                        resHeaders[name] = value;
                    },
                    end: (body) => {
                        const payload = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body ?? '');
                        if (resHeaders['Content-Length'] === undefined) {
                            resHeaders['Content-Length'] = String(Buffer.byteLength(payload));
                        }
                        const lines = [
                            `HTTP/1.1 ${statusCode} ${statusCode === 200 ? 'OK' : ''}`,
                            ...Object.entries(resHeaders).map(([k, v]) => `${k}: ${v}`),
                            '',
                            ''
                        ];
                        clientSocket.write(lines.join('\r\n'));
                        clientSocket.end(payload);
                    }
                };
                const req = { method, url: rawPath, headers: {} };
                try {
                    handler(req, res);
                }
                catch (e) {
                    const payload = 'Internal Server Error\n';
                    const response = [
                        'HTTP/1.1 500 Internal Server Error',
                        'Content-Type: text/plain; charset=utf-8',
                        'Connection: close',
                        'Access-Control-Allow-Origin: *',
                        `Content-Length: ${Buffer.byteLength(payload)}`,
                        '',
                        payload
                    ].join('\r\n');
                    clientSocket.end(response);
                }
                return;
            }
            // Default JSON status response
            const response = {
                version: {
                    name: server.mcData.version.minecraftVersion,
                    protocol: server.mcData.version.version
                },
                players: {
                    online: server.players?.length || 0
                },
                description: server._server.motdMsg ?? { text: server._server.motd },
                favicon: server._server.favicon ?? null,
            };
            const httpResponse = [
                'HTTP/1.1 200 OK',
                'Content-Type: application/json; charset=utf-8',
                'Connection: close',
                'Access-Control-Allow-Origin: *',
                `Content-Length: ${Buffer.byteLength(JSON.stringify(response))}`,
                '',
                JSON.stringify(response)
            ].join('\r\n');
            clientSocket.end(httpResponse);
        }
        catch (e) {
            const payload = 'Bad Request\n';
            const httpResponse = [
                'HTTP/1.1 400 Bad Request',
                'Content-Type: text/plain; charset=utf-8',
                'Connection: close',
                'Access-Control-Allow-Origin: *',
                `Content-Length: ${Buffer.byteLength(payload)}`,
                '',
                payload
            ].join('\r\n');
            clientSocket.end(httpResponse);
        }
    }
    return socket;
};
exports.Behavior = __importStar(require("./lib/behavior"));
exports.Command = __importStar(require("./lib/command"));
var generations_1 = require("./lib/generations");
Object.defineProperty(exports, "generations", { enumerable: true, get: function () { return __importDefault(generations_1).default; } });
exports.experience = __importStar(require("./lib/experience"));
exports.UserError = __importStar(require("./lib/user_error"));
var portal_detector_1 = require("./lib/portal_detector");
Object.defineProperty(exports, "portal_detector", { enumerable: true, get: function () { return __importDefault(portal_detector_1).default; } });
