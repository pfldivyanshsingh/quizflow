
import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Protected from "./components/Protected";
import Layout from "./components/Layout";

import ParticipantAttempt from "./pages/ParticipantAttempt";
import Auth from "./pages/Auth";
import Creator from "./pages/Creator";
import Answerer from "./pages/Answerer";
import Attempt from "./pages/Attempt";
import Result from "./pages/Result";
import Analytics from "./pages/Analytics";
import History from "./pages/History";

function Home() {
  const { user, loading } = useAuth();

  if (loading) return <p className="center">Loading…</p>;

  return (
    <Navigate
      to={user ? (user.role === "creator" ? "/creator" : "/answerer") : "/login"}
      replace
    />
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Auth mode="login" />} />
            <Route path="/register" element={<Auth mode="register" />} />

            {/* Creator routes */}
            <Route element={<Protected role="creator" />}>
              <Route path="/creator" element={<Creator />} />
              <Route path="/creator/analytics/:id" element={<Analytics />} />

              <Route
                path="/creator/analytics/:id/attempt/:attemptId"
                element={<ParticipantAttempt />}
              />
            </Route>

            {/* Answerer routes */}
            <Route element={<Protected role="answerer" />}>
              <Route path="/answerer" element={<Answerer />} />
              <Route path="/attempt/:id" element={<Attempt />} />
              <Route path="/result/:id" element={<Result />} />
              <Route path="/history" element={<History />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </AuthProvider>
    </BrowserRouter>
  );
}
