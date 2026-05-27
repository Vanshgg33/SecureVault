const ACCENTS = [
  'linear-gradient(90deg,#818cf8,#a78bfa)',
  'linear-gradient(90deg,#f472b6,#fb7185)',
  'linear-gradient(90deg,#34d399,#059669)',
  'linear-gradient(90deg,#fb923c,#f59e0b)',
  'linear-gradient(90deg,#60a5fa,#38bdf8)',
  'linear-gradient(90deg,#a78bfa,#818cf8)',
];

function formatDate(iso) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function NoteCard({ note, colorIndex = 0, onDelete }) {
  return (
    <div className="note-card">
      <div className="note-card-accent" style={{ background: ACCENTS[colorIndex % ACCENTS.length] }} />

      <div className="note-card-body">
        <div className="note-card-header">
          <h3 className="note-title">{note.title}</h3>
          <button
            className="btn-delete"
            onClick={() => onDelete(note)}
            title="Delete note"
            aria-label={`Delete note: ${note.title}`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3,6 5,6 21,6" />
              <path d="M19,6l-1,14a2,2 0 0,1-2,2H8a2,2 0 0,1-2-2L5,6" />
              <path d="M10,11v6M14,11v6" />
              <path d="M9,6V4a1,1 0 0,1 1-1h4a1,1 0 0,1 1,1v2" />
            </svg>
          </button>
        </div>

        <p className="note-preview">
          {note.preview || <em style={{ opacity: 0.5 }}>Empty note</em>}
        </p>

        <div className="note-card-footer">
          <span className="note-date">
            <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            {formatDate(note.createdAt)}
          </span>

          <span className="note-encrypted-badge">
            <svg xmlns="http://www.w3.org/2000/svg" width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            encrypted
          </span>
        </div>
      </div>
    </div>
  );
}
