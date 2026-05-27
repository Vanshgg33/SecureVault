import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { useDecryptedNotes } from '../hooks/useDecryptedNotes';
import { apiClient } from '../api/client';
import NoteCard from '../components/NoteCard';
import NoteForm from '../components/NoteForm';
import DeleteConfirmModal from '../components/DeleteConfirmModal';

export default function Dashboard() {
  const { user, logout, cryptoKey } = useAuth();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [noteToDelete, setNoteToDelete] = useState(null);

  const {
    data: encryptedNotes = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['notes'],
    queryFn: () => apiClient.get('/notes').then(r => r.data),
  });

  const { decryptedNotes, isDecrypting } = useDecryptedNotes(encryptedNotes, cryptoKey);

  const deleteMutation = useMutation({
    mutationFn: id => apiClient.delete(`/notes/${id}`),
    onMutate: async id => {
      await queryClient.cancelQueries({ queryKey: ['notes'] });
      const previousNotes = queryClient.getQueryData(['notes']);
      queryClient.setQueryData(['notes'], old => old.filter(n => n.id !== id));
      return { previousNotes };
    },
    onError: (_err, _id, context) => {
      queryClient.setQueryData(['notes'], context.previousNotes);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      setNoteToDelete(null);
    },
  });

  const handleDeleteConfirm = () => {
    if (noteToDelete) deleteMutation.mutate(noteToDelete.id);
  };

  const isBusy = isLoading || isDecrypting;

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="header-brand">
          <div className="header-brand-icon">🔒</div>
          <span className="header-brand-name">SecureVault</span>
        </div>

        <div className="header-actions">
          <div className="header-user">
            <div className="header-avatar">{user.username[0]}</div>
            <span>{user.username}</span>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>

      <main className="dashboard-main">
        <div className="dashboard-toolbar">
          <div className="toolbar-left">
            <h2>
              My Notes
              {!isBusy && <span className="note-count">{decryptedNotes.length}</span>}
            </h2>
            <p>All notes are end-to-end encrypted</p>
          </div>

          <button className="btn btn-primary" onClick={() => setShowForm(true)}>
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            New note
          </button>
        </div>

        {isBusy && (
          <div className="state-center">
            <div className="spinner" aria-label="Loading notes" />
            <p className="muted">{isLoading ? 'Fetching notes…' : 'Decrypting…'}</p>
          </div>
        )}

        {isError && !isBusy && (
          <div className="state-center">
            <div className="error-banner">
              Failed to load notes. Please refresh the page.
            </div>
          </div>
        )}

        {!isBusy && !isError && decryptedNotes.length === 0 && (
          <div className="state-center empty-state">
            <div className="empty-state-icon">📝</div>
            <h3>No notes yet</h3>
            <p>Create your first encrypted note. It will never leave your device unencrypted.</p>
          </div>
        )}

        {!isBusy && decryptedNotes.length > 0 && (
          <div className="notes-grid">
            {decryptedNotes.map((note, i) => (
              <NoteCard key={note.id} note={note} colorIndex={i} onDelete={setNoteToDelete} />
            ))}
          </div>
        )}
      </main>

      {showForm && <NoteForm onClose={() => setShowForm(false)} />}

      {noteToDelete && (
        <DeleteConfirmModal
          note={noteToDelete}
          onConfirm={handleDeleteConfirm}
          onCancel={() => setNoteToDelete(null)}
          isPending={deleteMutation.isPending}
        />
      )}
    </div>
  );
}
