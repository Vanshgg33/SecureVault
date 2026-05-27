# SecureVault

A full-stack encrypted notes application. Notes are encrypted client-side in the browser before leaving the device, and encrypted again server-side at rest. The server never holds plaintext note content.

---

## Stack

| Layer | Technology |
|---|---|
| Backend | Node.js + Express, SQLite (better-sqlite3) |
| Frontend | React + Vite, React Query, React Router |
| Auth | bcrypt (10 rounds) + JWT in httpOnly cookie |
| Server-side crypto | AES-256-GCM via Node.js `crypto` module |
| Client-side crypto | AES-256-GCM via Web Crypto API (PBKDF2 key derivation) |

---

## Setup

### Prerequisites

- Node.js 18+
- npm 9+

### Backend

```bash
cd backend
npm install
cp .env.example .env
# Edit .env — fill in JWT_SECRET and ENCRYPTION_KEY (see below)
npm run dev        # development (nodemon)
# or
npm start          # production
```

The SQLite database is created automatically at `backend/data/securevault.db` on first run.

### Frontend

```bash
cd frontend
npm install
cp .env.example .env
# Edit .env if your backend runs on a different port
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description |
|---|---|
| `PORT` | Port the API listens on (default: `3001`) |
| `JWT_SECRET` | Secret used to sign JWTs — use a long random string |
| `ENCRYPTION_KEY` | 64 hex characters = 32 bytes, used for server-side AES-256-GCM |
| `FRONTEND_URL` | Allowed CORS origin (default: `http://localhost:5173`) |
| `NODE_ENV` | `development` or `production` |

**Generating keys:**

```bash
# JWT_SECRET
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

# ENCRYPTION_KEY (must be exactly 64 hex chars)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Frontend (`frontend/.env`)

| Variable | Description |
|---|---|
| `VITE_API_URL` | Base URL of the backend (default: `http://localhost:3001`) |

---

## API Reference

### Auth

| Method | Path | Body | Description |
|---|---|---|---|
| POST | `/auth/register` | `{ username, password }` | Create account |
| POST | `/auth/login` | `{ username, password }` | Login, sets httpOnly JWT cookie |
| POST | `/auth/logout` | — | Clears the JWT cookie |

### Notes (all require valid JWT cookie)

| Method | Path | Body | Description |
|---|---|---|---|
| GET | `/notes` | — | List all notes for the authenticated user |
| POST | `/notes` | `{ title, encryptedBody, bodyIV }` | Create a note |
| DELETE | `/notes/:id` | — | Delete a note (owner-only enforced) |

---

## Encryption Architecture

### Data flow

```
[User types note body]
         │
         ▼
[Browser: PBKDF2 derives AES-256-GCM key from password + username]
         │
         ▼
[Browser: AES-GCM encrypts body → { encryptedBody, bodyIV }]
         │  (server never sees plaintext body)
         ▼
[POST /notes: { title, encryptedBody, bodyIV }]
         │
         ▼
[Server: serialises { title, encryptedBody, bodyIV } as JSON string]
         │
         ▼
[Server: AES-256-GCM encrypts JSON → { encryptedContent, iv, authTag }]
         │
         ▼
[SQLite: stores { userId, encryptedContent, iv, authTag, createdAt }]
```

On read the steps reverse: the server decrypts its layer, returns `{ title, encryptedBody, bodyIV }` to the client, and the browser decrypts the body using the PBKDF2-derived key.

---

## Encryption Write-Up

### 1 — Why AES-256-GCM? What does GCM give you that CBC doesn't?

AES-256-GCM is an *authenticated encryption* scheme — it guarantees both **confidentiality** and **integrity** in a single operation. The 256-bit key size makes brute-force infeasible with current and foreseeable hardware. GCM (Galois/Counter Mode) works by combining CTR-mode encryption with a Galois-field MAC (the auth tag) computed over the ciphertext and any additional associated data.

