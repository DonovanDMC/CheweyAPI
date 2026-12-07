import { readFileSync } from "node:fs";

import Analytics from "./Analytics.ts";
import Request from "./Request.ts";
import { CreateImagesWrapper } from "./Util.ts";

import type { ImagesStructure } from "./types.ts";
export type * from "./types.ts";
export type { BotAnalytics, PostStats } from "./Analytics.ts";
export { APIError } from "./Request.ts";
export { CategoryList } from "./Util.ts";

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string };

export default class CheweyAPI {
    analytics = new Analytics(this);
    apiKey: string;
    images: ImagesStructure;
    userAgent: string;
    /**
     * Construct a new instance of CheweyAPI
     *
     * @param apiKey Your api key, required
     * @param userAgent The user agent to use in requests
     */
    constructor(apiKey: string, userAgent?: string) {
        if (!apiKey) {
            throw new Error("An api key is required.");
        }
        this.apiKey = apiKey;
        this.userAgent = userAgent ?? `CheweyAPI/${pkg.version} (https://npm.im/cheweyapi)`;
        this.images = CreateImagesWrapper((path, raw) => this.request<{ data: string }>("GET", path).then(r => raw ? r : r.data));
    }

    /**
     * Get a list of the available endpoints.
     */
    async getEndpoints(): Promise<Array<string>> {
        return this.request<{ data: Record<string, string> }>("GET", "/endpoints").then(d => Object.keys(d.data));
    }

    /**
     * Generate a minecraft server banner image
     *
     * @param ip The ip or host of the server
     * @param port The port of the server, default 25565
     * @param bg The background type
     */
    async mcap(ip: string, port = 25565, bg: "default" | "nether" | "night" | "sunset" = "default"): Promise<string> {
        return this.request<{ data: string }>("GET", `/mcap/server/${ip}/${port}/${bg}`).then(r => r.data);
    }

    /** @internal */
    async request<R extends Record<string, unknown> | string>(method: "GET" | "POST", path: string, body?: Record<string, unknown>, followRedirects?: boolean): Promise<R> {
        return Request<R>(path, method, body ?? null, this.apiKey, this.userAgent, followRedirects);
    }
}
