'use client';

import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '../store';
import { updatePredictionVotes } from '../store/predictionsSlice';
import { addToast, setShowShare } from '../store/uiSlice';
import { api } from '../lib/api';
import { Prediction } from '../types';
import { MessageCircle, Share2, Users, Clock, Sparkles, Check } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface PredictionCardProps {
  prediction: Prediction;
}

export default function PredictionCard({ prediction }: PredictionCardProps) {
  const dispatch = useDispatch<AppDispatch>();
  const [votedOptionId, setVotedOptionId] = useState<string | null>(null);
  const [voting, setVoting] = useState(false);

  const handleVote = async (optionId: string) => {
    if (votedOptionId || voting) return;

    setVoting(true);
    try {
      const result = await api.vote(prediction.id, optionId);
      setVotedOptionId(optionId);

      dispatch(updatePredictionVotes({
        predictionId: prediction.id,
        options: result.voteCounts,
      }));

      dispatch(addToast({
        message: `+${result.xpEarned} XP earned!`,
        type: 'success',
      }));

      if (result.badgesUnlocked?.length > 0) {
        result.badgesUnlocked.forEach((badge: any) => {
          dispatch(addToast({
            message: `Badge unlocked: ${badge.name}!`,
            type: 'success',
          }));
        });
      }
    } catch (error: any) {
      dispatch(addToast({ message: error.message, type: 'error' }));
    } finally {
      setVoting(false);
    }
  };

  const totalVotes = prediction.options?.reduce((sum, o) => sum + (o.vote_count || 0), 0) || 0;
  const hasVoted = !!votedOptionId;

  return (
    <div className="prediction-card">
      {/* Header */}
      <div className="flex items-center gap-2 mb-3">
        <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center">
          <span className="text-xs font-bold text-primary-600">
            {prediction.creator_name?.[0]?.toUpperCase() || '?'}
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-900 truncate">{prediction.creator_name}</p>
          <p className="text-xs text-gray-400">
            {formatDistanceToNow(new Date(prediction.created_at), { addSuffix: true })}
          </p>
        </div>
        {prediction.ai_generated && (
          <span className="flex items-center gap-1 bg-purple-50 text-purple-600 px-2 py-0.5 rounded-full text-xs font-medium">
            <Sparkles size={10} />
            AI
          </span>
        )}
        <span className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full text-xs font-medium">
          {prediction.category}
        </span>
      </div>

      {/* Question */}
      <h3 className="text-base font-semibold text-gray-900 mb-3">{prediction.question}</h3>

      {/* Options */}
      <div className="space-y-2 mb-3">
        {prediction.options?.map((option) => {
          const isSelected = votedOptionId === option.id;
          const percentage = hasVoted ? option.vote_percentage : 0;

          return (
            <button
              key={option.id}
              onClick={() => handleVote(option.id)}
              disabled={hasVoted || voting}
              className={`vote-option w-full text-left ${isSelected ? 'selected' : ''}`}
            >
              <div className="vote-bar" style={{ width: `${percentage}%` }} />
              <div className="relative flex items-center justify-between">
                <span className="text-sm font-medium text-gray-800">{option.text}</span>
                <div className="flex items-center gap-2">
                  {hasVoted && (
                    <span className="text-sm font-bold text-primary-600">
                      {option.vote_percentage?.toFixed(1) || 0}%
                    </span>
                  )}
                  {isSelected && <Check size={16} className="text-primary-600" />}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between text-gray-400 text-xs">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1">
            <Users size={14} />
            {prediction.participants_count || totalVotes}
          </span>
          <span className="flex items-center gap-1">
            <MessageCircle size={14} />
            {prediction.comments_count || 0}
          </span>
          <button
            onClick={() => dispatch(setShowShare(prediction.id))}
            className="flex items-center gap-1 hover:text-gray-600 transition-colors"
          >
            <Share2 size={14} />
            {prediction.shares_count || 0}
          </button>
        </div>
        <span className="flex items-center gap-1">
          <Clock size={14} />
          {formatDistanceToNow(new Date(prediction.ends_at))} left
        </span>
      </div>
    </div>
  );
}
