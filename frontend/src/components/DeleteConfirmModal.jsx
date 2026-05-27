export default function DeleteConfirmModal({ note, onConfirm, onCancel, isPending }) {
  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="delete-title">
      <div className="modal modal-sm">
        <div className="modal-top">
          <div className="delete-icon-wrap">🗑️</div>
          <h2 id="delete-title" style={{ marginTop: '0.75rem', fontSize: '1.1rem', fontWeight: 700 }}>
            Delete this note?
          </h2>
          <p style={{ marginTop: '0.4rem', fontSize: '0.875rem', color: 'var(--text-dim)' }}>
            <strong style={{ color: 'var(--text)' }}>"{note.title}"</strong> will be permanently deleted.
            This cannot be undone.
          </p>
        </div>

        <div className="modal-footer" style={{ marginTop: '0.5rem' }}>
          <button className="btn btn-ghost" onClick={onCancel} disabled={isPending}>
            Cancel
          </button>
          <button className="btn btn-danger" onClick={onConfirm} disabled={isPending}>
            {isPending ? 'Deleting…' : 'Delete note'}
          </button>
        </div>
      </div>
    </div>
  );
}
