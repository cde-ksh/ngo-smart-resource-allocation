import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ShieldCheck,
  Globe,
  BarChart3,
  Fingerprint,
  Award,
  Circle,
  Zap,
} from "lucide-react";
import { getVolunteerById } from "../api/api";

const VolunteerProfile = () => {
  const navigate = useNavigate();
  const { id } = useParams();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      try {
        const res = await getVolunteerById(id);
        if (active) {
          setProfile(res?.data || null);
        }
      } catch (err) {
        console.log("Profile fetch failed:", err);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    loadProfile();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] text-[#1C1F1E] flex items-center justify-center">
        Loading volunteer profile...
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] text-[#1C1F1E] flex flex-col gap-4 items-center justify-center">
        <p>Volunteer not found.</p>
        <button
          onClick={() => navigate("/volunteer-dashboard")}
          className="bg-[#1B4332] hover:bg-[#122E22] text-white px-4 py-2 rounded-xl text-sm font-semibold"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#1C1F1E] p-6 md:p-10">
      <div className="max-w-5xl mx-auto">
        {/* TOP */}
        <div className="flex justify-between items-center mb-10">
          <button
            onClick={() => navigate("/volunteer-dashboard")}
            className="flex items-center text-sm text-[#1B4332] hover:text-[#122E22] font-semibold transition"
          >
            <ArrowLeft size={16} className="mr-2" />
            Back to Dashboard
          </button>

          <div className="flex items-center gap-2 bg-[#E3EDE8] px-3 py-1 rounded-full">
            <div className="h-2 w-2 rounded-full bg-[#1B4332] animate-pulse" />
            <span className="text-xs text-[#1B4332] font-semibold">System Active</span>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-8">
          {/* LEFT */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-[#FFFFFF] border border-[#DCD8D0] rounded-3xl p-8 text-center shadow-sm">
              <div className="w-24 h-24 rounded-full border border-[#DCD8D0] bg-[#E3EDE8] flex items-center justify-center mx-auto mb-6">
                <Fingerprint size={32} className="text-[#1B4332]" />
              </div>

              <h2 className="text-xl font-bold text-[#1C1F1E]">{profile.name}</h2>

              <p className="text-xs text-[#1B4332] mt-2 uppercase font-bold">
                {profile.role || "Volunteer"}
              </p>

              <div className="mt-8 space-y-3 text-sm text-left text-[#1C1F1E]">
                <p>
                  <strong>Email:</strong> {profile.email || "N/A"}
                </p>

                <p>
                  <strong>Phone:</strong> {profile.phone || "N/A"}
                </p>

                <p>
                  <strong>District:</strong> {profile.district || "N/A"}
                </p>

                <p>
                  <strong>State:</strong> {profile.state || "N/A"}
                </p>

                <p>
                  <strong>Transport:</strong> {profile.transport || "N/A"}
                </p>

                <p>
                  <strong>Address:</strong> {profile.address || "N/A"}
                </p>
              </div>
            </div>

            <div className="bg-[#FFFFFF] border border-[#DCD8D0] rounded-3xl p-6 shadow-sm">
              <h3 className="text-sm font-bold text-[#1C1F1E] mb-4 flex items-center">
                <Globe size={16} className="mr-2 text-[#1B4332]" />
                Skills
              </h3>

              <p className="text-sm text-[#5C6360]">
                {profile.skills || "No skills added yet"}
              </p>
            </div>
          </div>

          {/* RIGHT */}
          <div className="lg:col-span-8 space-y-8">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                {
                  label: "Availability",
                  val: profile.availability ? "Available" : "Busy",
                  icon: <Zap size={14} />,
                },
                {
                  label: "Active Tasks",
                  val: String(profile.active_tasks ?? 0),
                  icon: <ShieldCheck size={14} />,
                },
                {
                  label: "Completed",
                  val: String(profile.completed_tasks ?? 0),
                  icon: <Award size={14} />,
                },
                {
                  label: "Assignment",
                  val: profile.assigned_request_id
                    ? `#${profile.assigned_request_id}`
                    : "None",
                  icon: <Circle size={14} />,
                },
              ].map((item, index) => (
                <div
                  key={index}
                  className="bg-[#FFFFFF] border border-[#DCD8D0] p-4 rounded-2xl shadow-sm"
                >
                  <div className="text-[#1B4332] mb-2">{item.icon}</div>

                  <p className="text-lg font-bold text-[#1C1F1E]">{item.val}</p>

                  <p className="text-xs text-[#5C6360]">{item.label}</p>
                </div>
              ))}
            </div>

            <div className="bg-[#FFFFFF] border border-[#DCD8D0] rounded-3xl p-8 shadow-sm">
              <h3 className="text-lg font-bold text-[#1C1F1E] mb-4 flex items-center">
                <BarChart3 size={18} className="mr-2 text-[#1B4332]" />
                Volunteer Summary
              </h3>

              <p className="text-[#5C6360]">
                This volunteer is actively supporting community missions and can
                be assigned based on skills, transport availability, and
                district proximity.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VolunteerProfile;
