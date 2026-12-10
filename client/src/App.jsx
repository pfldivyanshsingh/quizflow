
import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import Protected from "./components/Protected";
import Layout from "./components/Layout";
import Contacts from './pages/Contacts';
import ParticipantAttempt from "./pages/ParticipantAttempt";
import Auth from "./pages/Auth";
import Creator from "./pages/Creator";
import Answerer from "./pages/Answerer";
import Attempt from "./pages/Attempt";
import Result from "./pages/Result";
import Analytics from "./pages/Analytics";
import History from "./pages/History";
import Home from "./pages/Home";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<Home />} />

            <Route path="/login" element={<Auth mode="login" />} />
            <Route path="/register" element={<Auth mode="register" />} />
            <Route path="/contacts" element={<Contacts />} />
            {/* Creator routes */}
            <Route element={<Protected role="creator" />}>
              <Route path="/creator" element={<Creator />} />
              <Route path="/creator/analytics/:id" element={<Analytics />} />
              <Route
                path="/creator/analytics/:id/attempt/:attemptId"
                element={<ParticipantAttempt />}
              />
            </Route>

            {/* Answerer dashboard and history */}
            <Route element={<Protected role="answerer" />}>
              <Route path="/answerer" element={<Answerer />} />
              <Route path="/history" element={<History />} />
            </Route>

            {/* Public routes: registered users and guests */}
            <Route path="/attempt/:id" element={<Attempt />} />
            <Route path="/result/:id" element={<Result />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </AuthProvider>
    </BrowserRouter>
  );
}
