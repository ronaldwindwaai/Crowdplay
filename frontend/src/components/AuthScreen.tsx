'use client';

import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { AppDispatch } from '../store';
import { setAuth } from '../store/authSlice';
import { addToast } from '../store/uiSlice';
import { api } from '../lib/api';
import { Phone, ArrowRight, Sparkles } from 'lucide-react';

const INTERESTS = [
  'Sports', 'Politics', 'Entertainment', 'Technology',
  'Business', 'Music', 'Gaming', 'Fashion',
  'Food', 'Travel', 'Science', 'Health',
];

export default function AuthScreen() {
  const dispatch = useDispatch<AppDispatch>();
  const [step, setStep] = useState<'phone' | 'otp' | 'interests'>('phone');
  const [phone, setPhone] = useState('');
  const [countryCode] = useState('+264');
  const [otp, setOtp] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [isNewUser, setIsNewUser] = useState(false);

  const handleSendOTP = async () => {
    if (!phone || phone.length < 7) return;
    setLoading(true);
    try {
      await api.sendOTP(phone, countryCode);
      setStep('otp');
      dispatch(addToast({ message: 'OTP sent to your phone', type: 'success' }));
    } catch (error: any) {
      dispatch(addToast({ message: error.message, type: 'error' }));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    if (!otp || otp.length !== 6) return;
    setLoading(true);
    try {
      const result = await api.verifyOTP(phone, otp, countryCode);
      setIsNewUser(result.isNewUser);

      if (result.isNewUser) {
        setStep('interests');
      } else {
        dispatch(setAuth({ user: result.user, token: result.token }));
      }
    } catch (error: any) {
      dispatch(addToast({ message: error.message, type: 'error' }));
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteOnboarding = async () => {
    if (!displayName || selectedInterests.length === 0) return;
    setLoading(true);
    try {
      const result = await api.updateMe({
        displayName,
        interests: selectedInterests,
      });
      dispatch(setAuth({ user: result.user, token: api.getToken()! }));
    } catch (error: any) {
      dispatch(addToast({ message: error.message, type: 'error' }));
    } finally {
      setLoading(false);
    }
  };

  const toggleInterest = (interest: string) => {
    setSelectedInterests((prev) =>
      prev.includes(interest)
        ? prev.filter((i) => i !== interest)
        : prev.length < 5 ? [...prev, interest] : prev
    );
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Splash header */}
      <div className="flex-1 flex flex-col items-center justify-center px-8 pb-8">
        <div className="text-center mb-12">
          <div className="w-20 h-20 bg-gradient-to-br from-primary-500 to-accent-500 rounded-2xl mx-auto mb-6 flex items-center justify-center shadow-lg">
            <Sparkles size={40} className="text-white" />
          </div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-primary-600 to-accent-500 bg-clip-text text-transparent mb-2">
            CrowdPlay
          </h1>
          <p className="text-gray-500">Predict. Compete. Win.</p>
        </div>

        {/* Phone step */}
        {step === 'phone' && (
          <div className="w-full space-y-4">
            <div className="flex gap-2">
              <div className="flex items-center bg-gray-100 rounded-xl px-3">
                <span className="text-sm font-medium text-gray-600">{countryCode}</span>
              </div>
              <div className="flex-1 relative">
                <Phone size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="tel"
                  placeholder="Phone number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                  className="w-full pl-10 pr-4 py-3 bg-gray-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
            </div>
            <button
              onClick={handleSendOTP}
              disabled={loading || phone.length < 7}
              className="btn-primary w-full flex items-center justify-center gap-2"
            >
              {loading ? 'Sending...' : 'Continue'}
              <ArrowRight size={18} />
            </button>
          </div>
        )}

        {/* OTP step */}
        {step === 'otp' && (
          <div className="w-full space-y-4">
            <p className="text-sm text-gray-500 text-center">
              Enter the 6-digit code sent to {countryCode} {phone}
            </p>
            <input
              type="text"
              placeholder="000000"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="w-full text-center text-2xl tracking-[0.5em] py-4 bg-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
              maxLength={6}
            />
            <button
              onClick={handleVerifyOTP}
              disabled={loading || otp.length !== 6}
              className="btn-primary w-full"
            >
              {loading ? 'Verifying...' : 'Verify'}
            </button>
            <button
              onClick={() => setStep('phone')}
              className="text-sm text-gray-500 w-full text-center"
            >
              Change phone number
            </button>
          </div>
        )}

        {/* Interests step */}
        {step === 'interests' && (
          <div className="w-full space-y-6">
            <div>
              <input
                type="text"
                placeholder="What should we call you?"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-4 py-3 bg-gray-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 mb-4"
                maxLength={50}
              />
              <p className="text-sm font-medium text-gray-700 mb-3">
                Pick your interests (up to 5)
              </p>
              <div className="flex flex-wrap gap-2">
                {INTERESTS.map((interest) => (
                  <button
                    key={interest}
                    onClick={() => toggleInterest(interest)}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                      selectedInterests.includes(interest)
                        ? 'bg-primary-600 text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {interest}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={handleCompleteOnboarding}
              disabled={loading || !displayName || selectedInterests.length === 0}
              className="btn-primary w-full"
            >
              {loading ? 'Setting up...' : 'Get Started'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
