import { io, Socket } from 'socket.io-client';
import { api } from './api';

const SOCKET_URL = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:5000';

let socket: Socket | null = null;

export function getSocket(): Socket | null {
  return socket;
}

export function connectSocket(): Socket {
  if (socket?.connected) return socket;

  const token = api.getToken();
  if (!token) {
    throw new Error('No auth token for WebSocket connection');
  }

  socket = io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
  });

  socket.on('connect', () => {
    console.log('WebSocket connected');
  });

  socket.on('disconnect', (reason) => {
    console.log('WebSocket disconnected:', reason);
  });

  socket.on('connect_error', (error) => {
    console.error('WebSocket connection error:', error.message);
  });

  // Heartbeat every 4 minutes
  setInterval(() => {
    if (socket?.connected) {
      socket.emit('heartbeat');
    }
  }, 4 * 60 * 1000);

  return socket;
}

export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function joinPredictionRoom(predictionId: string): void {
  socket?.emit('join:prediction', predictionId);
}

export function leavePredictionRoom(predictionId: string): void {
  socket?.emit('leave:prediction', predictionId);
}
