import React, { Suspense, lazy } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

const LandingPage = lazy(() => import("./components/Landingpage"));
const LoginCredential = lazy(() => import("./components/LoginCredential"));
const NgoProfile = lazy(() => import("./components/NgoProfile"));
const VolunteerDashboard = lazy(() => import("./components/VolunteerDashboard"));
const VolunteerLogin = lazy(() => import("./components/VolunteerLogin"));
const VolunteerProfile = lazy(() => import("./components/VolunteerProfile"));
const NGODashboard = lazy(() => import("./components/NGODashboard"));
const ImpactMap = lazy(() => import("./components/ImpactMap"));
const FieldReport = lazy(() => import("./components/FieldReport"));
const ActionProofGallery = lazy(() => import("./components/ActionProofGallery"));
const AllMissions = lazy(() => import("./components/AllMissions"));
const VolunteerNgos = lazy(() => import("./components/VolunteerNgos"));
const VolunteerRequests = lazy(() => import("./components/VolunteerRequests"));
const NgoVolunteerRequests = lazy(() => import("./components/NgoVolunteerRequests"));
const Volunteer = lazy(() => import("./components/Volunteer"));
const VolunteerForm = lazy(() => import("./components/VolunteerForm"));
const AboutPage = lazy(() =>
  import("./components/PublicPages").then((m) => ({ default: m.AboutPage }))
);
const OurWorkPage = lazy(() =>
  import("./components/PublicPages").then((m) => ({ default: m.OurWorkPage }))
);
const NgosPage = lazy(() =>
  import("./components/PublicPages").then((m) => ({ default: m.NgosPage }))
);
const DisastersPage = lazy(() =>
  import("./components/PublicPages").then((m) => ({ default: m.DisastersPage }))
);
import { ToastProvider } from "./components/ToastProvider";
import {
  getStoredNgo,
  getStoredNgoToken,
  getStoredVolunteer,
  getStoredVolunteerToken,
} from "./api/api";

/*
========================================
SESSION ROUTE GUARD
========================================
*/

function PrivateRoute({ children, role = "any" }) {
  const ngo = getStoredNgo();
  const volunteer = getStoredVolunteer();
  const ngoToken = getStoredNgoToken();
  const volunteerToken = getStoredVolunteerToken();

  if (role === "ngo" && (!ngo || !ngoToken)) {
    return <Navigate to="/ngo-login" replace />;
  }
  if (role === "volunteer" && (!volunteer || !volunteerToken)) {
    return <Navigate to="/volunteer-login" replace />;
  }
  if (
    role === "any" &&
    !(ngo && ngoToken) &&
    !(volunteer && volunteerToken)
  ) {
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
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center text-[#5C6360] text-sm">
              Loading...
            </div>
          }
        >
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

        <Route
          path="/action-proof"
          element={
            <PrivateRoute role="ngo">
              <ActionProofGallery />
            </PrivateRoute>
          }
        />

        <Route
          path="/all-missions"
          element={
            <PrivateRoute role="ngo">
              <AllMissions />
            </PrivateRoute>
          }
        />

        <Route
          path="/volunteer-missions"
          element={
            <PrivateRoute role="volunteer">
              <AllMissions viewerRole="volunteer" />
            </PrivateRoute>
          }
        />

        <Route
          path="/volunteer-ngos"
          element={
            <PrivateRoute role="volunteer">
              <VolunteerNgos />
            </PrivateRoute>
          }
        />

        <Route
          path="/volunteer-requests"
          element={
            <PrivateRoute role="volunteer">
              <VolunteerRequests />
            </PrivateRoute>
          }
        />

        <Route
          path="/ngo-volunteer-requests"
          element={
            <PrivateRoute role="ngo">
              <NgoVolunteerRequests />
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
        </Suspense>
      </Router>
    </ToastProvider>
  );
}

export default App;