import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from '../components/common/Toaster';
import { createSocket } from '../services/socket';
import { notificationsApi } from '../services/api';
import {
  addNotification,
  addRealtimeEvent,
  markAllNotificationsRead,
  setNotifications
} from '../redux/slices/uiSlice';

export function RealtimeProvider({ children }) {
  const dispatch = useDispatch();
  const { token, user, isAuthenticated } = useSelector((state) => state.auth);
  const socketRef = useRef(null);

  useEffect(() => {
    let isActive = true;

    const loadNotifications = async () => {
      if (!isAuthenticated) return;
      try {
        const response = await notificationsApi.list({ limit: 20 });
        const payload = response.data?.notifications || [];
        dispatch(setNotifications(payload));
      } catch (error) {
        // Silent failure for notifications fetch
      }
    };

    loadNotifications();

    if (!isAuthenticated || !token) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      return () => {
        isActive = false;
      };
    }

    const socket = createSocket(token);
    socketRef.current = socket;

    socket.on('notification:new', (notification) => {
      if (!isActive) return;
      dispatch(addNotification(notification));
      if (notification?.title) {
        toast(notification.title);
      }
    });

    socket.on('tracking:milk_record', (payload) => {
      dispatch(addRealtimeEvent({
        type: 'milk_record',
        payload,
        received_at: new Date().toISOString()
      }));
    });

    socket.on('tracking:payment', (payload) => {
      dispatch(addRealtimeEvent({
        type: 'payment',
        payload,
        received_at: new Date().toISOString()
      }));
    });

    socket.on('tracking:payment-request', (payload) => {
      if (!isActive || !payload) return;
      dispatch(addRealtimeEvent({
        type: 'payment_request',
        payload,
        received_at: new Date().toISOString()
      }));
      const role = user?.role;
      if (role === 'milkman' && payload.status === 'pending') {
        toast('Cash payment request from a customer');
      }
      if (role === 'customer' && payload.status === 'approved') {
        toast('Your cash payment was approved');
      }
      if (role === 'customer' && payload.status === 'rejected') {
        toast('Cash payment request was not approved');
      }
    });

    socket.on('tracking:order', (payload) => {
      dispatch(addRealtimeEvent({
        type: 'order',
        payload,
        received_at: new Date().toISOString()
      }));
    });

    socket.on('realtime:connected', () => {
      // Optional hook for connection status
    });

    return () => {
      isActive = false;
      socket.disconnect();
    };
  }, [dispatch, isAuthenticated, token, user?.id, user?.role]);

  useEffect(() => {
    if (!isAuthenticated) {
      dispatch(markAllNotificationsRead());
    }
  }, [dispatch, isAuthenticated]);

  return children;
}

export default RealtimeProvider;
