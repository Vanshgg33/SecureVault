import { useState, useEffect } from 'react';
import { decryptNote } from '../crypto/noteEncryption';

export function useDecryptedNotes(encryptedNotes, cryptoKey) {
  const [decryptedNotes, setDecryptedNotes] = useState([]);
  const [isDecrypting, setIsDecrypting] = useState(false);

  useEffect(() => {
    if (!encryptedNotes || encryptedNotes.length === 0) {
      setDecryptedNotes([]);
      return;
    }
    if (!cryptoKey) return;

    setIsDecrypting(true);

    Promise.all(
      encryptedNotes.map(async note => {
        const body = await decryptNote(cryptoKey, note.encryptedBody, note.bodyIV);
        return {
          id: note.id,
          title: note.title,
          body,
          preview: body.length > 160 ? body.slice(0, 160) + '…' : body,
          createdAt: note.createdAt,
        };
      }),
    )
      .then(notes => {
        setDecryptedNotes(notes);
        setIsDecrypting(false);
      })
      .catch(() => setIsDecrypting(false));
  }, [encryptedNotes, cryptoKey]);

  return { decryptedNotes, isDecrypting };
}
