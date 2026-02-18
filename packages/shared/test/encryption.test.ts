import { describe, expect, it } from "vitest";

import { decrypt, encrypt } from "../src/crypto/encryption";

describe("encryption", () => {
  it("roundtrips AES-256-GCM payloads", () => {
    const key = Buffer.alloc(32, 7).toString("base64");
    const secret = "super-secret-value";
    const encrypted = encrypt(secret, key);
    const decrypted = decrypt(encrypted, key);
    expect(decrypted).toBe(secret);
  });
});
