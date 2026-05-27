import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { encryptNote } from '../crypto/noteEncryption';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../api/client';

export default function NoteForm({ onClose }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [validationError, setValidationError] = useState('');
  const { cryptoKey } = useAuth();
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async ({ title, body }) => {
      const { encryptedBody, bodyIV } = await encryptNote(cryptoKey, body);
      return apiClient.post('/notes', { title, encryptedBody, bodyIV }).then(r => r.data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      onClose();
    },
  });

  const handleSubmit = e => {
    e.preventDefault();
    setValidationError('');
    if (!title.trim()) return setValidationError('Title is required');
    if (!body.trim()) return setValidationError('Note body is required');
    mutation.mutate({ title: title.trim(), body: body.trim() });
  };

  const error = validationError || (mutation.error?.response?.data?.error ?? (mutation.isError ? 'Failed to create note' : ''));

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="form-title">
      <div className="modal">
        <div className="modal-top">
          <div className="modal-header">
            <h2 id="form-title">New Note</h2>
            <button className="modal-close" onClick={onClose} aria-label="Close">✕</button>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="modal-content">
            <div className="form-group">
              <label htmlFor="note-title">Title</label>
              <input
                id="note-title"
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="Give your note a title…"
                maxLength={200}
                autoFocus
              />
            </div>

            <div className="form-group">
              <label htmlFor="note-body">Body</label>
              <textarea
                id="note-body"
                value={body}
                onChange={e => setBody(e.target.value)}
                placeholder="Write your note here… it'll be encrypted before leaving your device."
                rows={9}
              />
            </div>

            {error && (
              <div className="error-banner">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                {error}
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={mutation.isPending}>
              {mutation.isPending ? (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{animation:'spin 0.7s linear infinite'}}>
                    <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
                  </svg>
                  Encrypting…
                </>
              ) : (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                  </svg>
                  Save encrypted note
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
