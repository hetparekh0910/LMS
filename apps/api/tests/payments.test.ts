import crypto from "crypto";
import { describe, expect, it } from "vitest";
import { splitRevenue, verifySignature } from "../src/modules/payments/razorpay";

const secret = "test_secret";
const sign = (p: string) => crypto.createHmac("sha256", secret).update(p).digest("hex");

describe("payments", () => {
  it("splits revenue 80/20", () => {
    expect(splitRevenue(49900, 20)).toEqual({ platformFee: 9980, net: 39920 });
  });

  it("never loses a paisa when rounding", () => {
    const { platformFee, net } = splitRevenue(999, 20);
    expect(platformFee + net).toBe(999);
  });

  it("accepts a valid signature", () => {
    expect(verifySignature("order_1|pay_1", sign("order_1|pay_1"), secret)).toBe(true);
  });

  it("rejects a tampered payload", () => {
    expect(verifySignature("order_1|pay_2", sign("order_1|pay_1"), secret)).toBe(false);
  });

  it("rejects a malformed signature", () => {
    expect(verifySignature("order_1|pay_1", "abc", secret)).toBe(false);
  });
});