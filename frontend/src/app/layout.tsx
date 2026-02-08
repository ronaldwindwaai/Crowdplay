'use client';

import './globals.css';
import { Provider } from 'react-redux';
import { store } from '../store';

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
        <meta name="theme-color" content="#4c6ef5" />
        <meta name="description" content="CrowdPlay - Social Prediction Platform" />
        <title>CrowdPlay</title>
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased">
        <Provider store={store}>
          <div className="min-h-screen max-w-lg mx-auto bg-white relative">
            {children}
          </div>
        </Provider>
      </body>
    </html>
  );
}
