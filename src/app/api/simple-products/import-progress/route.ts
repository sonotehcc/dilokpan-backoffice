import { NextRequest } from "next/server";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";

const JWT_SECRET = process.env.JWT_SECRET || "YOUR_SECRET_KEY";

// Global progress store (in production, use Redis or similar)
const progressStore = new Map<string, {
  progress: number;
  message: string;
  completed: boolean;
  result?: any;
}>();

export function setProgress(sessionId: string, progress: number, message: string, completed = false, result?: any) {
  console.log(`Setting progress for ${sessionId}:`, { progress, message, completed });
  progressStore.set(sessionId, { progress, message, completed, result });
}

export function getProgress(sessionId: string) {
  return progressStore.get(sessionId);
}

export function clearProgress(sessionId: string) {
  progressStore.delete(sessionId);
}


export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get('sessionId');
  const token = searchParams.get('token');

  if (!sessionId) {
    return new Response("Session ID required", { status: 400 });
  }

  if (!token) {
    return new Response("Token required", { status: 400 });
  }

  // Verify token from query parameter
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    if (![Role.SUPER_ADMIN, Role.ADMIN].includes(decoded.role)) {
      return new Response("Forbidden", { status: 403 });
    }
  } catch (error) {
    return new Response("Invalid token", { status: 401 });
  }

  // Create Server-Sent Events stream
  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      let isClosed = false;
      
      const sendData = () => {
        if (isClosed) return;
        
        const progress = getProgress(sessionId);
        if (progress) {
          try {
            const data = `data: ${JSON.stringify(progress)}\n\n`;
            controller.enqueue(encoder.encode(data));
            
            if (progress.completed && !isClosed) {
              setTimeout(() => {
                if (!isClosed) {
                  isClosed = true;
                  controller.close();
                  clearProgress(sessionId);
                }
              }, 1000); // Give 1 second for final update
            }
          } catch (error) {
            if (!isClosed) {
              isClosed = true;
              controller.close();
            }
          }
        } else {
          // Send initial state if no progress yet
          try {
            const initialData = `data: ${JSON.stringify({ progress: 0, message: "เตรียมเริ่มต้น...", completed: false })}\n\n`;
            controller.enqueue(encoder.encode(initialData));
          } catch (error) {
            if (!isClosed) {
              isClosed = true;
              controller.close();
            }
          }
        }
      };

      // Send initial data
      sendData();

      // Set up interval to check for updates
      const interval = setInterval(() => {
        if (isClosed) {
          clearInterval(interval);
          return;
        }
        
        const progress = getProgress(sessionId);
        if (progress?.completed) {
          sendData();
          clearInterval(interval);
        } else {
          sendData();
        }
      }, 500); // Check every 500ms

      // Clean up on close
      request.signal.addEventListener('abort', () => {
        if (!isClosed) {
          isClosed = true;
          clearInterval(interval);
          try {
            controller.close();
          } catch (error) {
            // Controller already closed
          }
        }
      });
    }
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    },
  });
}