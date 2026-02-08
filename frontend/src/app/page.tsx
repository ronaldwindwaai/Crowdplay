'use client';

import { useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { RootState, AppDispatch } from '../store';
import { fetchMe } from '../store/authSlice';
import { fetchFeed, setFilter } from '../store/predictionsSlice';
import { api } from '../lib/api';
import BottomNav from '../components/BottomNav';
import PredictionCard from '../components/PredictionCard';
import Header from '../components/Header';
import AuthScreen from '../components/AuthScreen';
import { TrendingUp, Globe, Lock, User, Users } from 'lucide-react';

const FILTERS = [
  { key: 'trending', label: 'Trending', icon: TrendingUp },
  { key: 'public', label: 'Public', icon: Globe },
  { key: 'following', label: 'Following', icon: Users },
  { key: 'my', label: 'My', icon: User },
] as const;

const CATEGORIES = [
  'All', 'Sports', 'Politics', 'Entertainment', 'Technology', 'Business', 'General',
];

export default function HomePage() {
  const dispatch = useDispatch<AppDispatch>();
  const { isAuthenticated, user, loading: authLoading } = useSelector((s: RootState) => s.auth);
  const { items: predictions, filter, loading, hasMore } = useSelector((s: RootState) => s.predictions);
  const [selectedCategory, setSelectedCategory] = useState('All');

  useEffect(() => {
    const token = api.getToken();
    if (token) {
      dispatch(fetchMe());
    }
  }, [dispatch]);

  useEffect(() => {
    if (isAuthenticated) {
      dispatch(fetchFeed({ filter, category: selectedCategory === 'All' ? undefined : selectedCategory, reset: true }));
    }
  }, [dispatch, isAuthenticated, filter, selectedCategory]);

  if (!isAuthenticated && !authLoading) {
    return <AuthScreen />;
  }

  const loadMore = () => {
    if (hasMore && !loading) {
      dispatch(fetchFeed({ page: (predictions.length / 20) + 1 }));
    }
  };

  return (
    <div className="pb-20">
      <Header user={user} />

      {/* Filter tabs */}
      <div className="flex gap-2 px-4 py-3 overflow-x-auto scrollbar-hide">
        {FILTERS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => dispatch(setFilter(key as any))}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all ${
              filter === key
                ? 'bg-primary-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            <Icon size={14} />
            {label}
          </button>
        ))}
      </div>

      {/* Category chips */}
      <div className="flex gap-2 px-4 pb-3 overflow-x-auto scrollbar-hide">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
              selectedCategory === cat
                ? 'bg-accent-500 text-white'
                : 'bg-gray-50 text-gray-500 hover:bg-gray-100'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Predictions feed */}
      <div className="px-4 space-y-4">
        {predictions.map((prediction) => (
          <PredictionCard key={prediction.id} prediction={prediction} />
        ))}

        {loading && (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" />
          </div>
        )}

        {!loading && predictions.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500 text-lg">No predictions yet</p>
            <p className="text-gray-400 text-sm mt-1">Be the first to create one!</p>
          </div>
        )}

        {hasMore && !loading && predictions.length > 0 && (
          <button onClick={loadMore} className="w-full py-3 text-primary-600 font-medium text-sm">
            Load more
          </button>
        )}
      </div>

      <BottomNav active="home" />
    </div>
  );
}
