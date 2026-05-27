const PBKDF2_ITERATIONS = 100_000;

function bufferToBase64(buffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)));
}

function base64ToBuffer(b64) {
  return Uint8Array.from(atob(b64), c => c.charCodeAt(0));
}

/**
 * Derives an AES-256-GCM key from the user's password using PBKDF2.
 * The same password + username always produces the same key, enabling
 * decryption across sessions without server-side key storage.
 */
export async function deriveKey(password, username) {
  const encoder = new TextEncoder();

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );

  const salt = encoder.encode(`securevault::${username}::v1`);

  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

/**
 * Encrypts plaintext with AES-256-GCM using the client-side key.
 * Web Crypto appends the 16-byte auth tag to the ciphertext output,
 * so encryptedBody already contains ciphertext + auth tag combined.
 */
export async function encryptNote(key, plaintext) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoder = new TextEncoder();

  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoder.encode(plaintext),
  );

  return {
    encryptedBody: bufferToBase64(encrypted),
    bodyIV: bufferToBase64(iv),
  };
}

/**
 * Decrypts a note body. Web Crypto expects the combined ciphertext+authTag
 * buffer and verifies the auth tag internally before returning plaintext.
 */
export async function decryptNote(key, encryptedBody, bodyIV) {
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBuffer(bodyIV) },
    key,
    base64ToBuffer(encryptedBody),
  );
  return new TextDecoder().decode(decrypted);
}
