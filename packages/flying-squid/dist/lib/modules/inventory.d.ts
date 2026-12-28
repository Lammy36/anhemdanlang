import { type Item } from 'prismarine-item';
import { type Window } from 'prismarine-windows';
import { type WindowRules } from '../windowClicks';
export declare const player: (player: Player, serv: Server, { version }: Options) => void;
export type CustomWindow = Window & {
    close: () => void;
};
type Post1_14Windows = 'minecraft:inventory' | 'minecraft:generic_9x1' | 'minecraft:generic_9x2' | 'minecraft:generic_9x3' | 'minecraft:generic_9x4' | 'minecraft:generic_9x5' | 'minecraft:generic_9x6' | 'minecraft:generic_3x3' | 'minecraft:crafter_3x3' | 'minecraft:anvil' | 'minecraft:beacon' | 'minecraft:blast_furnace' | 'minecraft:brewing_stand' | 'minecraft:crafting' | 'minecraft:enchantment' | 'minecraft:furnace' | 'minecraft:grindstone' | 'minecraft:hopper' | 'minecraft:lectern' | 'minecraft:loom' | 'minecraft:merchant' | 'minecraft:shulker_box' | 'minecraft:smithing' | 'minecraft:smoker' | 'minecraft:cartography' | 'minecraft:stonecutter';
type Pre1_14Windows = 'minecraft:inventory' | 'minecraft:chest' | 'minecraft:crafting_table' | 'minecraft:furnace' | 'minecraft:dispenser' | 'minecraft:enchanting_table' | 'minecraft:brewing_stand' | 'minecraft:container' | 'minecraft:villager' | 'minecraft:beacon' | 'minecraft:anvil' | 'minecraft:hopper' | 'minecraft:dropper' | 'minecraft:shulker_box' | 'EntityHorse';
interface OpenCustomWindowOptions {
    inventoryType: Post1_14Windows | Pre1_14Windows;
    title: string | object;
    /** size of the container part for window types without a fixed size (`minecraft:chest` before 1.14) */
    slotCount?: number;
    windowSlots: Record<number, Item>;
    resultSlot?: Item;
    noPlayerInventory?: boolean;
    /** crafting grid, which items a slot takes, where shift clicks go */
    rules?: WindowRules;
    onClose?: (window: Window) => void;
    onSlotClick?: (slot: number, oldItem: Item | null, newItem: Item | null, closeWindow: () => void) => void;
}
declare global {
    interface Entity {
        setEquipment: (slot: number, item: any) => void;
    }
    interface Player {
        lockInventory?: boolean;
        /** id of the window the player has open (counts up with every window) */
        windowId: number;
        heldItemSlot: number;
        heldItem: Item;
        inventory: Window;
        customWindow: CustomWindow | undefined;
        "collect": (collectEntity: Entity & {
            itemId: number;
            damage: number;
        }) => void;
        openCustomWindow: (options: OpenCustomWindowOptions) => CustomWindow;
    }
    interface PlayerBehaviorInputMap {
        'changeHeldItemSlot': {
            _input: {
                slot: number;
                item: Item;
            };
        };
    }
}
export {};
