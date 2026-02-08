import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface UIState {
  showNotifications: boolean;
  showShare: string | null; // prediction ID
  toasts: Array<{ id: string; message: string; type: 'success' | 'error' | 'info' }>;
}

const initialState: UIState = {
  showNotifications: false,
  showShare: null,
  toasts: [],
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleNotifications(state) {
      state.showNotifications = !state.showNotifications;
    },
    setShowShare(state, action: PayloadAction<string | null>) {
      state.showShare = action.payload;
    },
    addToast(state, action: PayloadAction<{ message: string; type: 'success' | 'error' | 'info' }>) {
      state.toasts.push({
        id: Date.now().toString(),
        ...action.payload,
      });
    },
    removeToast(state, action: PayloadAction<string>) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
  },
});

export const { toggleNotifications, setShowShare, addToast, removeToast } = uiSlice.actions;
export default uiSlice.reducer;
