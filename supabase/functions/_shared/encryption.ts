const VERSION = "v1";
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function encrypt(plaintext: string, keyBase64: string): Promise<string> {
  const keyBytes = base64ToBytes(keyBase64);
  if (keyBytes.length !== 32) {
    throw new Error("ENCRYPTION_KEY_BASE64 must be 32 bytes");
  }

  const key = await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, [
    "encrypt"
  ]);
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const encoded = new TextEncoder().encode(plaintext);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv, tagLength: 128 }, key, encoded)
  );

  const authTag = ciphertext.slice(ciphertext.length - TAG_LENGTH);
  const data = ciphertext.slice(0, ciphertext.length - TAG_LENGTH);

  return [VERSION, bytesToBase64(iv), bytesToBase64(authTag), bytesToBase64(data)].join(
    ":"
  );
}

export async function decrypt(payload: string, keyBase64: string): Promise<string> {
  const [version, ivB64, tagB64, dataB64] = payload.split(":");
  if (version !== VERSION || !ivB64 || !tagB64 || !dataB64) {
    throw new Error("Invalid encrypted payload format");
  }

  const keyBytes = base64ToBytes(keyBase64);
  if (keyBytes.length !== 32) {
    throw new Error("ENCRYPTION_KEY_BASE64 must be 32 bytes");
  }

  const key = await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, [
    "decrypt"
  ]);
  const iv = base64ToBytes(ivB64);
  const tag = base64ToBytes(tagB64);
  const data = base64ToBytes(dataB64);
  if (iv.length !== IV_LENGTH || tag.length !== TAG_LENGTH) {
    throw new Error("Invalid IV or auth tag length");
  }

  const combined = new Uint8Array(data.length + tag.length);
  combined.set(data, 0);
  combined.set(tag, data.length);

  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv, tagLength: 128 },
    key,
    combined
  );
  return new TextDecoder().decode(new Uint8Array(plaintext));
}
