import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  sidebarOpen: true,
  theme: localStorage.getItem('theme') || 'light',
  notifications: [],
  loading: false,
  realtimeEvents: []
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleSidebar: (state) => {
      state.sidebarOpen = !state.sidebarOpen;
    },

    setSidebarOpen: (state, action) => {
      state.sidebarOpen = action.payload;
    },

    setTheme: (state, action) => {
      state.theme = action.payload;
      localStorage.setItem('theme', action.payload);
    },

    addNotification: (state, action) => {
      const notification = {
        id: Date.now(),
        ...action.payload
      };
      state.notifications.push(notification);
    },

    setNotifications: (state, action) => {
      state.notifications = action.payload;
    },

    removeNotification: (state, action) => {
      state.notifications = state.notifications.filter((n) => n.id !== action.payload);
    },

    clearNotifications: (state) => {
      state.notifications = [];
    },

    markNotificationRead: (state, action) => {
      const notification = state.notifications.find((n) => n.id === action.payload);
      if (notification) {
        notification.is_read = true;
      }
    },

    markAllNotificationsRead: (state) => {
      state.notifications = state.notifications.map((notification) => ({
        ...notification,
        is_read: true
      }));
    },

    addRealtimeEvent: (state, action) => {
      state.realtimeEvents.unshift(action.payload);
      if (state.realtimeEvents.length > 50) {
        state.realtimeEvents.pop();
      }
    },

    setLoading: (state, action) => {
      state.loading = action.payload;
    }
  }
});

export const {
  toggleSidebar,
  setSidebarOpen,
  setTheme,
  addNotification,
  setNotifications,
  removeNotification,
  clearNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  addRealtimeEvent,
  setLoading
} = uiSlice.actions;

export default uiSlice.reducer;
