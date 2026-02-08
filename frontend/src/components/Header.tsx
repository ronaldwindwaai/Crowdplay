'use client';

import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState, AppDispatch } from '../store';
import { toggleNotifications } from '../store/uiSlice';
import { Bell, Search, Flame, Zap } from 'lucide-react';

interface HeaderProps {
  user: any;
}

export default function Header({ user }: HeaderProps) {
  const dispatch = useDispatch<AppDispatch>();
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-gray-100">
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold bg-gradient-to-r from-primary-600 to-accent-500 bg-clip-text text-transparent">
            CrowdPlay
          </h1>
        </div>

        <div className="flex items-center gap-3">
          {/* Streak indicator */}
          {user?.current_streak > 0 && (
            <div className="flex items-center gap-1 bg-accent-50 px-2.5 py-1 rounded-full">
              <Flame size={14} className="text-accent-500" />
              <span className="text-xs font-bold text-accent-600">{user.current_streak}</span>
            </div>
          )}

          {/* XP indicator */}
          <div className="flex items-center gap-1 bg-primary-50 px-2.5 py-1 rounded-full">
            <Zap size={14} className="text-primary-500" />
            <span className="text-xs font-bold text-primary-600">{user?.xp || 0}</span>
          </div>

          {/* Search */}
          <button
            onClick={() => setSearchOpen(!searchOpen)}
            className="p-2 text-gray-500 hover:text-gray-700 transition-colors"
          >
            <Search size={20} />
          </button>

          {/* Notifications */}
          <button
            onClick={() => dispatch(toggleNotifications())}
            className="p-2 text-gray-500 hover:text-gray-700 transition-colors relative"
          >
            <Bell size={20} />
            <span className="absolute top-1 right-1 w-2 h-2 bg-danger rounded-full" />
          </button>
        </div>
      </div>

      {/* Search bar */}
      {searchOpen && (
        <div className="px-4 pb-3">
          <input
            type="text"
            placeholder="Search predictions..."
            className="w-full px-4 py-2.5 bg-gray-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            autoFocus
          />
        </div>
      )}
    </header>
  );
}
