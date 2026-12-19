import { describe, expect, it } from "vitest";
import { grantFor } from "../src/modules/live/grants";

describe("live class token grants", () => {
  it("lets the host publish audio and video", () => {
    const g = grantFor(true, "room-1");
    expect(g.canPublish).toBe(true);
    expect(g.roomAdmin).toBe(true);
  });

  it("lets students watch and chat but not publish", () => {
    const g = grantFor(false, "room-1");
    expect(g.canSubscribe).toBe(true);
    expect(g.canPublishData).toBe(true);
    expect(g.canPublish).toBe(false);
    expect(g.roomAdmin).toBe(false);
  });

  it("scopes the token to one room", () => {
    expect(grantFor(false, "room-42").room).toBe("room-42");
  });
});