import { NextRequest } from 'next/server';
import jwt from 'jsonwebtoken';
import { getProgress, clearProgress } from '@/lib/progress-store';

const JWT_SECRET = process.env.JWT_SECRET || 'YOUR_SECRET_KEY';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get('sessionId');
  const token = searchParams.get('token');

  if (!sessionId) return new Response('Session ID required', { status: 400 });
  if (!token) return new Response('Token required', { status: 400 });

  try {
    jwt.verify(token, JWT_SECRET);
  } catch {
    return new Response('Invalid token', { status: 401 });
  }

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      let isClosed = false;

      const sendData = () => {
        if (isClosed) return;
        const progress = getProgress(sessionId);
        const payload = progress || { progress: 0, message: 'เตรียมเริ่มต้น...', completed: false };
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
          if (payload.completed && !isClosed) {
            setTimeout(() => {
              if (!isClosed) {
                isClosed = true;
                controller.close();
                clearProgress(sessionId);
              }
            }, 1000);
          }
        } catch {
          if (!isClosed) { isClosed = true; controller.close(); }
        }
      };

      sendData();

      const interval = setInterval(() => {
        if (isClosed) { clearInterval(interval); return; }
        sendData();
        if (getProgress(sessionId)?.completed) clearInterval(interval);
      }, 500);

      request.signal.addEventListener('abort', () => {
        if (!isClosed) {
          isClosed = true;
          clearInterval(interval);
          try { controller.close(); } catch { /* already closed */ }
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
