'use client';

import { useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { RootState, AppDispatch } from '../../store';
import { logout } from '../../store/authSlice';
import { api } from '../../lib/api';
import BottomNav from '../../components/BottomNav';
import {
  Zap, Flame, Target, Trophy, Star, Settings,
  ChevronRight, LogOut, Award, History,
} from 'lucide-react';

export default function ProfilePage() {
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useSelector((s: RootState) => s.auth);
  const [challenges, setChallenges] = useState<any[]>([]);
  const [history, setHistory] = useState<any>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [challengeRes, historyRes] = await Promise.all([
        api.getDailyChallenges(),
        api.getHistory(1),
      ]);
      setChallenges(challengeRes.challenges);
      setHistory(historyRes);
    } catch {
      // Silently handle errors
    }
  };

  if (!user) return null;

  const xpForNextLevel = (user.level + 1) * (user.level + 1) * 100;
  const xpProgress = (user.xp / xpForNextLevel) * 100;

  return (
    <div className="pb-20">
      {/* Profile header */}
      <div className="bg-gradient-to-br from-primary-600 to-primary-800 text-white p-6 pb-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-lg font-semibold">Profile</h1>
          <button className="p-2 hover:bg-white/10 rounded-lg transition-colors">
            <Settings size={20} />
          </button>
        </div>

        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center text-2xl font-bold">
            {user.display_name[0].toUpperCase()}
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-bold">{user.display_name}</h2>
            <p className="text-white/70 text-sm">Level {user.level}</p>
          </div>
        </div>

        {/* XP Progress bar */}
        <div className="mt-4">
          <div className="flex justify-between text-xs text-white/70 mb-1">
            <span>{user.xp} XP</span>
            <span>{xpForNextLevel} XP to Level {user.level + 1}</span>
          </div>
          <div className="h-2 bg-white/20 rounded-full overflow-hidden">
            <div
              className="h-full bg-accent-500 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(xpProgress, 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-4 gap-2 px-4 -mt-4">
        {[
          { icon: Zap, value: user.xp, label: 'XP' },
          { icon: Flame, value: user.current_streak, label: 'Streak' },
          { icon: Target, value: `${history?.accuracy?.overall || 0}%`, label: 'Accuracy' },
          { icon: Trophy, value: user.predictions_count, label: 'Predictions' },
        ].map(({ icon: Icon, value, label }) => (
          <div key={label} className="bg-white rounded-xl shadow-sm p-3 text-center">
            <Icon size={18} className="mx-auto mb-1 text-primary-500" />
            <p className="text-lg font-bold text-gray-900">{value}</p>
            <p className="text-[10px] text-gray-500">{label}</p>
          </div>
        ))}
      </div>

      {/* Daily Challenges */}
      <div className="px-4 mt-6">
        <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
          <Star size={16} className="text-accent-500" />
          Daily Challenges
        </h3>
        <div className="space-y-2">
          {challenges.map((challenge) => (
            <div key={challenge.id} className="bg-white rounded-xl border border-gray-100 p-3">
              <div className="flex justify-between items-center mb-2">
                <p className="text-sm font-medium text-gray-800">{challenge.description}</p>
                <span className="text-xs font-bold text-primary-600">+{challenge.xp_reward} XP</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      challenge.completed ? 'bg-success' : 'bg-primary-500'
                    }`}
                    style={{ width: `${Math.min((challenge.progress / challenge.target) * 100, 100)}%` }}
                  />
                </div>
                <span className="text-xs text-gray-500">
                  {challenge.progress}/{challenge.target}
                </span>
              </div>
            </div>
          ))}
          {challenges.length === 0 && (
            <p className="text-sm text-gray-400 text-center py-4">Loading challenges...</p>
          )}
        </div>
      </div>

      {/* Badges */}
      {user.badges && user.badges.length > 0 && (
        <div className="px-4 mt-6">
          <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
            <Award size={16} className="text-accent-500" />
            Badges ({user.badges.length})
          </h3>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {user.badges.map((badge: any) => (
              <div key={badge.id} className="flex-shrink-0 w-20 text-center">
                <div className="w-14 h-14 mx-auto bg-accent-50 rounded-full flex items-center justify-center mb-1">
                  <span className="text-xl">🏆</span>
                </div>
                <p className="text-[10px] font-medium text-gray-600">{badge.name}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Menu items */}
      <div className="px-4 mt-6 space-y-2">
        {[
          { icon: History, label: 'Prediction History', href: '/history' },
          { icon: Trophy, label: 'My Leagues', href: '/leagues' },
          { icon: Award, label: 'All Badges', href: '/badges' },
          { icon: Settings, label: 'Settings', href: '/settings' },
        ].map(({ icon: Icon, label }) => (
          <button
            key={label}
            className="w-full flex items-center gap-3 p-3 bg-white rounded-xl border border-gray-100 hover:bg-gray-50 transition-colors"
          >
            <Icon size={18} className="text-gray-500" />
            <span className="text-sm font-medium text-gray-700 flex-1 text-left">{label}</span>
            <ChevronRight size={16} className="text-gray-400" />
          </button>
        ))}

        <button
          onClick={() => dispatch(logout())}
          className="w-full flex items-center gap-3 p-3 bg-white rounded-xl border border-red-100 hover:bg-red-50 transition-colors mt-4"
        >
          <LogOut size={18} className="text-danger" />
          <span className="text-sm font-medium text-danger">Sign Out</span>
        </button>
      </div>

      <BottomNav active="profile" />
    </div>
  );
}
