import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { api } from '../lib/api';
import { Prediction } from '../types';

interface PredictionsState {
  items: Prediction[];
  filter: 'trending' | 'public' | 'private' | 'my' | 'following';
  category: string | null;
  page: number;
  hasMore: boolean;
  loading: boolean;
  error: string | null;
}

const initialState: PredictionsState = {
  items: [],
  filter: 'trending',
  category: null,
  page: 1,
  hasMore: true,
  loading: false,
  error: null,
};

export const fetchFeed = createAsyncThunk(
  'predictions/fetchFeed',
  async (params: { filter?: string; page?: number; category?: string; reset?: boolean }, { getState }) => {
    const state = (getState() as any).predictions;
    const filter = params.filter || state.filter;
    const page = params.page || 1;
    const category = params.category || state.category;

    const result = await api.getFeed(filter, page, category || undefined);
    return { ...result, page, reset: params.reset };
  }
);

const predictionsSlice = createSlice({
  name: 'predictions',
  initialState,
  reducers: {
    setFilter(state, action: PayloadAction<PredictionsState['filter']>) {
      state.filter = action.payload;
      state.items = [];
      state.page = 1;
      state.hasMore = true;
    },
    setCategory(state, action: PayloadAction<string | null>) {
      state.category = action.payload;
      state.items = [];
      state.page = 1;
      state.hasMore = true;
    },
    updatePredictionVotes(state, action: PayloadAction<{ predictionId: string; options: any[] }>) {
      const pred = state.items.find((p) => p.id === action.payload.predictionId);
      if (pred) {
        pred.options = action.payload.options;
        pred.participants_count += 1;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchFeed.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchFeed.fulfilled, (state, action) => {
        state.loading = false;
        if (action.payload.reset || action.payload.page === 1) {
          state.items = action.payload.predictions;
        } else {
          state.items = [...state.items, ...action.payload.predictions];
        }
        state.hasMore = action.payload.hasMore;
        state.page = action.payload.page;
      })
      .addCase(fetchFeed.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to load predictions';
      });
  },
});

export const { setFilter, setCategory, updatePredictionVotes } = predictionsSlice.actions;
export default predictionsSlice.reducer;
