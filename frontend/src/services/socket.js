import { io } from 'socket.io-client';

const getSocketBaseUrl = () => {
  const rawUrl = import.meta.env.VITE_WS_URL || import.meta.env.VITE_API_URL || 'http://localhost:5000';

  if (typeof window === 'undefined') {
    return rawUrl.replace(/\/api\/?$/, '');
  }

  const browserHost = window.location.hostname;
  const isLanAccess = browserHost && browserHost !== 'localhost' && browserHost !== '127.0.0.1';
  const normalizedUrl = rawUrl.replace(/\/api\/?$/, '');

  if (!isLanAccess) {
    return normalizedUrl;
  }

  try {
    const parsedUrl = new URL(normalizedUrl);
    if (parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1') {
      parsedUrl.hostname = browserHost;
      return parsedUrl.toString();
    }
  } catch (_error) {
    return normalizedUrl;
  }

  return normalizedUrl;
};

export const createSocket = (token) => {
  return io(getSocketBaseUrl(), {
    auth: { token },
    transports: ['websocket', 'polling']
  });
};
