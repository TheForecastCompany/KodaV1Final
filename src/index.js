import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import reportWebVitals from './reportWebVitals';
import { BrowserRouter } from 'react-router-dom';
import { SessionProvider } from './contexts/SessionContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { AppearanceProvider } from './contexts/AppearanceContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { DateFormatProvider } from './contexts/DateFormatContext';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <BrowserRouter>
      <SessionProvider>
        <ThemeProvider>
          <AppearanceProvider>
            <LanguageProvider>
              <DateFormatProvider>
                <App />
              </DateFormatProvider>
            </LanguageProvider>
          </AppearanceProvider>
        </ThemeProvider>
      </SessionProvider>
    </BrowserRouter>
  </React.StrictMode>
);

reportWebVitals();

