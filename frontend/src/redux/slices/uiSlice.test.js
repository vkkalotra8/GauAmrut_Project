import { describe, it, expect, beforeEach } from 'vitest';
import uiReducer, {
  toggleSidebar,
  setSidebarOpen,
  setTheme
} from '../../redux/slices/uiSlice';

describe('uiSlice', () => {
  let initialState;

  beforeEach(() => {
    localStorage.clear();
    
    initialState = {
      sidebarOpen: true,
      theme: 'light',
      notifications: [],
      loading: false
    };
  });

  describe('initial state', () => {
    it('should return the initial state', () => {
      const state = uiReducer(undefined, { type: 'unknown' });
      expect(state.sidebarOpen).toBe(true);
      expect(state.theme).toBe('light');
      expect(state.notifications).toEqual([]);
      expect(state.loading).toBe(false);
    });
  });

  describe('toggleSidebar', () => {
    it('should toggle sidebar from open to closed', () => {
      const state = uiReducer(initialState, toggleSidebar());
      expect(state.sidebarOpen).toBe(false);
    });

    it('should toggle sidebar from closed to open', () => {
      const closedState = { ...initialState, sidebarOpen: false };
      const state = uiReducer(closedState, toggleSidebar());
      expect(state.sidebarOpen).toBe(true);
    });
  });

  describe('setSidebarOpen', () => {
    it('should close the sidebar', () => {
      const state = uiReducer(initialState, setSidebarOpen(false));
      expect(state.sidebarOpen).toBe(false);
    });

    it('should open the sidebar', () => {
      const closedState = { ...initialState, sidebarOpen: false };
      const state = uiReducer(closedState, setSidebarOpen(true));
      expect(state.sidebarOpen).toBe(true);
    });

    it('should keep sidebar closed if already closed', () => {
      const closedState = { ...initialState, sidebarOpen: false };
      const state = uiReducer(closedState, setSidebarOpen(false));
      expect(state.sidebarOpen).toBe(false);
    });

    it('should keep sidebar open if already open', () => {
      const state = uiReducer(initialState, setSidebarOpen(true));
      expect(state.sidebarOpen).toBe(true);
    });
  });

  describe('setTheme', () => {
    it('should set theme to dark', () => {
      const state = uiReducer(initialState, setTheme('dark'));
      expect(state.theme).toBe('dark');
      expect(localStorage.getItem('theme')).toBe('dark');
    });

    it('should set theme to light', () => {
      const darkState = { ...initialState, theme: 'dark' };
      const state = uiReducer(darkState, setTheme('light'));
      expect(state.theme).toBe('light');
      expect(localStorage.getItem('theme')).toBe('light');
    });
  });
});
