export const API_HOST = "api.chewey-bot.top";

export class APIError extends Error {
    body: string;
    method: string;
    override name = "APIError";
    path: string;
    status: number;
    constructor(status: number, path: string, method: string, body: string) {
        super(`Unexpected ${status} on ${method.toUpperCase()} ${path}: ${body}`);
        this.status = status;
        this.path = path;
        this.method = method;
        this.body = body;
    }

    override toString(): string {
        return `APIError[${this.method} ${this.path}]`;
    }
}

export default async function Request<R extends Record<string, unknown> | string>(path: string, method: "GET" | "POST", body: Record<string, unknown> | null, apiKey: string, userAgent: string, followRedirects = true): Promise<R> {
    const res = await fetch(new URL(path, `https://${API_HOST}`), {
        method,
        headers: {
            "User-Agent": userAgent,
            "Authorization": apiKey,
            "Accept": "application/json",
            ...(method === "POST" ? { "Content-Type": "application/json" } : {}),
        },
        body: method === "POST" && body ? JSON.stringify(body, (k, v: unknown) => typeof v === "bigint" ? String(v) : v) : undefined,
        redirect: followRedirects ? "follow" : "manual",
    });

    if (res.status >= 400) {
        throw new APIError(res.status, path, method, await res.text());
    }

    // only reached with followRedirects off, where the location is what we want
    if (res.status >= 300) {
        const location = res.headers.get("location");
        if (!location) {
            throw new Error("No location header");
        }
        return location as R;
    }

    return await res.json() as R;
}
