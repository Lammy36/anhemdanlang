"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.server = void 0;
const uuid_1 = require("uuid");
const events_1 = require("events");
const server = function (serv) {
    serv.createFakePlayer = (options) => {
        // Create a fake client that mimics minecraft-protocol Client
        const fakeClient = new events_1.EventEmitter();
        fakeClient.version = serv.mcData.version.version;
        fakeClient.isServer = true;
        fakeClient.isFake = true;
        fakeClient.username = options.username;
        fakeClient.uuid = options.uuid || (0, uuid_1.v4)();
        fakeClient.latency = 0;
        fakeClient.socket = { remoteAddress: '127.0.0.1', remotePort: 0 };
        fakeClient.registerChannel = () => { };
        fakeClient.writeChannel = () => { };
        fakeClient.end = (reason) => {
            fakeClient.emit('end', reason);
        };
        fakeClient.write = () => { }; // noop packet writer
        fakeClient.setState = () => {
            console.warn('setState is not supported for fake players');
        }; // noop packet writer
        fakeClient.state = 'play';
        fakeClient.profile = {
            properties: []
        };
        return serv._addPlayer(fakeClient, { isFake: true });
    };
};
exports.server = server;
