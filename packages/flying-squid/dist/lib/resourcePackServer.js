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
exports.serveWithExpress = void 0;
const express_1 = __importDefault(require("express"));
const crypto_1 = require("crypto");
const promises_1 = require("fs/promises");
const os_1 = require("os");
const getPublicIp = () => {
    const nets = (0, os_1.networkInterfaces)();
    const results = [];
    for (const name of Object.keys(nets)) {
        const interfaces = nets[name];
        for (const net of interfaces ?? []) {
            // Skip internal and non-IPv4 addresses
            if (!net.internal && net.family === 'IPv4') {
                results.push(net.address);
            }
        }
    }
    // Prefer non-local IPs
    const publicIp = results.find(ip => !ip.startsWith('192.168.') && !ip.startsWith('10.'));
    return publicIp || results[0] || 'localhost';
};
const findAvailablePort = async (startPort = 8080) => {
    const net = await Promise.resolve().then(() => __importStar(require('net')));
    const isPortAvailable = (port) => {
        return new Promise((resolve) => {
            const server = net.createServer();
            server.once('error', () => resolve(false));
            server.once('listening', () => {
                server.close();
                resolve(true);
            });
            server.listen(port);
        });
    };
    let port = startPort;
    while (!(await isPortAvailable(port))) {
        port++;
    }
    return port;
};
const serveWithExpress = async (resourcePackPath, config) => {
    const app = (0, express_1.default)();
    const port = config?.port || await findAvailablePort();
    const host = config?.host || getPublicIp();
    // Read and hash the resource pack file
    const resourcePackData = await (0, promises_1.readFile)(resourcePackPath);
    const hash = (0, crypto_1.createHash)('sha1').update(resourcePackData).digest('hex');
    // Serve the resource pack file
    app.get('/resource-pack', (req, res) => {
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', 'attachment; filename="resource-pack.zip"');
        res.send(resourcePackData);
    });
    // Start the server
    await new Promise((resolve) => {
        app.listen(port, () => {
            console.log(`Resource pack server listening at http://${host}:${port}/resource-pack`);
            resolve();
        });
    });
    return {
        url: `http://${host}:${port}/resource-pack`,
        hash,
        force: config?.force,
        promptMessage: config?.promptMessage
    };
};
exports.serveWithExpress = serveWithExpress;
