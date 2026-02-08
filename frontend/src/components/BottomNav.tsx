'use client';

import { Home, PlusCircle, Trophy, User, TrendingUp } from 'lucide-react';
import Link from 'next/link';

const NAV_ITEMS = [
  { key: 'home', label: 'Home', icon: Home, href: '/' },
  { key: 'explore', label: 'Explore', icon: TrendingUp, href: '/explore' },
  { key: 'create', label: 'Create', icon: PlusCircle, href: '/create' },
  { key: 'leagues', label: 'Leagues', icon: Trophy, href: '/leagues' },
  { key: 'profile', label: 'Profile', icon: User, href: '/profile' },
];

interface BottomNavProps {
  active: string;
}

export default function BottomNav({ active }: BottomNavProps) {
  return (
    <nav className="bottom-nav">
      {NAV_ITEMS.map(({ key, label, icon: Icon, href }) => (
        <Link key={key} href={href} className={`nav-item ${active === key ? 'active' : ''}`}>
          <Icon size={key === 'create' ? 28 : 22} strokeWidth={active === key ? 2.5 : 1.5} />
          <span className="text-[10px] font-medium">{label}</span>
        </Link>
      ))}
    </nav>
  );
}
