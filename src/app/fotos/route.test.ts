import { beforeEach, describe, expect, it, vi } from "vitest";

const { put, getCurrentUser } = vi.hoisted(() => ({ put: vi.fn(), getCurrentUser: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getCurrentUser }));
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: async () => ({ env: { PHOTOS: { put } } }) }));

import { POST } from "./route";

const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...new Array(20).fill(0)]);
const send = (body: BodyInit, site = "same-origin") =>
  POST(new Request("https://app.test/fotos", { method: "POST", body, headers: { "sec-fetch-site": site } }));

describe("POST /fotos", () => {
  beforeEach(() => {
    put.mockReset();
    getCurrentUser.mockResolvedValue({ id: 1 });
  });

  it("speichert ein JPEG unverändert und liefert den Schlüssel", async () => {
    const response = await send(jpeg);
    const { key } = (await response.json()) as { key: string };
    expect(key).toMatch(/\.jpg$/);
    expect(put).toHaveBeenCalledWith(key, jpeg, { httpMetadata: { contentType: "image/jpeg" } });
  });

  it("speichert nichts ohne Login, von fremden Seiten oder wenn es kein Bild ist", async () => {
    expect((await send(jpeg, "cross-site")).status).toBe(403);
    expect((await send("<svg>kein erlaubtes Bild</svg>")).status).toBe(400);
    getCurrentUser.mockResolvedValue(null);
    expect((await send(jpeg)).status).toBe(401);
    expect(put).not.toHaveBeenCalled();
  });
});
