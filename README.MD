# Minecraft Web Client

![A screenshot of the Minecraft web client](./screenshot.png)

This project is a TypeScript browser client for Minecraft Java Edition with a local singleplayer server, multiplayer connection support, and offline world loading.

It is not a full Java Edition replacement. Browser storage, Web APIs, and server compatibility can limit what it can do.

## Features

- Singleplayer worlds with browser-based saving
- Loading Java world folders and ZIP exports
- Connecting to Java Edition servers through a WebSocket proxy
- Local texture and resource-pack support
- Touch, keyboard, mouse, and controller input
- Keybinding and interface settings
- Creative and survival game modes
- Multiplayer world sharing with a peer-to-peer connection

## Try it

Public builds are available at:

- https://mcraft.fun
- https://mcon.vercel.app

The project also provides development builds at https://s.mcraft.fun and https://beta.mcraft.fun.

## Singleplayer

The main menu opens local worlds from browser storage. Create a world by choosing a name, seed, game mode, version, and world type.

You can also drag and drop a Minecraft world folder or ZIP file into the window. Export a loaded world at any time with `/export` in chat.

Browser saves are not guaranteed to survive clearing site data or private browsing. Keep important worlds as a folder or ZIP export.

## Servers and proxy

The browser connects to Minecraft Java servers over WebSocket. A proxy is required to bridge WebSocket traffic to the server's TCP connection.

| Use case | Setup |
| --- | --- |
| Run the full app and proxy | Use this repository with `pnpm start`, or build the provided Docker image |
| Run only a proxy | Host `mwc-proxy` near the Minecraft server |
| Deploy a combined setup | Use the Minecraft Everywhere one-liner |

Public deployments do not provide a private TCP endpoint. Point your client at a proxy you control.

## Development

Install dependencies:

```sh
corepack enable
pnpm install
```

Start the app and proxy:

```sh
pnpm start
```

Start only the browser app:

```sh
pnpm start2
```

Build production assets:

```sh
pnpm build
```

Run checks:

```sh
pnpm lint
pnpm test-unit
pnpm test:e2e
```

See [CONTRIBUTING.md](./CONTRIBUTING.md) for project structure, debugging, and browser tests. See [TECH.md](./TECH.md) for implementation details.

## Browser and display notes

- JavaScript, WebGL2, IndexedDB, and modern browser APIs are required.
- First-class touch and controller support is included.
- The app is tested across supported browsers, but performance varies by device and viewport.
- For low-memory devices, the singleplayer world generator reduces worker count automatically.

## Docker

The main Dockerfile builds the web app and includes the proxy used by the production entry point:

```sh
docker build -t minecraft-web-client .
docker run --rm -p 8080:8080 minecraft-web-client
```

For a proxy-only deployment, use [mwc-proxy](https://github.com/zardoy/mwc-proxy).

## Keyboard shortcuts

- `Esc`: Open or close the game menu
- `F3`: Toggle the debug overlay
- `F3 + A`: Reload loaded chunks
- `F3 + G`: Toggle chunk and entity debug outlines
- `Y`: Set the current game state in the URL
- `F12`: Open browser developer tools

## Query parameters

Common singleplayer parameters:

- `?singleplayer=1` or `?sp=1`: Start an unsaved world
- `?loadSave=<folder-name>`: Load a local saved world
- `?noSave=true`: Disable automatic save on unload
- `?version=<version>`: Select a singleplayer protocol version
- `?map=<url>`: Load a CORS-enabled ZIP map
- `?serverSetting=<key>:<value>`: Set a local server option

Common multiplayer parameters:

- `?ip=<address>`: Pre-fill the server address
- `?proxy=<address>`: Pre-fill the WebSocket proxy
- `?username=<name>`: Set an offline username
- `?version=<version>`: Set the protocol version
- `?autoConnect=true`: Connect after the page loads

Multiple `serverSetting` parameters can be supplied by repeating the key.

## Debugging

Open browser developer tools with `F12`. Mobile builds can open the console through `#dev` in the address bar.

Useful browser globals include:

- `bot`: The Mineflayer bot instance
- `world`: The renderer world instance
- `world.sectionObjects`: Active rendered chunk sections
- `localServer`: The local server in singleplayer
- `nbt.simplify(...)`: Simplify a parsed NBT structure

## Main dependencies

- [Mineflayer](https://github.com/GenerelSchwerz/mineflayer): Client-side protocol and bot APIs
- [Flying Squid fork](https://github.com/zardoy/space-squid): Local server and singleplayer
- [Prismarine Anvil](https://github.com/PrismarineJS/prismarine-provider-anvil): Minecraft region save format
- [Three.js](https://threejs.org/): 3D rendering
- [Trystero](https://github.com/dmotz/trystero): Peer-to-peer multiplayer signaling
