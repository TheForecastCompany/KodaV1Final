import React, { useState } from "react";
import { Routes, Route } from "react-router-dom";
import { useSession } from "./contexts/SessionContext";
import LoadingSpinner from "./components/login/LoadingSpinner";
import Auth from "./components/login/auth";
import AdminAuth from "./components/admin/AdminAuth";
import FooterBar from "./components/footer/FooterBar";
import Terms from "./components/footer/Terms";
import About from "./components/footer/About";
import PrivacyPolicy from "./components/footer/PrivacyPolicy";
import Help from "./components/footer/Help";
import Contact from "./components/footer/Contact";
import UserLayout from "./layouts/UserLayout";
import { OnboardingProvider } from "./contexts/OnboardingContext";
import AdminLayout from "./layouts/AdminLayout";
import ThemeInitializer from "./components/ThemeInitializer";
import AppearanceInitializer from "./components/AppearanceInitializer";
import LanguageInitializer from "./components/LanguageInitializer";
import DateFormatInitializer from "./components/DateFormatInitializer";

export default function App() {
  const { user, userRole, loadingSession, fetchSession } = useSession();
  const [showAdminLogin, setShowAdminLogin] = useState(false);

  const toggleAdminLogin = () => {
    setShowAdminLogin(prev => !prev);
  };

  if (loadingSession) {
    return (
      <div className="spinner-container">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <OnboardingProvider>
      <ThemeInitializer />
      <AppearanceInitializer />
      <LanguageInitializer />
      <DateFormatInitializer />
      <Routes>
        {/* Admin login standalone */}
        <Route
          path="/admin-login"
          element={
            <div style={{
              minHeight: '100vh',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'var(--bg-primary)',
              padding: '2rem'
            }}>
              <div style={{
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-color)',
                padding: '3rem',
                borderRadius: '16px',
                boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
                maxWidth: '500px',
                width: '100%'
              }}>
                <AdminAuth
                  onLoginSuccess={async () => {
                    await fetchSession();
                    setShowAdminLogin(false);
                  }}
                />
              </div>
            </div>
          }
        />

        {/* Public footer pages - only accessible when NOT logged in */}
        {!user && (
          <>
            <Route path="/terms" element={<><Terms /><FooterBar onAdminLoginToggle={toggleAdminLogin} /></>} />
            <Route path="/about" element={<><About /><FooterBar onAdminLoginToggle={toggleAdminLogin} /></>} />
            <Route path="/privacy" element={<><PrivacyPolicy /><FooterBar onAdminLoginToggle={toggleAdminLogin} /></>} />
            <Route path="/help" element={<><Help /><FooterBar onAdminLoginToggle={toggleAdminLogin} /></>} />
            <Route path="/contact" element={<><Contact /><FooterBar onAdminLoginToggle={toggleAdminLogin} /></>} />
          </>
        )}

        {/* If unauthenticated → Auth */}
        {!user && (
          <Route
            path="*"
            element={
              <div className="auth-wrapper">
                <Auth onLogin={fetchSession} onSignup={fetchSession} />
                <FooterBar onAdminLoginToggle={toggleAdminLogin} />
              </div>
            }
          />
        )}

        {/* Admin routes */}
        {user && userRole === "admin" && (
          <Route path="/admin/*" element={<AdminLayout />} />
        )}

        {/* User routes - includes footer pages for logged-in users */}
        {user && userRole !== "admin" && (
          <Route path="/*" element={<UserLayout />} />
        )}
      </Routes>

      {/* Optional floating admin login popup */}
      {showAdminLogin && (
        <>
          <div
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: "rgba(0, 0, 0, 0.5)",
              backdropFilter: "blur(4px)",
              zIndex: 1099,
            }}
            onClick={() => setShowAdminLogin(false)}
          />
          <div
            style={{
              position: "fixed",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              background: "var(--bg-elevated)",
              border: "1px solid var(--border-color)",
              padding: "2rem",
              borderRadius: "16px",
              boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
              zIndex: 1100,
              minWidth: "400px",
              maxWidth: "500px",
              width: "90%",
              maxHeight: "90vh",
              overflowY: "auto",
            }}
          >
            <AdminAuth
              onLoginSuccess={async () => {
                await fetchSession();
                setShowAdminLogin(false);
              }}
              onCancel={() => setShowAdminLogin(false)}
            />
          </div>
        </>
      )}
    </OnboardingProvider>
  );
}
