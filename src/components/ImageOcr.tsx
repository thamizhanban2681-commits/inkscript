'use client';

import React, { useState, useRef } from 'react';
import Tesseract from 'tesseract.js';
import { Upload, FileText, Image as ImageIcon, CheckCircle, RefreshCw, X } from 'lucide-react';

interface ImageOcrProps {
  onOcrComplete: (text: string) => void;
}

export const ImageOcr: React.FC<ImageOcrProps> = ({ onOcrComplete }) => {
  const [image, setImage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Handle Drag Over
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  // Process File URL
  const processFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('Please upload an image file (PNG, JPG, JPEG)');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        setImage(event.target.result as string);
      }
    };
    reader.readAsDataURL(file);
  };

  // Handle Drop
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  // Handle File Input Change
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  // Trigger File Input Click
  const onButtonClick = () => {
    fileInputRef.current?.click();
  };

  // Cancel selected image
  const handleCancel = () => {
    setImage(null);
    setStatus('');
    setProgress(0);
  };

  // Run Tesseract OCR on selected image
  const handleRunOcr = async () => {
    if (!image) return;

    setIsProcessing(true);
    setProgress(0);
    setStatus('Initializing OCR engine...');

    try {
      const result = await Tesseract.recognize(
        image,
        'eng',
        {
          logger: (m) => {
            if (m.status === 'recognizing text') {
              setProgress(Math.round(m.progress * 100));
              setStatus(`Extracting text: ${Math.round(m.progress * 100)}%`);
            } else {
              // Convert kebab-case or snake_case status to readable text
              const formattedStatus = m.status
                .replace(/_/g, ' ')
                .replace(/\b\w/g, (c) => c.toUpperCase());
              setStatus(formattedStatus);
            }
          },
        }
      );

      const recognizedText = result.data.text;
      
      if (recognizedText && recognizedText.trim()) {
        onOcrComplete(recognizedText);
        setStatus('Success! Text extracted.');
      } else {
        setStatus('OCR complete, but no text could be recognized.');
      }
      setIsProcessing(false);
    } catch (error: any) {
      console.error('OCR Error:', error);
      setStatus(`Error occurred: ${error.message || 'Unknown error'}`);
      setIsProcessing(false);
    }
  };

  return (
    <div className="ocr-container">
      {!image ? (
        // Upload / Drop zone
        <div
          className={`upload-zone ${dragActive ? 'drag-active' : ''}`}
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          onClick={onButtonClick}
        >
          <input
            ref={fileInputRef}
            type="file"
            className="hidden-file-input"
            accept="image/*"
            onChange={handleChange}
          />
          <div className="upload-content">
            <div className="upload-icon-circle">
              <Upload className="upload-icon" size={24} />
            </div>
            <h3>Upload Handwritten Document</h3>
            <p>Drag and drop your image here, or click to browse</p>
            <span className="file-formats">Supports PNG, JPG, JPEG, WEBP</span>
          </div>
        </div>
      ) : (
        // Preview zone
        <div className="preview-zone">
          <button className="btn-close-preview" onClick={handleCancel} disabled={isProcessing}>
            <X size={16} />
          </button>
          
          <div className="preview-layout">
            <div className="image-preview-wrapper">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image} alt="Handwriting Source Preview" className="image-preview" />
            </div>
            
            <div className="ocr-controls">
              <div className="ocr-status-card">
                <div className="status-header">
                  <ImageIcon size={18} className="text-secondary" />
                  <h4>Image Selected</h4>
                </div>
                
                {isProcessing ? (
                  <div className="ocr-progress-container">
                    <div className="progress-bar-wrapper">
                      <div className="progress-bar-fill" style={{ width: `${progress}%` }} />
                    </div>
                    <div className="progress-details">
                      <span className="status-text">{status}</span>
                      <span className="percent-text">{progress}%</span>
                    </div>
                  </div>
                ) : (
                  <p className="ready-text">
                    Ready to scan. Click &quot;Extract Text&quot; to run optical character recognition.
                  </p>
                )}

                {status && !isProcessing && (
                  <div className="status-alert">
                    <CheckCircle size={14} className="text-success" />
                    <span>{status}</span>
                  </div>
                )}
              </div>

              <div className="ocr-actions">
                <button
                  className="btn-primary flex-center gap-sm"
                  onClick={handleRunOcr}
                  disabled={isProcessing}
                >
                  {isProcessing ? (
                    <>
                      <RefreshCw className="animate-spin" size={16} />
                      <span>Scanning...</span>
                    </>
                  ) : (
                    <>
                      <FileText size={16} />
                      <span>Extract Text</span>
                    </>
                  )}
                </button>
                
                <button
                  className="btn-secondary"
                  onClick={handleCancel}
                  disabled={isProcessing}
                >
                  Select Another
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
