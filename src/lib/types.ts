export interface Note {
  _id: string;
  title: string;
  content: string;
  canvasStrokes?: string; // JSON string of canvas strokes
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface NoteInput {
  title?: string;
  content: string;
  canvasStrokes?: string;
  tags?: string[];
}
