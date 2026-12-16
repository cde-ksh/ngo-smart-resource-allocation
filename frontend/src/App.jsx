import React from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import LandingPage from "./components/Landingpage";
import LoginCredential from "./components/LoginCredential";
import NgoProfile from "./components/NgoProfile";
import VolunteerDashboard from "./components/VolunteerDashboard";
import VolunteerLogin from "./components/VolunteerLogin";
import VolunteerProfile from "./components/VolunteerProfile";
import NGODashboard from "./components/NGODashboard";
import ImpactMap from "./components/ImpactMap";
import FieldReport from "./components/FieldReport";
import Volunteer from "./components/Volunteer";
import VolunteerForm from "./components/VolunteerForm";
import {
  AboutPage,
  OurWorkPage,
  NgosPage,
  DisastersPage,
} from "./components/PublicPages";
import { ToastProvider } from "./components/ToastProvider";
import { getStoredNgo, getStoredVolunteer } from "./api/api";

/*
========================================
SESSION ROUTE GUARD
========================================
*/

function PrivateRoute({ children, role = "any" }) {
  const ngo = getStoredNgo();
  const volunteer = getStoredVolunteer();

  if (role === "ngo" && !ngo) {
    return <Navigate to="/ngo-login" replace />;
  }
  if (role === "volunteer" && !volunteer) {
    return <Navigate to="/volunteer-login" replace />;
  }
  if (role === "any" && !ngo && !volunteer) {
    return <Navigate to="/" replace />;
  }

  return children;
}

/*
========================================
APP ROUTES
========================================
*/

function App() {
  return (
    <ToastProvider>
      <Router>
        <Routes>
        {/* LANDING PAGE */}
        <Route
          path="/"
          element={<LandingPage />}
        />

        {/* PUBLIC PAGES */}
        <Route path="/about" element={<AboutPage />} />
        <Route path="/our-work" element={<OurWorkPage />} />
        <Route path="/ngos" element={<NgosPage />} />
        <Route path="/disasters" element={<DisastersPage />} />

        {/* NGO LOGIN */}
        <Route
          path="/ngo-login"
          element={<LoginCredential />}
        />

        {/* NGO PROFILE */}
        <Route
          path="/ngo-profile/:id"
          element={
            <PrivateRoute role="ngo">
              <NgoProfile />
            </PrivateRoute>
          }
        />

        {/* NGO DASHBOARD */}
        <Route
          path="/ngo-dashboard"
          element={
            <PrivateRoute role="ngo">
              <NGODashboard />
            </PrivateRoute>
          }
        />

        {/* VOLUNTEER PROFILE */}
        <Route
          path="/volunteer-profile/:id"
          element={
            <PrivateRoute role="any">
              <VolunteerProfile />
            </PrivateRoute>
          }
        />

        {/* Volunteer Login */}
        <Route
          path="/volunteer-login"
          element={
            <VolunteerLogin />
          }
        />

        {/* VOLUNTEER REGISTRATION */}
        <Route
          path="/volunteer-register"
          element={<VolunteerForm />}
        />

        {/* VOLUNTEER NETWORK */}
        <Route
          path="/volunteers"
          element={
            <PrivateRoute role="any">
              <Volunteer />
            </PrivateRoute>
          }
        />

        {/* VOLUNTEER DASHBOARD */}
        <Route
          path="/volunteer-dashboard"
          element={
            <PrivateRoute role="volunteer">
              <VolunteerDashboard />
            </PrivateRoute>
          }
        />

        {/* IMPACT MAP */}
        <Route
          path="/impact-map"
          element={<ImpactMap />}
        />

        {/* FIELD REPORT */}
        <Route
          path="/field-report"
          element={
            <PrivateRoute role="volunteer">
              <FieldReport />
            </PrivateRoute>
          }
        />

        {/* FALLBACK ROUTE */}
        <Route
          path="*"
          element={
            <div className="min-h-screen flex items-center justify-center bg-[#F8F7F4] text-[#1C1F1E] text-2xl font-semibold">
              404 — Page Not Found
            </div>
          }
        />
        </Routes>
      </Router>
    </ToastProvider>
  );
}

export default App;