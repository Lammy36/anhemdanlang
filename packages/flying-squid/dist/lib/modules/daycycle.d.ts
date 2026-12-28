export declare const server: (serv: Server) => void;
export declare const player: (player: Player, serv: Server) => void;
declare global {
    interface Server {
        /** Set daylight cycle time in ticks. See `serv.time` for more info. */
        "setTime": (time: any) => void;
        /** Default `true`. If false, time will not automatically pass. */
        'doDaylightCycle': boolean;
        /** Current daylight cycle time in ticks. Morning is 0, noon is 6000, evening is 12000, and night is 18000.
         * Resets to 0 at 24000. Use {@link setTime `serv.setTime(time)`} to set the time.
         */
        'time': number;
        /** time of day the players of `world` see (the End is always night) */
        worldTime: (world: any) => number;
    }
    interface Player {
        /** sends the time of day of the player's world */
        sendTime: () => void;
    }
}
