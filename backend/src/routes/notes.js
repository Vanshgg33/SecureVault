import express from 'express';
import { z } from 'zod';
import { getDB } from '../db/database.js';
import { encrypt, decrypt } from '../utils/encryption.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticateToken);

const createNoteSchema = z.object({
  title: z
    .string()
    .min(1, 'Title is required')
    .max(200, 'Title must be at most 200 characters'),
  encryptedBody: z.string().min(1, 'Encrypted body is required'),
  bodyIV: z.string().min(1, 'IV is required'),
});

router.get('/', (req, res) => {
  const db = getDB();
  const rows = db
    .prepare(
      'SELECT id, encryptedContent, iv, authTag, createdAt FROM notes WHERE userId = ? ORDER BY createdAt DESC',
    )
    .all(req.user.id);

  const notes = rows.map(row => {
    const payload = JSON.parse(decrypt(row.encryptedContent, row.iv, row.authTag));
    return {
      id: row.id,
      title: payload.title,
      encryptedBody: payload.encryptedBody,
      bodyIV: payload.bodyIV,
      createdAt: row.createdAt,
    };
  });

  return res.json(notes);
});

router.post('/', (req, res) => {
  const result = createNoteSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ error: result.error.errors[0].message });
  }

  const { title, encryptedBody, bodyIV } = result.data;
  const payload = JSON.stringify({ title, encryptedBody, bodyIV });
  const { encryptedContent, iv, authTag } = encrypt(payload);

  const db = getDB();
  const info = db
    .prepare('INSERT INTO notes (userId, encryptedContent, iv, authTag) VALUES (?, ?, ?, ?)')
    .run(req.user.id, encryptedContent, iv, authTag);

  return res.status(201).json({
    id: Number(info.lastInsertRowid),
    title,
    encryptedBody,
    bodyIV,
    createdAt: new Date().toISOString(),
  });
});

router.delete('/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    return res.status(400).json({ error: 'Invalid note ID' });
  }

  const db = getDB();
  const note = db.prepare('SELECT id FROM notes WHERE id = ? AND userId = ?').get(id, req.user.id);
  if (!note) {
    return res.status(404).json({ error: 'Note not found' });
  }

  db.prepare('DELETE FROM notes WHERE id = ? AND userId = ?').run(id, req.user.id);
  return res.json({ message: 'Note deleted' });
});

export default router;