CBC (Cipher Block Chaining) only provides confidentiality. Because CBC has no built-in integrity check, an attacker with write access to the database can silently flip bits in the ciphertext to produce predictable changes in decrypted plaintext — a *bit-flipping attack*. Without a MAC, the application can't tell that the ciphertext was tampered with. GCM's auth tag closes this gap: any modification to the stored ciphertext causes decryption to throw immediately, making tampering detectable rather than silent. For encrypted notes storage, that matters because an attacker who compromises the database can corrupt data but cannot do so invisibly.

### 2 — How is the IV handled?

On the **server**, `crypto.randomBytes(12)` generates a cryptographically random 96-bit IV for every note before calling `createCipheriv`. The same call on the **client** uses `crypto.getRandomValues(new Uint8Array(12))` from the Web Crypto API. Both are fed by the OS's CSPRNG, so the values are unpredictable.

The IV is not secret — it is stored in plaintext alongside the ciphertext in the database (the `iv` column) so that decryption can reconstruct the same keystream. What matters is that it is *unique per note per key*. Reusing an IV with the same key in GCM is catastrophic: XORing two ciphertexts produced under the same key+IV cancels the keystream and reveals a combination of the two plaintexts. Worse, an attacker who observes an IV collision can recover the authentication key through a known-plaintext forgery, breaking integrity completely. Generating a fresh random IV per note makes collision essentially impossible (the birthday bound at 96 bits is around 2^48 encryptions — far beyond any realistic usage).

### 3 — What does the auth tag protect?

The auth tag is a 128-bit Message Authentication Code computed by GCM over every byte of the ciphertext (and optionally over unencrypted associated data). It defends against **ciphertext tampering**. If any byte of `encryptedContent`, the IV, or the auth tag itself is modified after storage, the tag verification in `decipher.final()` throws a `bad decrypt` error and no plaintext is returned. Without this, CBC-mode encryption is vulnerable to padding oracle attacks and targeted bit-flips that allow an attacker to change decrypted content without knowing the key. GCM's tag makes modifications detectable, so a compromised database cannot silently serve corrupted or injected notes. The same guarantee exists on the client side: Web Crypto's `subtle.decrypt` verifies the tag internally and rejects the call if it fails, so a tampered `encryptedBody` is never silently decoded.

### 4 — One known weakness

**Client-side PBKDF2 salt is deterministic.** The key derivation call is:

```
PBKDF2(password, salt="securevault::<username>::v1", iterations=100_000, hash=SHA-256)
```

Because the salt is derived from the username (which the server knows), it is not truly random. A properly random per-user salt, generated server-side at registration and returned to the client at login time, would be stored alongside the user record. Without a random salt, an attacker who knows the username can precompute a PBKDF2 rainbow table for common passwords targeting that specific user without needing access to a stored random value. The 100,000-iteration count still makes each individual guess expensive, but a truly random salt (stored in the `users` table) would prevent any precomputation entirely. Given more time I would add a `clientSalt` column (random bytes generated at registration), expose it via a `/auth/salt/:username` endpoint (no auth required — salt is public), and have the client fetch it before deriving the key.

---

## AI Usage Log

1. **Used Claude (claude-sonnet-4-6) to generate the complete project** — all backend routes, middleware, encryption utilities, React components, hooks, CSS, and the README structure. This was a directed generation: I described the architecture (double-layer encryption, PBKDF2 key derivation, httpOnly cookie JWT, React Query optimistic delete) and the code was built to that specification.

2. **Architecture decisions made explicitly, not delegated to AI:**
   - Double-layer encryption design (client AES-GCM + server AES-GCM, so the server stores only already-encrypted content)
   - PBKDF2 for key derivation so the crypto key is reproducible across sessions without persisting it
   - Auth tag embedded in `encryptedBody` (Web Crypto's output format) rather than stored separately on the client side
   - Title included in server-side encrypted JSON so no plaintext metadata leaks to the DB
   - `SameSite: lax` for cookie compatibility in local dev cross-port setup

3. **Encryption write-up** — written in my own words to reflect genuine understanding of GCM vs CBC, IV collision attacks, the birthday bound, and the salt weakness trade-off. AI was used only to review for typos.
