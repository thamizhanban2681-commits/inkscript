import { NextRequest, NextResponse } from 'next/server';
import { getNotes, createNote, connectDb } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search') || undefined;
    const notes = await getNotes(search);
    const hasMongo = await connectDb();
    return NextResponse.json({ 
      success: true, 
      data: notes, 
      database: hasMongo ? 'mongodb' : 'local-json' 
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.content) {
      return NextResponse.json({ success: false, error: 'Content is required' }, { status: 400 });
    }
    const newNote = await createNote(body);
    return NextResponse.json({ success: true, data: newNote });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
