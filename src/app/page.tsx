'use client';

import React, { useState, useEffect } from 'react';
import { Canvas } from '@/components/Canvas';
import { ImageOcr } from '@/components/ImageOcr';
import { Editor } from '@/components/Editor';
import { History } from '@/components/History';
import { Note } from '@/lib/types';
import { Edit, Image as ImageIcon, Database, Menu, X, HelpCircle, Sparkles } from 'lucide-react';

export default function Home() {
  const [activeTab, setActiveTab] = useState<'canvas' | 'ocr'>('canvas');
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [editorText, setEditorText] = useState('');
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [dbType, setDbType] = useState<'mongodb' | 'local-json'>('local-json');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Fetch db status initially
  useEffect(() => {
    const checkDbStatus = async () => {
      try {
        const res = await fetch('/api/notes');
        const data = await res.json();
        if (res.ok && data.success) {
          setDbType(data.database || 'local-json');
        }
      } catch (e) {
        console.error('Failed checking database connection:', e);
      }
    };
    checkDbStatus();
  }, [refreshTrigger]);

  // Handle handwriting text input
  const handleRecognizedText = (text: string) => {
    if (text === 'BACKSPACE') {
      setEditorText((prev) => {
        if (!prev) return '';
        // If it ends with a space, remove space
        if (prev.endsWith(' ')) {
          return prev.slice(0, -1);
        }
        // Remove the last word or character
        const words = prev.trimEnd().split(/\s+/);
        if (words.length <= 1) return '';
        return words.slice(0, -1).join(' ') + ' ';
      });
    } else if (text === ' ') {
      setEditorText((prev) => {
        if (!prev || prev.endsWith(' ') || prev.endsWith('\n')) return prev;
        return prev + ' ';
      });
    } else {
      setEditorText((prev) => {
        if (!prev) return text;
        
        // Add spacing if it doesn't end with a space or line break
        const lastChar = prev.charAt(prev.length - 1);
        const needsSpace = lastChar !== ' ' && lastChar !== '\n' && !/[.,!?;:]$/.test(prev);
        
        return prev + (needsSpace ? ' ' : '') + text;
      });
    }
  };

  // Handle Image OCR text extraction
  const handleOcrComplete = (extractedText: string) => {
    if (!extractedText.trim()) return;
    setEditorText((prev) => {
      if (!prev) return extractedText;
      return prev + (prev.endsWith('\n') ? '' : '\n\n') + extractedText;
    });
  };

  // Save triggers sidebar reload
  const handleSaveSuccess = () => {
    setRefreshTrigger((prev) => prev + 1);
  };

  // Selecting a note loads its state
  const handleSelectNote = (note: Note) => {
    setSelectedNote(note);
    setEditorText(note.content);
    // Auto switch tabs to Canvas or OCR, or just let them stay
    // Let's close mobile sidebar on select
    if (window.innerWidth <= 768) {
      setSidebarOpen(false);
    }
  };

  // Clear workspace for a new note
  const handleClearEditor = () => {
    setSelectedNote(null);
    setEditorText('');
  };

  // Trigger sidebar delete
  const handleDeleteSuccess = () => {
    handleClearEditor();
    setRefreshTrigger((prev) => prev + 1);
  };

  return (
    <main className="app-container">
      {/* Header Bar */}
      <header className="app-header">
        <div className="logo-group">
          <button
            className="btn-icon md:hidden"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            title="Toggle Sidebar"
            id="sidebar-toggle-btn"
          >
            {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
          
          <div className="logo-icon">
            <Sparkles size={20} />
          </div>
          
          <div className="logo-text">
            <h1>InkScript AI</h1>
            <span>Smart Notebook</span>
          </div>
        </div>

        <div className="flex-center gap-md">
          {/* Database connection badge */}
          <div className={`db-badge ${dbType === 'mongodb' ? 'connected' : 'fallback'}`}>
            <span className="db-indicator" />
            <Database size={12} className="text-secondary" />
            <span>
              {dbType === 'mongodb' ? 'MongoDB Connected' : 'Local JSON Fallback'}
            </span>
          </div>
        </div>
      </header>

      {/* Main Dashboard Panel */}
      <div className="dashboard-layout">
        {/* Sidebar History Notes */}
        <aside className={`sidebar-container ${sidebarOpen ? '' : 'hidden'}`}>
          <div className="sidebar-toggle-header">
            <h3>My Notes</h3>
            <button
              className="btn-secondary btn-icon"
              style={{ padding: '0.25rem' }}
              onClick={handleClearEditor}
              title="Create new empty note"
            >
              + New Note
            </button>
          </div>
          <History
            selectedNote={selectedNote}
            onSelectNote={handleSelectNote}
            refreshTrigger={refreshTrigger}
            onDeleteSuccess={handleDeleteSuccess}
          />
        </aside>

        {/* Central Workspace */}
        <section className="workspace-container">
          {/* Workspace Tabs */}
          <div className="workspace-tabs-row">
            <div className="tab-buttons">
              <button
                className={`btn-tab ${activeTab === 'canvas' ? 'active' : ''}`}
                onClick={() => setActiveTab('canvas')}
              >
                <Edit size={16} />
                <span>Handwriting Canvas</span>
              </button>
              
              <button
                className={`btn-tab ${activeTab === 'ocr' ? 'active' : ''}`}
                onClick={() => setActiveTab('ocr')}
              >
                <ImageIcon size={16} />
                <span>Image Scan (OCR)</span>
              </button>
            </div>
            
            {selectedNote && (
              <div className="editing-indicator text-muted" style={{ fontSize: '0.8rem' }}>
                Editing: <span className="text-primary font-medium">{selectedNote.title}</span>
              </div>
            )}
          </div>

          {/* Double pane layout */}
          <div className="split-layout">
            {/* Left Hand side inputs: Canvas or OCR */}
            <div className="split-left">
              {activeTab === 'canvas' ? (
                <Canvas
                  onRecognizedText={handleRecognizedText}
                  savedStrokes={selectedNote?.canvasStrokes}
                />
              ) : (
                <ImageOcr onOcrComplete={handleOcrComplete} />
              )}
            </div>

            {/* Right Hand side document editor */}
            <div className="split-right">
              <Editor
                currentNote={selectedNote}
                editorText={editorText}
                setEditorText={setEditorText}
                onSaveSuccess={handleSaveSuccess}
                onClearEditor={handleClearEditor}
              />
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
