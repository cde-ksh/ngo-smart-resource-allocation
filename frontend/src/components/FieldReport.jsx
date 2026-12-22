import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion as Motion } from "framer-motion";
import { ArrowLeft, Send, CheckCircle } from "lucide-react";
import ImpactVerification from "./ImpactVerification";
import VolunteerHeader from "./VolunteerHeader";
import {
  createFieldReport,
  getRequests,
  getStoredVolunteer,
} from "../api/api";

const FieldReport = () => {
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);
  const [selectedRequestId, setSelectedRequestId] = useState("");
  const [beneficiaries, setBeneficiaries] = useState("");
  const [notes, setNotes] = useState("");
  const [markCompleted, setMarkCompleted] = useState(true);
  const [verification, setVerification] = useState({
    verified: false,
    proof_label: "",
    proof_image_url: "",
    latitude: null,
    longitude: null,
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const list = await getRequests();
        if (!active || !Array.isArray(list)) return;
        setRequests(list);
        const storedVol = getStoredVolunteer();
        const assigned =
          storedVol?.assigned_request_id &&
          list.find((r) => r.id === storedVol.assigned_request_id);
        if (assigned) {
          setSelectedRequestId(String(assigned.id));
        } else if (list.length > 0) {
          setSelectedRequestId(String(list[0].id));
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Failed to load relief requests");
        }
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    const storedVol = getStoredVolunteer();

    try {
      await createFieldReport({
        request_id: selectedRequestId ? Number(selectedRequestId) : null,
        volunteer_id: storedVol?.id || null,
        beneficiaries_helped: Number(beneficiaries),
        notes: notes || null,
        proof_verified: verification.verified,
        proof_label: verification.proof_label || null,
        proof_image_url: verification.proof_image_url || null,
        latitude: verification.latitude,
        longitude: verification.longitude,
        mark_completed: markCompleted && Boolean(selectedRequestId),
      });

      setSubmitted(true);
    } catch (err) {
      setError(err.message || "Failed to submit field report");
    } finally {
      setSubmitting(false);
    }
  };

  const selectedMission = requests.find(
    (r) => String(r.id) === String(selectedRequestId)
  );

  return (
    <div className="min-h-screen bg-[#E4EEEA] text-[#123B36]">
      <VolunteerHeader />
      <div className="max-w-lg mx-auto p-6">

        <Motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white/35 backdrop-blur-xs border border-white/75 rounded-3xl p-8 shadow-sm transition-all duration-200 hover:bg-white/50 hover:shadow-lg"
        >
          <h2 className="text-2xl font-fraunces font-bold mb-6 flex items-center text-[#123B36] underline decoration-[#3E8E7E] underline-offset-8">
            Field Report
          </h2>

          {error && (
            <div className="mb-4 rounded-xl border border-[#D96B43]/40 bg-[#D96B43]/10 px-4 py-3 text-xs text-[#D96B43] font-medium">
              {error}
            </div>
          )}

          {submitted ? (
            <div className="text-center py-8 space-y-4">
              <CheckCircle size={48} className="mx-auto text-[#1B4332]" />
              <h3 className="text-xl font-bold text-[#1C1F1E]">Report Submitted!</h3>
              <p className="text-[#5C6360] text-sm">
                Your impact data has been recorded and synced with the NGO
                dashboard.
              </p>
              <button
                onClick={() => navigate("/volunteer-dashboard")}
                className="bg-[#1B4332] hover:bg-[#122E22] text-white px-6 py-3 rounded-xl font-semibold text-sm"
              >
                Return to Dashboard
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="text-[10px] font-bold text-[#5C6360] uppercase block mb-1.5">
                  Mission / Request
                </label>
                <select
                  value={selectedRequestId}
                  onChange={(e) => setSelectedRequestId(e.target.value)}
                  className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl py-3 px-4 outline-none text-sm text-[#1C1F1E] focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
                >
                  <option value="">General Field Report</option>
                  {requests.map((req) => (
                    <option key={req.id} value={req.id}>
                      #{req.id} — {req.title} ({req.status})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold text-[#5C6360] uppercase block mb-1.5">
                  Beneficiaries Helped
                </label>
                <input
                  type="number"
                  min="1"
                  value={beneficiaries}
                  onChange={(e) => setBeneficiaries(e.target.value)}
                  placeholder="No. of people helped"
                  className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl py-3 px-4 outline-none text-[#1C1F1E] placeholder:text-[#5C6360] focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
                  required
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-[#5C6360] uppercase block mb-1.5">
                  Field Notes
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Summary of supplies distributed or situation on ground..."
                  className="w-full bg-white/75 border border-[#A9CDB8] rounded-xl py-3 px-4 outline-none text-sm text-[#123B36] placeholder:text-[#3E615B]/60 focus:border-[#3E8E7E] focus:ring-2 focus:ring-[#3E8E7E]/20 resize-none"
                />
              </div>

              <ImpactVerification
                onVerified={(data) => setVerification(data)}
                defaultLat={selectedMission?.latitude ?? null}
                defaultLng={selectedMission?.longitude ?? null}
                fallbackLocationLabel={
                  selectedMission?.title
                    ? `"${selectedMission.title}"`
                    : "the selected mission"
                }
              />

              {selectedRequestId && (
                <label className="flex items-center gap-2 text-xs text-[#5C6360]">
                  <input
                    type="checkbox"
                    checked={markCompleted}
                    onChange={(e) => setMarkCompleted(e.target.checked)}
                    className="rounded"
                  />
                  Mark selected mission as fulfilled & release assigned volunteers
                </label>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-[#1B4332] hover:bg-[#122E22] disabled:opacity-50 text-white py-4 rounded-xl font-semibold shadow-sm flex items-center justify-center gap-2 transition"
              >
                <Send size={16} />
                {submitting ? "Submitting..." : "Submit Final Data"}
              </button>
            </form>
          )}
        </Motion.div>
      </div>
    </div>
  );
};

export default FieldReport;
