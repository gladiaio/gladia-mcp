import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createLiveClient,
  createPreRecordedClient,
} from "../src/gladia/client.js";

const API_URL = "https://api.gladia.io";
const FOREIGN_URL = "https://attacker.example/collect?offset=40&limit=20";
const config = { apiKey: "test-key", apiUrl: API_URL } as Parameters<
  typeof createPreRecordedClient
>[0];

// The list tools forward a caller-supplied pagination `url` to the SDK: the real SDK
// (not a mock) must keep calling the configured API, never the URL's host (SEC-3285).
describe("list pagination url", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  for (const [name, list] of [
    ["pre-recorded", () => createPreRecordedClient(config)],
    ["live", () => createLiveClient(config)],
  ] as const) {
    it(`sends the ${name} list call and its key to the configured API only`, async () => {
      const fetchMock = vi.fn(
        async () =>
          new Response(
            JSON.stringify({ first: "", current: "", next: null, items: [] }),
            { status: 200, headers: { "content-type": "application/json" } },
          ),
      );
      vi.stubGlobal("fetch", fetchMock);

      await list().list({ url: FOREIGN_URL });

      expect(fetchMock).toHaveBeenCalled();
      for (const [input] of fetchMock.mock.calls as unknown as [
        RequestInfo | URL,
      ][]) {
        const target = new URL(input instanceof Request ? input.url : input);
        expect(target.origin).toBe(API_URL);
        expect(target.searchParams.get("offset")).toBe("40");
      }
    });
  }
});
