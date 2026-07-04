'use client';

import React, { useState, useEffect } from 'react';
import { Search, Calendar, Tag, Trash2, BookOpen, Clock } from 'lucide-react';
import { Note } from '@/lib/types';

interface HistoryProps {
  selectedNote: Note | null;
  onSelectNote: (note: Note) => void;
  refreshTrigger: number;
  onDeleteSuccess: () => void;
}

export const History: React.FC<HistoryProps> = ({
  selectedNote,
  onSelectNote,
  refreshTrigger,
  onDeleteSuccess,
}) => {
  const [notes, setNotes] = useState<Note[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Fetch notes from API
  const fetchNotes = async (searchQuery: string) => {
    setIsLoading(true);
    try {
      const url = searchQuery ? `/api/notes?search=${encodeURIComponent(searchQuery)}` : '/api/notes';
      const response = await fetch(url);
      const result = await response.json();
      if (response.ok && result.success) {
        setNotes(result.data || []);
      }
    } catch (error) {
      console.error('Failed to fetch notes:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch notes initially and when refreshTrigger or search changes
  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      fetchNotes(search);
    }, 300); // Debounce search requests by 300ms

    return () => clearTimeout(delayDebounceFn);
  }, [search, refreshTrigger]);

  // Handle note delete
  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation(); // Avoid selecting the note when deleting

    if (!confirm('Are you sure you want to delete this note?')) return;

    try {
      const response = await fetch(`/api/notes/${id}`, {
        method: 'DELETE',
      });
      const result = await response.json();
      if (response.ok && result.success) {
        onDeleteSuccess(); // Refresh current editor and parent state
      } else {
        throw new Error(result.error || 'Failed to delete note');
      }
    } catch (error: any) {
      console.error('Delete error:', error);
      alert(`Could not delete note: ${error.message}`);
    }
  };

  // Helper to format Date string nicely
  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <div className="history-sidebar">
      {/* Search Header */}
      <div className="search-box">
        <Search className="search-icon" size={18} />
        <input
          type="text"
          placeholder="Search notes, tags..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="search-input"
        />
      </div>

      {/* List Container */}
      <div className="notes-list-container">
        {isLoading && notes.length === 0 ? (
          <div className="list-loading">
            <Clock className="animate-spin text-primary" size={24} />
            <span>Loading notes...</span>
          </div>
        ) : notes.length === 0 ? (
          <div className="empty-list">
            <BookOpen size={32} className="text-secondary opacity-50" />
            <p>No notes found</p>
            <span>Save a note to see it here</span>
          </div>
        ) : (
          <div className="notes-list">
            {notes.map((note) => {
              const isSelected = selectedNote?._id === note._id;
              
              // Get clean content snippet
              const textSnippet = note.content
                ? note.content.replace(/[#*`_-]/g, '').slice(0, 75) + (note.content.length > 75 ? '...' : '')
                : 'No content';

              return (
                <div
                  key={note._id}
                  onClick={() => onSelectNote(note)}
                  className={`note-item-card ${isSelected ? 'selected' : ''}`}
                >
                  <div className="note-card-header">
                    <h4 className="note-card-title">{note.title}</h4>
                    <button
                      className="btn-delete-note"
                      onClick={(e) => handleDelete(e, note._id)}
                      title="Delete Note"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  
                  <p className="note-card-snippet">{textSnippet}</p>
                  
                  <div className="note-card-footer">
                    <div className="card-date">
                      <Calendar size={12} />
                      <span>{formatDate(note.updatedAt)}</span>
                    </div>

                    {note.tags && note.tags.length > 0 && (
                      <div className="card-tags">
                        <Tag size={10} />
                        <span className="card-tag-text">
                          {note.tags.slice(0, 2).join(', ')}
                          {note.tags.length > 2 && '...'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
