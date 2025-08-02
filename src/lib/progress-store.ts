// Global progress store (in production, use Redis or similar)
const progressStore = new Map<string, {
  progress: number;
  message: string;
  completed: boolean;
  result?: any;
}>();

export function setProgress(sessionId: string, progress: number, message: string, completed = false, result?: any) {
  progressStore.set(sessionId, { progress, message, completed, result });
}

export function getProgress(sessionId: string) {
  return progressStore.get(sessionId);
}

export function clearProgress(sessionId: string) {
  progressStore.delete(sessionId);
}