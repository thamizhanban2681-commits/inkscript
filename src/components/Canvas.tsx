'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Undo2, Redo2, Trash2, Space, ArrowRight, RefreshCw, PenTool, Eraser, Volume2, Languages } from 'lucide-react';

interface CanvasProps {
  onRecognizedText: (text: string) => void;
  savedStrokes?: string;
}

interface Point {
  x: number;
  y: number;
  time: number;
}

type Stroke = Point[];

export const Canvas: React.FC<CanvasProps> = ({ onRecognizedText, savedStrokes }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const contextRef = useRef<CanvasRenderingContext2D | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushColor, setBrushColor] = useState('#22d3ee'); // Glowing Cyan
  const [brushWidth, setBrushWidth] = useState(4);
  const [isEraser, setIsEraser] = useState(false);
  const [language, setLanguage] = useState('en');

  // Stroke history and Google IME data format
  // Ink format for Google: [ [x1, x2, ...], [y1, y2, ...], [t1, t2, ...] ]
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [undoStack, setUndoStack] = useState<Stroke[][]>([]);
  const [redoStack, setRedoStack] = useState<Stroke[][]>([]);
  const [currentStroke, setCurrentStroke] = useState<Stroke>([]);
  
  // Predictions state
  const [predictions, setPredictions] = useState<string[]>([]);
  const [autoInsert, setAutoInsert] = useState(true);
  const autoInsertTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Responsive sizing
    const resizeCanvas = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      canvas.width = (rect?.width || 600) - 2;
      canvas.height = 320;
      
      // Re-setup context settings after resizing
      const context = canvas.getContext('2d');
      if (context) {
        context.lineCap = 'round';
        context.lineJoin = 'round';
        contextRef.current = context;
        redrawCanvas();
      }
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Initial check if there are saved strokes
    if (savedStrokes) {
      try {
        const loadedStrokes = JSON.parse(savedStrokes);
        setStrokes(loadedStrokes);
      } catch (e) {
        console.error('Failed to parse saved strokes', e);
      }
    }

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      if (autoInsertTimeoutRef.current) clearTimeout(autoInsertTimeoutRef.current);
    };
  }, [savedStrokes]);

  // Redraw all strokes on canvas
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const context = contextRef.current;
    if (!canvas || !context) return;

    context.clearRect(0, 0, canvas.width, canvas.height);

    strokes.forEach((stroke) => {
      if (stroke.length === 0) return;
      context.beginPath();
      context.strokeStyle = isEraser ? '#0f172a' : brushColor; // Fallback or standard color
      context.lineWidth = brushWidth;
      
      // Customize drawing line color to have glowing style
      context.strokeStyle = brushColor;
      context.shadowColor = brushColor;
      context.shadowBlur = 4;

      context.moveTo(stroke[0].x, stroke[0].y);
      for (let i = 1; i < stroke.length; i++) {
        context.lineTo(stroke[i].x, stroke[i].y);
      }
      context.stroke();
    });

    // Reset shadow values for other elements
    context.shadowBlur = 0;
  }, [strokes, brushColor, brushWidth, isEraser]);

  // Trigger redraw on strokes changes
  useEffect(() => {
    redrawCanvas();
  }, [strokes, redrawCanvas]);

  // Format strokes into Google IME API structure
  const getGoogleInkData = (strokeList: Stroke[]) => {
    return strokeList.map((stroke) => {
      const xs: number[] = [];
      const ys: number[] = [];
      const ts: number[] = [];
      stroke.forEach((pt) => {
        xs.push(pt.x);
        ys.push(pt.y);
        ts.push(pt.time);
      });
      return [xs, ys, ts];
    });
  };

  // Query Google IME API for handwriting recognition
  const fetchPredictions = async (strokeList: Stroke[]) => {
    if (strokeList.length === 0) {
      setPredictions([]);
      return;
    }

    const inkData = getGoogleInkData(strokeList);
    const canvas = canvasRef.current;

    try {
      const response = await fetch(
        'https://www.google.com/inputtools/request?ime=handwriting&app=mobilesearch&cs=1&oe=utf-8',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            app_version: 0.4,
            api_level: '537.36',
            device: '5.0 (Windows NT 10.0; Win64; x64)',
            input_type: '0',
            options: 'enable_pre_space',
            requests: [
              {
                writing_guide: {
                  writing_area_width: canvas?.width || 800,
                  writing_area_height: canvas?.height || 320,
                },
                pre_context: '',
                max_num_results: 5,
                max_completions: 5,
                language: language,
                ink: inkData,
              },
            ],
          }),
        }
      );

      if (response.ok) {
        const result = await response.json();
        if (result[0] === 'SUCCESS') {
          const candidates = result[1][0][1] || [];
          setPredictions(candidates);
          
          // Set up auto-insert timer if enabled
          if (autoInsert && candidates.length > 0) {
            if (autoInsertTimeoutRef.current) clearTimeout(autoInsertTimeoutRef.current);
            autoInsertTimeoutRef.current = setTimeout(() => {
              handleSelectPrediction(candidates[0]);
            }, 1200); // Auto insert top prediction after 1.2s of inactivity
          }
        }
      }
    } catch (error) {
      console.error('Failed to get predictions:', error);
    }
  };

  // Drawing Event Handlers
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !contextRef.current) return;

    if (autoInsertTimeoutRef.current) clearTimeout(autoInsertTimeoutRef.current);

    let clientX: number;
    let clientY: number;

    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
      // Prevent scrolling when drawing on touch screens
      e.preventDefault();
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const time = Date.now();

    setIsDrawing(true);
    
    const context = contextRef.current;
    context.beginPath();
    context.moveTo(x, y);
    context.strokeStyle = isEraser ? '#0f172a' : brushColor;
    context.lineWidth = isEraser ? brushWidth * 3 : brushWidth;
    
    // Add glow styling to brush
    if (!isEraser) {
      context.shadowColor = brushColor;
      context.shadowBlur = 4;
    }

    const firstPoint = { x, y, time };
    setCurrentStroke([firstPoint]);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !contextRef.current || !canvasRef.current) return;

    let clientX: number;
    let clientY: number;

    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
      e.preventDefault();
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    const rect = canvasRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const time = Date.now();

    const context = contextRef.current;
    context.lineTo(x, y);
    context.stroke();

    const newPoint = { x, y, time };
    setCurrentStroke((prev) => [...prev, newPoint]);
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);

    if (contextRef.current) {
      contextRef.current.closePath();
      contextRef.current.shadowBlur = 0; // Reset blur
    }

    if (currentStroke.length > 0) {
      const updatedStrokes = [...strokes, currentStroke];
      // Save history for undo/redo
      setUndoStack((prev) => [...prev, strokes]);
      setRedoStack([]); // Clear redo
      setStrokes(updatedStrokes);
      setCurrentStroke([]);
      
      // Query API with updated strokes
      fetchPredictions(updatedStrokes);
    }
  };

  // Undo / Redo / Clear actions
  const handleUndo = () => {
    if (undoStack.length === 0) return;
    if (autoInsertTimeoutRef.current) clearTimeout(autoInsertTimeoutRef.current);
    
    const previousState = undoStack[undoStack.length - 1];
    setRedoStack((prev) => [...prev, strokes]);
    setStrokes(previousState);
    setUndoStack((prev) => prev.slice(0, -1));
    fetchPredictions(previousState);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    if (autoInsertTimeoutRef.current) clearTimeout(autoInsertTimeoutRef.current);
    
    const nextState = redoStack[redoStack.length - 1];
    setUndoStack((prev) => [...prev, strokes]);
    setStrokes(nextState);
    setRedoStack((prev) => prev.slice(0, -1));
    fetchPredictions(nextState);
  };

  const handleClear = () => {
    if (autoInsertTimeoutRef.current) clearTimeout(autoInsertTimeoutRef.current);
    if (strokes.length === 0) return;
    
    setUndoStack((prev) => [...prev, strokes]);
    setRedoStack([]);
    setStrokes([]);
    setPredictions([]);
    
    const canvas = canvasRef.current;
    const context = contextRef.current;
    if (canvas && context) {
      context.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  // Handle choosing a prediction
  const handleSelectPrediction = (word: string) => {
    if (autoInsertTimeoutRef.current) clearTimeout(autoInsertTimeoutRef.current);
    onRecognizedText(word);
    
    // Clear canvas for next word
    setStrokes([]);
    setPredictions([]);
    const canvas = canvasRef.current;
    const context = contextRef.current;
    if (canvas && context) {
      context.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  // Manual actions
  const handleSpace = () => {
    onRecognizedText(' ');
    handleClear();
  };

  const handleBackspace = () => {
    onRecognizedText('BACKSPACE');
    handleClear();
  };

  const handleTextToSpeech = (textToSpeak: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(textToSpeak);
      utterance.lang = language;
      window.speechSynthesis.speak(utterance);
    }
  };

  return (
    <div className="canvas-container">
      {/* Canvas Header Control Panel */}
      <div className="canvas-header">
        <div className="brush-controls">
          <button
            className={`btn-icon ${!isEraser ? 'active' : ''}`}
            onClick={() => setIsEraser(false)}
            title="Pen Tool"
          >
            <PenTool size={18} />
          </button>
          
          <button
            className={`btn-icon ${isEraser ? 'active' : ''}`}
            onClick={() => setIsEraser(true)}
            title="Eraser Tool"
          >
            <Eraser size={18} />
          </button>

          {!isEraser && (
            <div className="color-palette">
              {['#22d3ee', '#a855f7', '#10b981', '#f59e0b', '#ef4444'].map((color) => (
                <button
                  key={color}
                  className={`color-dot ${brushColor === color ? 'selected' : ''}`}
                  style={{ backgroundColor: color }}
                  onClick={() => setBrushColor(color)}
                />
              ))}
            </div>
          )}

          <div className="brush-size-slider">
            <span className="slider-label">Size</span>
            <input
              type="range"
              min="2"
              max="20"
              value={brushWidth}
              onChange={(e) => setBrushWidth(parseInt(e.target.value))}
              className="size-slider"
            />
          </div>
        </div>

        <div className="system-controls">
          {/* Language selector */}
          <div className="language-selector">
            <Languages size={16} className="text-secondary" />
            <select
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value);
                handleClear();
              }}
              className="select-dropdown"
            >
              <option value="en">English</option>
              <option value="es">Spanish</option>
              <option value="fr">French</option>
              <option value="de">German</option>
              <option value="it">Italian</option>
              <option value="zh">Chinese</option>
              <option value="hi">Hindi</option>
            </select>
          </div>

          <div className="checkbox-control">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={autoInsert}
                onChange={(e) => setAutoInsert(e.target.checked)}
                className="checkbox-input"
              />
              Auto-Insert (1.2s)
            </label>
          </div>
        </div>
      </div>

      {/* Main Canvas Drawing Workspace */}
      <div className="canvas-wrapper">
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="drawing-canvas"
        />
        {strokes.length === 0 && (
          <div className="canvas-placeholder">
            <p>Draw letters or words here using mouse or touch</p>
            <span>Real-time handwriting recognition will appear below</span>
          </div>
        )}
      </div>

      {/* Predictions Bar */}
      <div className="predictions-bar">
        <div className="predictions-list">
          {predictions.length > 0 ? (
            predictions.map((word, index) => (
              <button
                key={index}
                className="prediction-chip"
                onClick={() => handleSelectPrediction(word)}
              >
                {word}
                {index === 0 && autoInsert && (
                  <span className="auto-indicator">Auto</span>
                )}
              </button>
            ))
          ) : (
            <div className="empty-predictions">Waiting for drawing...</div>
          )}
        </div>

        <div className="action-buttons">
          <button
            className="btn-action"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            title="Undo stroke"
          >
            <Undo2 size={16} />
          </button>
          
          <button
            className="btn-action"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            title="Redo stroke"
          >
            <Redo2 size={16} />
          </button>
          
          <button
            className="btn-action"
            onClick={handleClear}
            disabled={strokes.length === 0}
            title="Clear Canvas"
          >
            <Trash2 size={16} />
          </button>

          <div className="divider-v" />

          <button className="btn-word-action" onClick={handleSpace}>
            <Space size={16} />
            <span>Space</span>
          </button>
          
          <button className="btn-word-action alert-btn" onClick={handleBackspace}>
            <ArrowRight size={16} className="rotate-180" />
            <span>Backspace</span>
          </button>
        </div>
      </div>
    </div>
  );
};
