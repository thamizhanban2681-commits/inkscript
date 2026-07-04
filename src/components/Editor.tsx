'use client';

import React, { useState, useEffect } from 'react';
import { Save, Clipboard, Download, Sparkles, Plus, X, RefreshCw, FileText, CheckSquare, List } from 'lucide-react';
import { Note } from '@/lib/types';

interface EditorProps {
  currentNote: Note | null;
  editorText: string;
  setEditorText: (text: string) => void;
  onSaveSuccess: () => void;
  onClearEditor: () => void;
}

export const Editor: React.FC<EditorProps> = ({
  currentNote,
  editorText,
  setEditorText,
  onSaveSuccess,
  onClearEditor,
}) => {
  const [title, setTitle] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [aiMethod, setAiMethod] = useState<'gemini' | 'local' | null>(null);
  const [saveStatus, setSaveStatus] = useState('');

  // Load selected note into editor state
  useEffect(() => {
    if (currentNote) {
      setTitle(currentNote.title);
      setEditorText(currentNote.content);
      setTags(currentNote.tags || []);
    } else {
      setTitle('');
      setTags([]);
    }
    setSaveStatus('');
  }, [currentNote, setEditorText]);

  // Handle Save (Create or Update) note
  const handleSave = async () => {
    if (!editorText.trim()) {
      alert('Cannot save an empty note!');
      return;
    }

    setIsSaving(true);
    setSaveStatus('Saving note...');

    const notePayload = {
      title: title.trim() || 'Untitled Note',
      content: editorText,
      tags: tags,
    };

    try {
      const url = currentNote ? `/api/notes/${currentNote._id}` : '/api/notes';
      const method = currentNote ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(notePayload),
      });

      const result = await response.json();

      if (response.ok && result.success) {
        setSaveStatus('Note saved successfully!');
        setTimeout(() => setSaveStatus(''), 3000);
        onSaveSuccess(); // Refresh list
      } else {
        throw new Error(result.error || 'Failed to save');
      }
    } catch (error: any) {
      console.error('Save error:', error);
      setSaveStatus(`Error: ${error.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  // Handle AI Enhance
  const handleAiEnhance = async (action: 'correct' | 'summarize' | 'todo') => {
    if (!editorText.trim()) return;

    setIsEnhancing(true);
    setAiMethod(null);

    try {
      const response = await fetch('/api/ai/enhance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: editorText, action }),
      });

      const result = await response.json();

      if (response.ok && result.success) {
        setEditorText(result.data);
        setAiMethod(result.method === 'gemini-ai' ? 'gemini' : 'local');
        setTimeout(() => setAiMethod(null), 5000);
      } else {
        throw new Error(result.error || 'Enhancement failed');
      }
    } catch (e: any) {
      console.error('AI Enhance error:', e);
      alert(`AI Polishing failed: ${e.message}`);
    } finally {
      setIsEnhancing(false);
    }
  };

  // Add tag
  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTag = newTag.trim().toLowerCase();
    if (cleanTag && !tags.includes(cleanTag)) {
      setTags([...tags, cleanTag]);
      setNewTag('');
    }
  };

  // Remove tag
  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((tag) => tag !== tagToRemove));
  };

  // Clipboard copy
  const handleCopyToClipboard = () => {
    navigator.clipboard.writeText(editorText);
    alert('Copied recognized text to clipboard!');
  };

  // Export File (Txt or Markdown)
  const handleDownload = (format: 'txt' | 'md') => {
    const filename = `${(title.trim() || 'note').toLowerCase().replace(/\s+/g, '-')}.${format}`;
    let fileContent = editorText;
    
    if (format === 'md') {
      fileContent = `# ${title.trim() || 'Untitled Note'}\n\n${editorText}\n\n*Tags: ${tags.join(', ')}*`;
    }

    const element = document.createElement('a');
    const file = new Blob([fileContent], { type: 'text/plain;charset=utf-8' });
    element.href = URL.createObjectURL(file);
    element.download = filename;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  return (
    <div className="editor-container">
      {/* Title Input Bar */}
      <div className="editor-title-row">
        <input
          type="text"
          placeholder="Enter note title..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="title-input"
        />
        <div className="save-status-info">
          {saveStatus && <span className="save-status-text">{saveStatus}</span>}
        </div>
      </div>

      {/* Editor Main Text Area */}
      <div className="editor-textarea-wrapper">
        <textarea
          placeholder="Draw on the canvas or upload an image to input text, or type notes here..."
          value={editorText}
          onChange={(e) => setEditorText(e.target.value)}
          className="editor-textarea"
        />
        {isEnhancing && (
          <div className="ai-loading-overlay">
            <RefreshCw className="animate-spin text-primary" size={28} />
            <span>AI processing note content...</span>
          </div>
        )}
      </div>

      {/* AI Enhancement Controls */}
      <div className="editor-ai-controls">
        <div className="ai-label-group">
          <Sparkles size={16} className="text-primary animate-pulse" />
          <span>AI Refinement:</span>
        </div>
        <div className="ai-button-group">
          <button
            className="btn-ai"
            onClick={() => handleAiEnhance('correct')}
            disabled={isEnhancing || !editorText.trim()}
          >
            <FileText size={14} />
            <span>Autocorrect & Capitalize</span>
          </button>
          
          <button
            className="btn-ai"
            onClick={() => handleAiEnhance('summarize')}
            disabled={isEnhancing || !editorText.trim()}
          >
            <List size={14} />
            <span>Summarize text</span>
          </button>
          
          <button
            className="btn-ai"
            onClick={() => handleAiEnhance('todo')}
            disabled={isEnhancing || !editorText.trim()}
          >
            <CheckSquare size={14} />
            <span>Convert to Checklist</span>
          </button>
        </div>

        {aiMethod && (
          <div className={`ai-method-badge ${aiMethod}`}>
            {aiMethod === 'gemini' 
              ? '✨ Gemini AI Enhanced' 
              : '🔧 Polished using local rules'}
          </div>
        )}
      </div>

      {/* Tag Manager */}
      <div className="editor-tag-row">
        <form onSubmit={handleAddTag} className="tag-form">
          <input
            type="text"
            placeholder="Add tag..."
            value={newTag}
            onChange={(e) => setNewTag(e.target.value)}
            className="tag-input"
          />
          <button type="submit" className="btn-tag-add">
            <Plus size={14} />
          </button>
        </form>

        <div className="tags-list">
          {tags.map((tag) => (
            <span key={tag} className="tag-badge">
              #{tag}
              <button type="button" onClick={() => handleRemoveTag(tag)} className="btn-tag-remove">
                <X size={10} />
              </button>
            </span>
          ))}
        </div>
      </div>

      {/* Editor Footer Utility Buttons */}
      <div className="editor-footer">
        <div className="utility-buttons">
          <button
            className="btn-footer-action"
            onClick={handleCopyToClipboard}
            disabled={!editorText.trim()}
            title="Copy all text"
          >
            <Clipboard size={16} />
            <span>Copy</span>
          </button>
          
          <button
            className="btn-footer-action"
            onClick={() => handleDownload('txt')}
            disabled={!editorText.trim()}
            title="Download TXT file"
          >
            <Download size={16} />
            <span>TXT</span>
          </button>
          
          <button
            className="btn-footer-action"
            onClick={() => handleDownload('md')}
            disabled={!editorText.trim()}
            title="Download Markdown file"
          >
            <Download size={16} />
            <span>MD</span>
          </button>
        </div>

        <div className="note-action-buttons">
          <button
            className="btn-secondary"
            onClick={onClearEditor}
          >
            New Note
          </button>
          
          <button
            className="btn-primary flex-center gap-xs"
            onClick={handleSave}
            disabled={isSaving || !editorText.trim()}
          >
            <Save size={16} />
            <span>{currentNote ? 'Update Note' : 'Save Note'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
