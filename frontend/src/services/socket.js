import { io } from 'socket.io-client';

const getSocketBaseUrl = () => {
  const rawUrl = import.meta.env.VITE_WS_URL || import.meta.env.VITE_API_URL || 'http://localhost:5000';
  return rawUrl.replace(/\/api\/?$/, '');
};

export const createSocket = (token) => {
  return io(getSocketBaseUrl(), {
    auth: { token },
    transports: ['websocket', 'polling']
  });
};
