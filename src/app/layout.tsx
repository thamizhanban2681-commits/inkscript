import type { Metadata } from 'next';
import { Outfit, Inter } from 'next/font/google';
import './globals.css';

const outfit = Outfit({
  subsets: ['latin'],
  variable: '--font-outfit',
  weight: ['300', '400', '500', '600', '700'],
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  weight: ['400', '500', '600'],
});

export const metadata: Metadata = {
  title: 'InkScript AI - Full-Stack Handwriting Recognition & OCR Notes App',
  description: 'InkScript AI is a modern full-stack web application that allows you to draw on a canvas, upload handwriting images, transcribe them in real time, polish with Gemini AI, and save them directly to a MongoDB database.',
  keywords: ['handwriting recognition', 'OCR', 'Next.js', 'React', 'MongoDB', 'Tesseract.js', 'canvas drawing'],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${outfit.variable} ${inter.variable}`}>
      <body>{children}</body>
    </html>
  );
}
