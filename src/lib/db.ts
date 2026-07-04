import fs from 'fs';
import path from 'path';
import mongoose, { Schema, Document } from 'mongoose';
import { Note, NoteInput } from './types';

// MongoDB setup
const MONGODB_URI = process.env.MONGODB_URI;

export interface INote extends Document {
  title: string;
  content: string;
  canvasStrokes?: string;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

const NoteSchema = new Schema<INote>(
  {
    title: { type: String, default: 'Untitled Note' },
    content: { type: String, required: true },
    canvasStrokes: { type: String },
    tags: [{ type: String }],
  },
  { timestamps: true }
);

const NoteModel = mongoose.models.Note || mongoose.model<INote>('Note', NoteSchema);

// Fallback JSON setup
const FALLBACK_DB_PATH = path.join(process.cwd(), 'src/data/db_fallback.json');

function ensureDirectoryExistence(filePath: string) {
  const dirname = path.dirname(filePath);
  if (fs.existsSync(dirname)) {
    return true;
  }
  ensureDirectoryExistence(dirname);
  fs.mkdirSync(dirname);
}

function readFallbackDb(): Note[] {
  try {
    ensureDirectoryExistence(FALLBACK_DB_PATH);
    if (!fs.existsSync(FALLBACK_DB_PATH)) {
      fs.writeFileSync(FALLBACK_DB_PATH, JSON.stringify([]));
      return [];
    }
    const data = fs.readFileSync(FALLBACK_DB_PATH, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading fallback DB:', error);
    return [];
  }
}

function writeFallbackDb(notes: Note[]): void {
  try {
    ensureDirectoryExistence(FALLBACK_DB_PATH);
    fs.writeFileSync(FALLBACK_DB_PATH, JSON.stringify(notes, null, 2));
  } catch (error) {
    console.error('Error writing fallback DB:', error);
  }
}

let isConnected = false;

export async function connectDb() {
  if (!MONGODB_URI) {
    return false;
  }

  if (isConnected) {
    return true;
  }

  try {
    const opts = {
      bufferCommands: false,
    };
    await mongoose.connect(MONGODB_URI, opts);
    isConnected = true;
    console.log('Successfully connected to MongoDB.');
    return true;
  } catch (error) {
    console.error('Failed to connect to MongoDB. Using local JSON database fallback.', error);
    return false;
  }
}

export async function getNotes(search?: string): Promise<Note[]> {
  const hasMongo = await connectDb();

  if (hasMongo) {
    let query = {};
    if (search) {
      const regex = new RegExp(search, 'i');
      query = {
        $or: [
          { title: regex },
          { content: regex },
          { tags: regex }
        ]
      };
    }
    const mongoNotes = await NoteModel.find(query).sort({ updatedAt: -1 }).lean();
    return mongoNotes.map((note: any) => ({
      _id: note._id.toString(),
      title: note.title,
      content: note.content,
      canvasStrokes: note.canvasStrokes,
      tags: note.tags,
      createdAt: note.createdAt.toISOString(),
      updatedAt: note.updatedAt.toISOString(),
    }));
  } else {
    let notes = readFallbackDb();
    if (search) {
      const lowerSearch = search.toLowerCase();
      notes = notes.filter(
        (note) =>
          note.title.toLowerCase().includes(lowerSearch) ||
          note.content.toLowerCase().includes(lowerSearch) ||
          note.tags.some(tag => tag.toLowerCase().includes(lowerSearch))
      );
    }
    return notes.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }
}

export async function getNoteById(id: string): Promise<Note | null> {
  const hasMongo = await connectDb();

  if (hasMongo) {
    try {
      const note = await NoteModel.findById(id).lean();
      if (!note) return null;
      return {
        _id: note._id.toString(),
        title: note.title,
        content: note.content,
        canvasStrokes: note.canvasStrokes,
        tags: note.tags,
        createdAt: note.createdAt.toISOString(),
        updatedAt: note.updatedAt.toISOString(),
      };
    } catch (e) {
      console.error(e);
      return null;
    }
  } else {
    const notes = readFallbackDb();
    const note = notes.find((n) => n._id === id);
    return note || null;
  }
}

export async function createNote(input: NoteInput): Promise<Note> {
  const hasMongo = await connectDb();

  if (hasMongo) {
    const newNote = new NoteModel({
      title: input.title || 'Untitled Note',
      content: input.content,
      canvasStrokes: input.canvasStrokes,
      tags: input.tags || [],
    });
    await newNote.save();
    return {
      _id: newNote._id.toString(),
      title: newNote.title,
      content: newNote.content,
      canvasStrokes: newNote.canvasStrokes,
      tags: newNote.tags,
      createdAt: newNote.createdAt.toISOString(),
      updatedAt: newNote.updatedAt.toISOString(),
    };
  } else {
    const notes = readFallbackDb();
    const now = new Date().toISOString();
    const newNote: Note = {
      _id: Math.random().toString(36).substring(2, 9),
      title: input.title || 'Untitled Note',
      content: input.content,
      canvasStrokes: input.canvasStrokes,
      tags: input.tags || [],
      createdAt: now,
      updatedAt: now,
    };
    notes.push(newNote);
    writeFallbackDb(notes);
    return newNote;
  }
}

export async function updateNote(id: string, input: NoteInput): Promise<Note | null> {
  const hasMongo = await connectDb();

  if (hasMongo) {
    try {
      const updated = await NoteModel.findByIdAndUpdate(
        id,
        {
          $set: {
            title: input.title,
            content: input.content,
            canvasStrokes: input.canvasStrokes,
            tags: input.tags,
          },
        },
        { new: true }
      ).lean();
      if (!updated) return null;
      return {
        _id: updated._id.toString(),
        title: updated.title,
        content: updated.content,
        canvasStrokes: updated.canvasStrokes,
        tags: updated.tags,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      };
    } catch (e) {
      console.error(e);
      return null;
    }
  } else {
    const notes = readFallbackDb();
    const noteIndex = notes.findIndex((n) => n._id === id);
    if (noteIndex === -1) return null;

    const now = new Date().toISOString();
    const updatedNote: Note = {
      ...notes[noteIndex],
      title: input.title !== undefined ? input.title : notes[noteIndex].title,
      content: input.content !== undefined ? input.content : notes[noteIndex].content,
      canvasStrokes: input.canvasStrokes !== undefined ? input.canvasStrokes : notes[noteIndex].canvasStrokes,
      tags: input.tags !== undefined ? input.tags : notes[noteIndex].tags,
      updatedAt: now,
    };

    notes[noteIndex] = updatedNote;
    writeFallbackDb(notes);
    return updatedNote;
  }
}

export async function deleteNote(id: string): Promise<boolean> {
  const hasMongo = await connectDb();

  if (hasMongo) {
    try {
      const result = await NoteModel.findByIdAndDelete(id);
      return !!result;
    } catch (e) {
      console.error(e);
      return false;
    }
  } else {
    const notes = readFallbackDb();
    const filteredNotes = notes.filter((n) => n._id !== id);
    if (filteredNotes.length === notes.length) return false;
    writeFallbackDb(filteredNotes);
    return true;
  }
}
