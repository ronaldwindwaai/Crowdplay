'use client';

import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { AppDispatch } from '../../store';
import { addToast } from '../../store/uiSlice';
import { api } from '../../lib/api';
import BottomNav from '../../components/BottomNav';
import { Trophy, Users, Zap, Crown, Medal, Award } from 'lucide-react';

const TIER_COLORS: Record<string, string> = {
  diamond: 'from-blue-400 to-purple-500',
  platinum: 'from-gray-300 to-gray-500',
  gold: 'from-yellow-400 to-amber-500',
  silver: 'from-gray-200 to-gray-400',
  bronze: 'from-orange-300 to-orange-500',
};

const TIER_ICONS: Record<string, typeof Trophy> = {
  diamond: Crown,
  platinum: Award,
  gold: Trophy,
  silver: Medal,
  bronze: Medal,
};

export default function LeaguesPage() {
  const dispatch = useDispatch<AppDispatch>();
  const [leagues, setLeagues] = useState<any[]>([]);
  const [myLeagues, setMyLeagues] = useState<any[]>([]);
  const [tab, setTab] = useState<'all' | 'my'>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLeagues();
  }, []);

  const loadLeagues = async () => {
    try {
      const [allRes, myRes] = await Promise.all([
        api.getLeagues(),
        api.getMyLeagues(),
      ]);
      setLeagues(allRes.leagues);
      setMyLeagues(myRes.leagues);
    } catch {
      // Handle error
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async (leagueId: string) => {
    try {
      await api.joinLeague(leagueId);
      dispatch(addToast({ message: 'Joined league!', type: 'success' }));
      loadLeagues();
    } catch (error: any) {
      dispatch(addToast({ message: error.message, type: 'error' }));
    }
  };

  const displayLeagues = tab === 'my' ? myLeagues : leagues;

  return (
    <div className="pb-20">
      <header className="sticky top-0 z-40 bg-white border-b border-gray-100 px-4 py-3">
        <h1 className="text-lg font-semibold">Leagues</h1>
      </header>

      {/* Tabs */}
      <div className="flex gap-2 p-4">
        <button
          onClick={() => setTab('all')}
          className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-all ${
            tab === 'all' ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-600'
          }`}
        >
          All Leagues
        </button>
        <button
          onClick={() => setTab('my')}
          className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-all ${
            tab === 'my' ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-600'
          }`}
        >
          My Leagues
        </button>
      </div>

      {/* Leagues list */}
      <div className="px-4 space-y-3">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" />
          </div>
        ) : displayLeagues.length === 0 ? (
          <div className="text-center py-12">
            <Trophy size={48} className="mx-auto text-gray-300 mb-3" />
            <p className="text-gray-500">
              {tab === 'my' ? "You haven't joined any leagues yet" : 'No leagues available'}
            </p>
          </div>
        ) : (
          displayLeagues.map((league) => {
            const TierIcon = TIER_ICONS[league.tier] || Trophy;
            const isJoined = myLeagues.some((l) => l.id === league.id);

            return (
              <div key={league.id} className="bg-white rounded-xl border border-gray-100 overflow-hidden">
                <div className={`h-2 bg-gradient-to-r ${TIER_COLORS[league.tier] || TIER_COLORS.bronze}`} />
                <div className="p-4">
                  <div className="flex items-start gap-3">
                    <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${TIER_COLORS[league.tier] || TIER_COLORS.bronze} flex items-center justify-center`}>
                      <TierIcon size={24} className="text-white" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900">{league.name}</h3>
                      <p className="text-xs text-gray-500 mt-0.5">{league.description}</p>
                      <div className="flex items-center gap-3 mt-2 text-xs text-gray-400">
                        <span className="flex items-center gap-1">
                          <Users size={12} />
                          {league.members_count}/{league.max_members}
                        </span>
                        <span className="flex items-center gap-1">
                          <Zap size={12} />
                          {league.xp_multiplier}x XP
                        </span>
                        <span className="capitalize text-gray-500 font-medium">{league.tier}</span>
                      </div>
                    </div>
                    {!isJoined && tab === 'all' && (
                      <button
                        onClick={() => handleJoin(league.id)}
                        className="px-4 py-2 bg-primary-600 text-white text-xs font-semibold rounded-lg"
                      >
                        Join
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <BottomNav active="leagues" />
    </div>
  );
}
