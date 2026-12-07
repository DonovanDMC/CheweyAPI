import type * as DiscordJS from "./discord.js.ts";
export * as DiscordJS from "./discord.js.ts";
import type * as Eris from "./eris.ts";
export * as Eris from "./eris.ts";
import type * as Oceanic from "./oceanic.js.ts";
export * as Oceanic from "./oceanic.js.ts";

export type GenericClient = DiscordJS.GenericClient | Eris.GenericClient | Oceanic.GenericClient;
