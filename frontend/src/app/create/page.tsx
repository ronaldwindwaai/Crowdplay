'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useDispatch } from 'react-redux';
import { AppDispatch } from '../../store';
import { addToast } from '../../store/uiSlice';
import { api } from '../../lib/api';
import BottomNav from '../../components/BottomNav';
import { ArrowLeft, ArrowRight, Check, Calendar, Globe, Lock } from 'lucide-react';

const CATEGORIES = [
  'Sports', 'Politics', 'Entertainment', 'Technology',
  'Business', 'Music', 'Gaming', 'General',
];

export default function CreatePage() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const [step, setStep] = useState(1);
  const [question, setQuestion] = useState('');
  const [category, setCategory] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [type, setType] = useState<'public' | 'private'>('public');
  const [disputeMethod, setDisputeMethod] = useState<'automatic' | 'community'>('community');
  const [endDays, setEndDays] = useState(7);
  const [loading, setLoading] = useState(false);

  const addOption = () => {
    if (options.length < 6) setOptions([...options, '']);
  };

  const updateOption = (index: number, value: string) => {
    const newOptions = [...options];
    newOptions[index] = value;
    setOptions(newOptions);
  };

  const removeOption = (index: number) => {
    if (options.length > 2) {
      setOptions(options.filter((_, i) => i !== index));
    }
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const endsAt = new Date();
      endsAt.setDate(endsAt.getDate() + endDays);

      await api.createPrediction({
        question,
        category,
        options: options.filter(Boolean),
        endsAt: endsAt.toISOString(),
        type,
        disputeMethod,
      });

      dispatch(addToast({ message: 'Prediction created! +10 XP', type: 'success' }));
      router.push('/');
    } catch (error: any) {
      dispatch(addToast({ message: error.message, type: 'error' }));
    } finally {
      setLoading(false);
    }
  };

  const canNext = step === 1
    ? question.length >= 10 && category
    : step === 2
    ? options.filter(Boolean).length >= 2
    : true;

  return (
    <div className="pb-20 min-h-screen">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white border-b border-gray-100 px-4 py-3 flex items-center gap-3">
        <button onClick={() => step > 1 ? setStep(step - 1) : router.back()}>
          <ArrowLeft size={20} className="text-gray-600" />
        </button>
        <h1 className="text-lg font-semibold">Create Prediction</h1>
        <div className="ml-auto flex gap-1">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={`w-8 h-1 rounded-full ${s <= step ? 'bg-primary-600' : 'bg-gray-200'}`}
            />
          ))}
        </div>
      </header>

      <div className="p-4">
        {/* Step 1: Question & Category */}
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                What do you want to predict?
              </label>
              <textarea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="e.g., Will the Brave Warriors win their next match?"
                className="w-full px-4 py-3 bg-gray-100 rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary-500"
                rows={3}
                maxLength={500}
              />
              <p className="text-xs text-gray-400 mt-1 text-right">{question.length}/500</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Category</label>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCategory(cat)}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                      category === cat
                        ? 'bg-primary-600 text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Options */}
        {step === 2 && (
          <div className="space-y-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Answer options (2-6)
            </label>
            {options.map((opt, i) => (
              <div key={i} className="flex gap-2">
                <input
                  type="text"
                  value={opt}
                  onChange={(e) => updateOption(i, e.target.value)}
                  placeholder={`Option ${i + 1}`}
                  className="flex-1 px-4 py-3 bg-gray-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                  maxLength={200}
                />
                {options.length > 2 && (
                  <button onClick={() => removeOption(i)} className="text-gray-400 hover:text-danger px-2">
                    &times;
                  </button>
                )}
              </div>
            ))}
            {options.length < 6 && (
              <button onClick={addOption} className="text-sm text-primary-600 font-medium">
                + Add option
              </button>
            )}
          </div>
        )}

        {/* Step 3: Settings */}
        {step === 3 && (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">Visibility</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setType('public')}
                  className={`flex items-center gap-2 p-4 rounded-xl border-2 transition-all ${
                    type === 'public' ? 'border-primary-500 bg-primary-50' : 'border-gray-200'
                  }`}
                >
                  <Globe size={18} className={type === 'public' ? 'text-primary-600' : 'text-gray-400'} />
                  <span className="text-sm font-medium">Public</span>
                </button>
                <button
                  onClick={() => setType('private')}
                  className={`flex items-center gap-2 p-4 rounded-xl border-2 transition-all ${
                    type === 'private' ? 'border-primary-500 bg-primary-50' : 'border-gray-200'
                  }`}
                >
                  <Lock size={18} className={type === 'private' ? 'text-primary-600' : 'text-gray-400'} />
                  <span className="text-sm font-medium">Private</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                <Calendar size={16} className="inline mr-1" />
                Ends in
              </label>
              <div className="flex gap-2">
                {[1, 3, 7, 14, 30].map((days) => (
                  <button
                    key={days}
                    onClick={() => setEndDays(days)}
                    className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
                      endDays === days ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {days}d
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">Resolution method</label>
              <div className="space-y-2">
                <button
                  onClick={() => setDisputeMethod('community')}
                  className={`w-full p-4 rounded-xl border-2 text-left transition-all ${
                    disputeMethod === 'community' ? 'border-primary-500 bg-primary-50' : 'border-gray-200'
                  }`}
                >
                  <p className="text-sm font-medium">Community Vote</p>
                  <p className="text-xs text-gray-500 mt-1">Users vote on the outcome</p>
                </button>
                <button
                  onClick={() => setDisputeMethod('automatic')}
                  className={`w-full p-4 rounded-xl border-2 text-left transition-all ${
                    disputeMethod === 'automatic' ? 'border-primary-500 bg-primary-50' : 'border-gray-200'
                  }`}
                >
                  <p className="text-sm font-medium">Automatic</p>
                  <p className="text-xs text-gray-500 mt-1">AI determines the outcome</p>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Navigation buttons */}
        <div className="mt-8">
          {step < 3 ? (
            <button
              onClick={() => setStep(step + 1)}
              disabled={!canNext}
              className="btn-primary w-full flex items-center justify-center gap-2"
            >
              Next <ArrowRight size={18} />
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              disabled={loading}
              className="btn-primary w-full flex items-center justify-center gap-2"
            >
              {loading ? 'Creating...' : 'Create Prediction'}
              <Check size={18} />
            </button>
          )}
        </div>
      </div>

      <BottomNav active="create" />
    </div>
  );
}
