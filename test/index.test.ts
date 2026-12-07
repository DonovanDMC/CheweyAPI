import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { afterEach, beforeEach, describe, it } from "node:test";

import CheweyAPI, { APIError } from "../lib/index.ts";

interface Call { init: RequestInit; url: string }

const realFetch = globalThis.fetch;
let calls: Array<Call>, replies: Array<Response>;

beforeEach(() => {
    calls = [];
    replies = [];
    globalThis.fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
        calls.push({ url: input instanceof Request ? input.url : input.toString(), init: init ?? {} });
        return replies.shift() ?? Response.json({ data: "https://example.com/image.png" });
    };
});
afterEach(() => {
    globalThis.fetch = realFetch;
});

void describe("CheweyAPI", () => {
    void it("requires an api key", () => {
        assert.throws(() => new CheweyAPI(""), /api key is required/);
    });

    void it("sends the api key and a user agent with the package version", async () => {
        await new CheweyAPI("key").images.fox();
        const headers = calls[0]!.init.headers as Record<string, string>;
        assert.equal(headers.Authorization, "key");
        assert.match(headers["User-Agent"]!, /^CheweyAPI\/\d+\.\d+\.\d+ /);
    });

    void it("gets images by category, including nested ones", async () => {
        const api = new CheweyAPI("key");
        assert.equal(await api.images.birb(), "https://example.com/image.png");
        await api.images["red-panda"]();
        assert.deepEqual(calls.map(c => c.url), ["https://api.chewey-bot.top/birb", "https://api.chewey-bot.top/red-panda"]);
    });

    void it("returns the whole body for random", async () => {
        replies.push(Response.json({ data: "https://example.com/fox.png", type: "fox" }));
        assert.deepEqual(await new CheweyAPI("key").images.random(), { data: "https://example.com/fox.png", type: "fox" });
    });

    void it("lists endpoint names", async () => {
        replies.push(Response.json({ data: { fox: "/fox", cat: "/cat" } }));
        assert.deepEqual(await new CheweyAPI("key").getEndpoints(), ["fox", "cat"]);
    });

    void it("throws an APIError on a bad status", async () => {
        replies.push(new Response("nope", { status: 401 }));
        await assert.rejects(new CheweyAPI("key").images.cat(), (err: unknown) => {
            assert(err instanceof APIError);
            assert.equal(err.status, 401);
            assert.equal(err.body, "nope");
            return true;
        });
    });

    void it("gives the redirect location for shields", async () => {
        replies.push(new Response(null, { status: 302, headers: { Location: "https://img.shields.io/x.svg" } }));
        assert.equal(await new CheweyAPI("key").analytics.getServersShield("1", "svg"), "https://img.shields.io/x.svg");
        assert.equal(calls[0]!.url, "https://api.chewey-bot.top/analytics/getshield/1/servers/svg");
        assert.equal(calls[0]!.init.redirect, "manual");
    });
});

void describe("Analytics", () => {
    void it("counts messages for an oceanic client", async () => {
        const client = Object.assign(new EventEmitter(), {
            channelGuildMap: { a: 1, b: 2 },
            guilds: new Map([[1, 1]]),
            ready: true,
            user: { id: "self" },
            users: new Map([[1, 1], [2, 2]]),
            util: {},
        });
        const api = new CheweyAPI("key");
        const posted: Array<unknown> = [];
        api.analytics.post = async (data): Promise<typeof data> => {
            posted.push(data);
            return data;
        };
        // a stand-in for a real oceanic client
        // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment
        api.analytics.initAutoPosting({ client, postOnStart: false, interval: 10, getMemoryUsage: () => 5 });
        client.emit("messageCreate", { author: { id: "self" } });
        client.emit("messageCreate", { author: { id: "other" } });
        await new Promise(resolve => setTimeout(resolve, 25));
        api.analytics.stopAutoPost();
        assert.deepEqual(posted[0], { servers: 1, users: 2, channels: 2, sent_messages: 1, received_messages: 2, ram_used: 5 });
    });
});
