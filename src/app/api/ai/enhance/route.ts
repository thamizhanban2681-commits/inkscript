import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const { text, action } = await req.json();

    if (!text) {
      return NextResponse.json({ success: false, error: 'Text is required' }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      // High-quality local rule-based enhancement fallback
      let enhancedText = text.trim();
      
      // Capitalize first letter of sentences
      enhancedText = enhancedText.replace(/(^\s*|[.!?]\s+)([a-z])/g, (match: string, separator: string, char: string) => {
        return separator + char.toUpperCase();
      });

      // Simple common handwriting/OCR spelling corrections
      const corrections: { [key: string]: string } = {
        "teh": "the",
        "recieve": "receive",
        "alot": "a lot",
        "untill": "until",
        "seperate": "separate",
        "definately": "definitely",
        "i": "I",
      };

      Object.entries(corrections).forEach(([word, replacement]) => {
        const regex = new RegExp(`\\b${word}\\b`, 'gi');
        enhancedText = enhancedText.replace(regex, replacement);
      });

      return NextResponse.json({
        success: true,
        data: enhancedText,
        method: 'local-rules',
        message: 'Polished using local text rules. Set GEMINI_API_KEY in .env.local to enable full Gemini AI enhancement!'
      });
    }

    // Call Gemini API directly via fetch
    let prompt = `Fix any spelling, grammar, or capitalization errors in the following transcribed text. Maintain the original meaning, format it neatly, and correct any obvious word breaks. Return ONLY the polished text. Do not include any intro, outro, or explanations.\n\nText:\n${text}`;
    
    if (action === 'summarize') {
      prompt = `Summarize the following text in a concise format with bullet points if helpful. Return ONLY the summary. Do not include introductory remarks.\n\nText:\n${text}`;
    } else if (action === 'todo') {
      prompt = `Convert the following handwritten notes into a structured checklist / to-do list. Group items logically. Return ONLY the markdown checklist. Do not include introductory remarks.\n\nText:\n${text}`;
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: prompt,
                },
              ],
            },
          ],
        }),
      }
    );

    if (!response.ok) {
      const errData = await response.json();
      throw new Error(errData.error?.message || 'Failed calling Gemini API');
    }

    const data = await response.json();
    const generatedText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    
    return NextResponse.json({
      success: true,
      data: generatedText.trim(),
      method: 'gemini-ai'
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
