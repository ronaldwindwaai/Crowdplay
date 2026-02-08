'use client';

import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import BottomNav from '../../components/BottomNav';
import PredictionCard from '../../components/PredictionCard';
import { Search, TrendingUp, Users } from 'lucide-react';

export default function ExplorePage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<'trending' | 'leaderboard'>('trending');

  useEffect(() => {
    loadLeaderboard();
  }, []);

  const loadLeaderboard = async () => {
    try {
      const res = await api.getLeaderboard();
      setLeaderboard(res.users);
    } catch {
      // Handle error
    }
  };

  const handleSearch = async () => {
    if (searchQuery.length < 2) return;
    setLoading(true);
    try {
      const res = await api.searchPredictions(searchQuery);
      setResults(res.predictions);
    } catch {
      // Handle error
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pb-20">
      <header className="sticky top-0 z-40 bg-white border-b border-gray-100 px-4 py-3">
        <div className="relative">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search predictions..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            className="w-full pl-10 pr-4 py-2.5 bg-gray-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>
      </header>

      {/* Tabs */}
      <div className="flex gap-2 p-4">
        <button
          onClick={() => setTab('trending')}
          className={`flex items-center gap-1.5 flex-1 py-2.5 rounded-xl text-sm font-medium transition-all ${
            tab === 'trending' ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-600'
          }`}
        >
          <TrendingUp size={14} /> Trending
        </button>
        <button
          onClick={() => setTab('leaderboard')}
          className={`flex items-center gap-1.5 flex-1 py-2.5 rounded-xl text-sm font-medium transition-all ${
            tab === 'leaderboard' ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-600'
          }`}
        >
          <Users size={14} /> Leaderboard
        </button>
      </div>

      {/* Search results */}
      {searchQuery && results.length > 0 && (
        <div className="px-4 space-y-4 mb-6">
          <h3 className="text-sm font-semibold text-gray-700">Search Results</h3>
          {results.map((pred) => (
            <PredictionCard key={pred.id} prediction={pred} />
          ))}
        </div>
      )}

      {/* Leaderboard */}
      {tab === 'leaderboard' && (
        <div className="px-4">
          <div className="space-y-2">
            {leaderboard.map((user, index) => (
              <div
                key={user.id}
                className={`flex items-center gap-3 p-3 rounded-xl ${
                  index < 3 ? 'bg-gradient-to-r from-accent-50 to-white border border-accent-200' : 'bg-white border border-gray-100'
                }`}
              >
                <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                  index === 0 ? 'bg-yellow-400 text-white' :
                  index === 1 ? 'bg-gray-300 text-white' :
                  index === 2 ? 'bg-orange-400 text-white' :
                  'bg-gray-100 text-gray-600'
                }`}>
                  {index + 1}
                </span>
                <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center">
                  <span className="text-sm font-bold text-primary-600">
                    {user.display_name?.[0]?.toUpperCase() || '?'}
                  </span>
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-900">{user.display_name}</p>
                  <p className="text-xs text-gray-500">Level {user.level}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-primary-600">{user.xp} XP</p>
                  <p className="text-xs text-gray-400">{user.current_streak}🔥</p>
                </div>
              </div>
            ))}
            {leaderboard.length === 0 && (
              <p className="text-center text-gray-400 py-8">No users yet</p>
            )}
          </div>
        </div>
      )}

      {tab === 'trending' && !searchQuery && (
        <div className="px-4 text-center py-12">
          <TrendingUp size={48} className="mx-auto text-gray-300 mb-3" />
          <p className="text-gray-500">Search for predictions or browse trending topics</p>
        </div>
      )}

      <BottomNav active="explore" />
    </div>
  );
}
