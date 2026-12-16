import React, { useEffect, useState } from "react";
import { motion as Motion } from "framer-motion";
import { useNavigate, useParams } from "react-router-dom";
import {
  LayoutDashboard,
  FileText,
  ShieldCheck,
  MapPin,
  Globe,
  LogOut,
  ArrowRight,
  Users,
} from "lucide-react";
import {
  getNgoById,
  getRequests,
  getFieldReports,
  getStoredNgo,
  setStoredNgo,
} from "../api/api";

const NGOProfile = () => {
  const navigate = useNavigate();
  const { id } = useParams();

  const [orgData, setOrgData] = useState(null);
  const [summary, setSummary] = useState({ requests: 0, reports: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      try {
        const [ngoRes, reqRes, repRes] = await Promise.allSettled([
          getNgoById(id || 1),
          getRequests(),
          getFieldReports(),
        ]);

        if (!active) return;

        if (ngoRes.status === "fulfilled" && ngoRes.value) {
          const ngo = ngoRes.value;
          setOrgData({
            id: `NGO-${ngo.id}`,
            name: ngo.organization_name,
            email: ngo.email,
            location: ngo.location || "New Delhi, India",
            status: ngo.status || "Verified Provider",
            website: ngo.website || "impactsync.org",
          });
        } else {
          const cached = getStoredNgo();
          setOrgData({
            id: `NGO-${cached?.id || id || 1}`,
            name: cached?.organization_name || "Global Relief Network",
            email: cached?.email || "admin@globalrelief.org",
            location: cached?.location || "New Delhi, India",
            status: cached?.status || "Verified Provider",
            website: cached?.website || "globalrelief.org",
          });
        }

        setSummary({
          requests:
            reqRes.status === "fulfilled" && Array.isArray(reqRes.value)
              ? reqRes.value.length
              : 0,
          reports:
            repRes.status === "fulfilled" && Array.isArray(repRes.value)
              ? repRes.value.length
              : 0,
        });
      } finally {
        if (active) setLoading(false);
      }
    };

    loadProfile();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] text-[#1C1F1E] flex items-center justify-center text-lg">
        Loading NGO Profile...
      </div>
    );
  }

  const initials = (orgData?.name || "GR")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#1C1F1E] overflow-x-hidden relative">
      {/* TOP NAVBAR */}
      <nav className="relative z-10 flex items-center justify-between px-6 md:px-8 py-6 border-b border-[#DCD8D0] bg-[#EFECE6]/90 backdrop-blur-md">
        <div
          onClick={() => navigate("/")}
          className="text-xl font-bold tracking-widest cursor-pointer text-[#1C1F1E]"
        >
          IMPACT<span className="text-[#1B4332]">SYNC</span>
        </div>

        <div className="flex items-center gap-6">
          <button
            onClick={() => navigate("/volunteers")}
            className="text-[#5C6360] hover:text-[#1C1F1E] text-sm font-medium transition flex items-center gap-1.5"
          >
            <Users size={15} />
            Volunteers
          </button>

          <button
            onClick={() => {
              setStoredNgo(null);
              navigate("/");
            }}
            className="flex items-center text-[#B84A39] hover:opacity-80 text-sm font-medium transition"
          >
            <LogOut size={16} className="mr-2" />
            Exit
          </button>
        </div>
      </nav>

      {/* MAIN CONTENT */}
      <main className="relative z-10 max-w-6xl mx-auto px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* LEFT PROFILE CARD */}
          <Motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="lg:col-span-1"
          >
            <div className="bg-[#FFFFFF] border border-[#DCD8D0] rounded-3xl p-8 sticky top-24 shadow-sm">
              <div className="flex flex-col items-center text-center">
                <div className="w-24 h-24 bg-[#E3EDE8] text-[#1B4332] rounded-3xl flex items-center justify-center mb-6">
                  <span className="text-3xl font-bold">{initials}</span>
                </div>

                <h2 className="text-2xl font-bold text-[#1C1F1E]">{orgData.name}</h2>

                <div className="mt-3 flex items-center text-[#1B4332] text-xs font-bold uppercase bg-[#E3EDE8] px-3 py-1 rounded-full">
                  <ShieldCheck size={14} className="mr-1" />
                  {orgData.status}
                </div>
              </div>

              <div className="mt-10 space-y-6">
                <div className="flex items-center text-[#5C6360]">
                  <FileText size={18} className="mr-4 text-[#1B4332]" />
                  <span className="text-sm">ID: {orgData.id}</span>
                </div>

                <div className="flex items-center text-[#5C6360]">
                  <MapPin size={18} className="mr-4 text-[#1B4332]" />
                  <span className="text-sm">{orgData.location}</span>
                </div>

                <div className="flex items-center text-[#5C6360]">
                  <Globe size={18} className="mr-4 text-[#1B4332]" />
                  <span className="text-sm">{orgData.website}</span>
                </div>

                <div className="flex items-center text-[#5C6360]">
                  <FileText size={18} className="mr-4 text-[#1B4332]" />
                  <span className="text-sm">{orgData.email}</span>
                </div>
              </div>
            </div>
          </Motion.div>

          {/* RIGHT SECTION */}
          <Motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="lg:col-span-2 space-y-8"
          >
            <div className="bg-[#1B4332] text-white rounded-3xl p-8 md:p-10 shadow-sm">
              <h3 className="text-2xl md:text-3xl font-bold mb-4 leading-tight">
                Ready to manage
                <br />
                community impact?
              </h3>

              <p className="text-white/80 mb-8 max-w-md">
                Your organization portal is active. Access real-time field
                data, coordinate volunteers, and deploy resources effectively.
              </p>

              <button
                onClick={() => navigate("/ngo-dashboard")}
                className="bg-[#FFFFFF] text-[#1B4332] font-bold px-8 py-4 rounded-2xl flex items-center hover:bg-[#F8F7F4] transition shadow-sm"
              >
                <LayoutDashboard className="mr-2" size={20} />
                Enter NGO Dashboard
                <ArrowRight size={20} className="ml-2" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div
                onClick={() => navigate("/ngo-dashboard")}
                className="bg-[#FFFFFF] border border-[#DCD8D0] hover:border-[#1B4332] p-6 rounded-2xl cursor-pointer transition shadow-sm"
              >
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-bold text-lg text-[#1C1F1E]">Active Missions</h4>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#E3EDE8] text-[#1B4332]">
                    {summary.requests} total
                  </span>
                </div>

                <p className="text-[#5C6360] text-sm">
                  Review community requests, run smart volunteer allocation, and
                  track mission fulfillment.
                </p>
              </div>

              <div
                onClick={() => navigate("/impact-map")}
                className="bg-[#FFFFFF] border border-[#DCD8D0] hover:border-[#1B4332] p-6 rounded-2xl cursor-pointer transition shadow-sm"
              >
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-bold text-lg text-[#1C1F1E]">Field Surveys & Map</h4>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#E3EDE8] text-[#1B4332]">
                    {summary.reports} reports
                  </span>
                </div>

                <p className="text-[#5C6360] text-sm">
                  Inspect live geographic hotspots and verified reports from
                  field volunteers.
                </p>
              </div>
            </div>
          </Motion.div>
        </div>
      </main>
    </div>
  );
};

export default NGOProfile;
