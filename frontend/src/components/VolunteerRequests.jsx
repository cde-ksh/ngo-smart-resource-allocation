import { useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  Film,
  MapPin,
  Mic,
  Package,
  Send,
  Square,
  Trash2,
  Upload,
  Users,
  X,
  XCircle,
} from "lucide-react";
import {
  createVolunteerRequest,
  deleteVolunteerRequest,
  getMediaUrl,
  getVolunteerRequests,
  uploadVolunteerRequestAudio,
  uploadVolunteerRequestMedia,
} from "../api/api";
import { useToast } from "../utils/toastContext";
import VolunteerHeader from "./VolunteerHeader";

const SKILL_OPTIONS = [
  "Medical Aid",
  "First Aid",
  "Emergency Triage",
  "Search & Rescue",
  "Flood Rescue",
  "Food Distribution",
  "Water Purification",
  "Shelter Setup",
  "Logistics",
  "Transport",
  "Supply Chain",
  "Counseling",
];

const URGENCY_OPTIONS = [
  { value: "", label: "Not specified (Optional)" },
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "critical", label: "Critical" },
];

const URGENCY_BADGE = {
  critical: "bg-red-600 text-white",
  high: "bg-red-500 text-white",
  medium: "bg-[#3E8E7E]/15 text-[#123B36] border border-[#A9CDB8]",
  low: "bg-white/80 text-[#3E615B] border border-[#A9CDB8]",
};

const STATUS_BADGE = {
  pending: "bg-amber-50 text-amber-800 border border-amber-200",
  approved: "bg-[#E3EDE8] text-[#123B36] border border-[#A9CDB8]",
  rejected: "bg-red-50 text-red-700 border border-red-200",
};

const MAX_MEDIA_BYTES = 100 * 1024 * 1024; // 100 MB

function VolunteerRequests() {
  const { showToast } = useToast();

  const [requestType, setRequestType] = useState("mission");
  const [title, setTitle] = useState("");
  const [urgency, setUrgency] = useState("");
  const [urgencyOpen, setUrgencyOpen] = useState(false);
  const urgencyRef = useRef(null);

  const [district, setDistrict] = useState("");
  const [state, setState] = useState("");
  const [address, setAddress] = useState("");
  const [coords, setCoords] = useState({ lat: null, lng: null });
  const [locating, setLocating] = useState(false);

  const [selectedSkills, setSelectedSkills] = useState([]);
  const [volunteersNeeded, setVolunteersNeeded] = useState("");
  const [itemsNeeded, setItemsNeeded] = useState("");
  const [description, setDescription] = useState("");

  // Photo / video uploads
  const [mediaItems, setMediaItems] = useState([]);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const fileInputRef = useRef(null);

  // Voice recording + live transcript
  const [isRecording, setIsRecording] = useState(false);
  const [voiceBlob, setVoiceBlob] = useState(null);
  const [voicePreviewUrl, setVoicePreviewUrl] = useState("");
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const [voiceLang, setVoiceLang] = useState("en-IN");
  const [speechStatus, setSpeechStatus] = useState("");
  const [uploadedAudioUrl, setUploadedAudioUrl] = useState("");
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const recognitionRef = useRef(null);

  const [submitting, setSubmitting] = useState(false);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [withdrawingId, setWithdrawingId] = useState(null);

  useEffect(() => {
    const close = (e) => {
      if (urgencyRef.current && !urgencyRef.current.contains(e.target)) {
        setUrgencyOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  useEffect(() => {
    let active = true;
    getVolunteerRequests()
      .then((data) => {
        if (active) setRequests(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (active) showToast(err.message || "Failed to load your requests", "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  useEffect(() => {
    return () => {
      if (voicePreviewUrl) URL.revokeObjectURL(voicePreviewUrl);
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, [voicePreviewUrl]);

  const toggleSkill = (skill) => {
    setSelectedSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      showToast("Geolocation is not supported by your browser", "error");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setCoords({ lat, lng });

        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
              lat
            )}&lon=${encodeURIComponent(lng)}&addressdetails=1`,
            { headers: { Accept: "application/json" } }
          );
          if (res.ok) {
            const data = await res.json();
            const addr = data?.address || {};
            const resolvedDistrict =
              addr.city ||
              addr.state_district ||
              addr.town ||
              addr.county ||
              addr.village ||
              "";
            const resolvedState = addr.state || "";
            const streetParts = [
              addr.house_number,
              addr.road || addr.pedestrian || addr.residential,
              addr.neighbourhood || addr.suburb || addr.quarter,
              addr.postcode,
            ].filter(Boolean);
            const resolvedAddress =
              streetParts.join(", ") || data?.display_name || "";

            if (resolvedDistrict) setDistrict(resolvedDistrict);
            if (resolvedState) setState(resolvedState);
            if (resolvedAddress) setAddress(resolvedAddress);

            showToast(
              resolvedDistrict || resolvedState
                ? "GPS & address filled automatically"
                : "GPS coordinates attached",
              "success"
            );
          } else {
            showToast("GPS coordinates attached (address lookup unavailable)", "info");
          }
        } catch {
          showToast("GPS coordinates attached (address lookup unavailable)", "info");
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        showToast("Unable to access GPS location", "error");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleMediaSelect = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    for (const file of files) {
      if (file.size > MAX_MEDIA_BYTES) {
        showToast(`"${file.name}" exceeds the 100 MB limit`, "error");
        continue;
      }
      setUploadingMedia(true);
      try {
        const res = await uploadVolunteerRequestMedia(file);
        if (res?.url) {
          setMediaItems((prev) => [
            ...prev,
            { url: res.url, type: res.type || "image", name: res.name || file.name },
          ]);
        }
      } catch (err) {
        showToast(err.message || `Failed to upload ${file.name}`, "error");
      } finally {
        setUploadingMedia(false);
      }
    }
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      showToast("Microphone recording is not supported in this browser", "error");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const mime = recorder.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mime });
        setVoiceBlob(blob);
        setUploadedAudioUrl("");
        if (voicePreviewUrl) URL.revokeObjectURL(voicePreviewUrl);
        setVoicePreviewUrl(URL.createObjectURL(blob));

        // Automatically upload & transcribe via backend Gemini API (works in ALL browsers)
        const ext = mime.includes("mp3")
          ? "mp3"
          : mime.includes("mp4")
          ? "m4a"
          : mime.includes("ogg")
          ? "ogg"
          : "webm";
        setUploadingAudio(true);
        setSpeechStatus("Transcribing voice note with Gemini AI...");
        try {
          const audioRes = await uploadVolunteerRequestAudio(
            blob,
            `voice_note.${ext}`,
            voiceLang
          );
          if (audioRes?.url) setUploadedAudioUrl(audioRes.url);
          if (audioRes?.transcript) {
            setVoiceTranscript(audioRes.transcript);
            setSpeechStatus("");
            showToast("Voice transcribed successfully", "success");
          } else {
            setSpeechStatus(
              audioRes?.transcribe_error
                ? `Audio saved, but auto-transcription failed: ${audioRes.transcribe_error}`
                : "Audio saved. You can edit or type the transcript below."
            );
          }
        } catch (err) {
          setSpeechStatus(
            `Audio recorded locally, but upload/transcription failed: ${err.message}`
          );
        } finally {
          setUploadingAudio(false);
        }
      };
      recorder.start();
      recorderRef.current = recorder;
      setIsRecording(true);

      // Optional live preview via browser SpeechRecognition; Gemini transcribes reliably on stop
      setSpeechStatus(
        'Recording… Click "Stop Recording" and Gemini AI will automatically transcribe your voice note.'
      );
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRec) {
        const rec = new SpeechRec();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = voiceLang;
        let finalText = voiceTranscript ? `${voiceTranscript.trim()} ` : "";
        rec.onresult = (event) => {
          let interim = "";
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const chunk = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalText += `${chunk} `;
            } else {
              interim += chunk;
            }
          }
          setVoiceTranscript((finalText + interim).trim());
        };
        rec.onerror = () => {
          // Silently ignored: server-side Gemini transcription runs automatically on stop
        };
        try {
          rec.start();
          recognitionRef.current = rec;
        } catch {
          // ignore
        }
      }
    } catch {
      showToast("Microphone permission denied or unavailable", "error");
    }
  };

  const stopRecording = () => {
    try {
      recorderRef.current?.stop();
    } catch {
      // ignore
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setIsRecording(false);
  };

  const clearVoice = () => {
    if (isRecording) stopRecording();
    if (voicePreviewUrl) URL.revokeObjectURL(voicePreviewUrl);
    setVoiceBlob(null);
    setVoicePreviewUrl("");
    setUploadedAudioUrl("");
    setVoiceTranscript("");
    setSpeechStatus("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast("Please enter a title for your request", "error");
      return;
    }
    if (
      requestType === "requirement" &&
      !itemsNeeded.trim() &&
      !description.trim() &&
      !voiceTranscript.trim()
    ) {
      showToast(
        "Please describe the items needed (by typing or voice input)",
        "error"
      );
      return;
    }

    setSubmitting(true);
    try {
      let audioUrl = uploadedAudioUrl;
      if (voiceBlob && !audioUrl) {
        setUploadingAudio(true);
        const ext = voiceBlob.type.includes("mp3")
          ? "mp3"
          : voiceBlob.type.includes("mp4")
          ? "m4a"
          : voiceBlob.type.includes("ogg")
          ? "ogg"
          : "webm";
        const audioRes = await uploadVolunteerRequestAudio(
          voiceBlob,
          `voice_note.${ext}`,
          voiceLang
        );
        audioUrl = audioRes?.url || "";
        setUploadedAudioUrl(audioUrl);
        setUploadingAudio(false);
      }

      const parsedCount = volunteersNeeded.trim()
        ? Math.max(1, Number(volunteersNeeded) || 1)
        : null;

      const created = await createVolunteerRequest({
        request_type: requestType,
        title: title.trim(),
        description: description.trim() || null,
        urgency: urgency || null,
        district: district.trim() || null,
        state: state.trim() || null,
        address: address.trim() || null,
        latitude: coords.lat,
        longitude: coords.lng,
        required_skills:
          requestType === "mission" && selectedSkills.length > 0
            ? selectedSkills.join(", ")
            : null,
        items_needed:
          requestType === "requirement" && itemsNeeded.trim()
            ? itemsNeeded.trim()
            : null,
        volunteers_needed: requestType === "mission" ? parsedCount : null,
        media_urls: mediaItems.length > 0 ? mediaItems : null,
        voice_audio_url: audioUrl || null,
        voice_transcript: voiceTranscript.trim() || null,
      });

      setRequests((prev) => [created, ...prev]);
      setTitle("");
      setUrgency("");
      setDistrict("");
      setState("");
      setAddress("");
      setCoords({ lat: null, lng: null });
      setSelectedSkills([]);
      setVolunteersNeeded("");
      setItemsNeeded("");
      setDescription("");
      setMediaItems([]);
      clearVoice();

      showToast(
        requestType === "mission"
          ? "Mission request shared with all NGOs"
          : "Requirement request shared with all NGOs",
        "success"
      );
    } catch (err) {
      showToast(err.message || "Failed to submit request", "error");
    } finally {
      setUploadingAudio(false);
      setSubmitting(false);
    }
  };

  const handleWithdraw = async (id) => {
    setWithdrawingId(id);
    try {
      await deleteVolunteerRequest(id);
      setRequests((prev) => prev.filter((r) => r.id !== id));
      showToast("Request withdrawn", "info");
    } catch (err) {
      showToast(err.message || "Failed to withdraw request", "error");
    } finally {
      setWithdrawingId(null);
    }
  };

  const activeUrgencyLabel =
    URGENCY_OPTIONS.find((o) => o.value === urgency)?.label ||
    "Not specified (Optional)";

  return (
    <div className="min-h-screen bg-[#E4EEEA] text-[#123B36]">
      <VolunteerHeader />

      <main className="relative z-10 max-w-7xl mx-auto p-6 space-y-6">
        <div>
          <h1 className="text-3xl font-fraunces text-[#123B36] flex items-center gap-2.5">
            <ClipboardList size={26} className="text-[#3E8E7E]" />
            Field <span className="text-[#800020]">Requests</span>
          </h1>
          <p className="text-sm text-[#3E615B] mt-1">
            Submit by typing, uploading location photos/videos (up to 100 MB), or recording a voice note. Shared with all registered NGOs.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
          {/* Request Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-3 bg-white/50 backdrop-blur-md border border-white/80 rounded-3xl p-6 sm:p-7 space-y-5 shadow-[0_14px_34px_rgba(18,59,54,0.1),inset_0_1px_1px_rgba(255,255,255,0.85)]"
          >
            {/* Type Toggle */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#E4EEEA]/90 border border-[#A9CDB8]">
              <button
                type="button"
                onClick={() => setRequestType("mission")}
                className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${
                  requestType === "mission"
                    ? "bg-[#123B36] text-white shadow-sm"
                    : "text-[#3E615B] hover:text-[#123B36]"
                }`}
              >
                <Users size={15} />
                Mission Request
              </button>
              <button
                type="button"
                onClick={() => setRequestType("requirement")}
                className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${
                  requestType === "requirement"
                    ? "bg-[#123B36] text-white shadow-sm"
                    : "text-[#3E615B] hover:text-[#123B36]"
                }`}
              >
                <Package size={15} />
                Requirement Request
              </button>
            </div>

            {/* Title & Optional Urgency */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#3E615B] mb-1.5">
                  {requestType === "mission" ? "Mission Title *" : "Requirement Title *"}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    requestType === "mission"
                      ? "e.g. Flood Relief Camp in Sector 12"
                      : "e.g. Urgent Drinking Water & Blankets"
                  }
                  className="w-full h-11 px-4 rounded-xl bg-white/85 border border-[#A9CDB8] text-sm text-[#123B36] placeholder-[#3E615B]/60 focus:outline-none focus:border-[#3E8E7E] focus:ring-2 focus:ring-[#3E8E7E]/20"
                  required
                />
              </div>

              <div className="relative" ref={urgencyRef}>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#3E615B] mb-1.5">
                  Urgency <span className="font-normal normal-case">(optional)</span>
                </label>
                <button
                  type="button"
                  onClick={() => setUrgencyOpen((o) => !o)}
                  className="w-full h-11 px-3.5 rounded-xl bg-white/85 border border-[#A9CDB8] text-sm text-left flex items-center justify-between gap-2 focus:outline-none focus:border-[#3E8E7E] focus:ring-2 focus:ring-[#3E8E7E]/20 cursor-pointer"
                >
                  <span
                    className={`truncate ${
                      urgency ? "text-[#123B36] font-medium" : "text-[#3E615B]/70"
                    }`}
                  >
                    {activeUrgencyLabel}
                  </span>
                  <span
                    className={`text-[10px] text-[#3E615B] transition-transform shrink-0 ${
                      urgencyOpen ? "rotate-180" : ""
                    }`}
                  >
                    ▼
                  </span>
                </button>
                {urgencyOpen && (
                  <ul className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white/95 backdrop-blur-md border border-[#A9CDB8] rounded-2xl shadow-[0_14px_32px_rgba(18,59,54,0.16)] overflow-hidden py-1">
                    {URGENCY_OPTIONS.map((opt) => (
                      <li key={opt.value || "none"}>
                        <button
                          type="button"
                          onClick={() => {
                            setUrgency(opt.value);
                            setUrgencyOpen(false);
                          }}
                          className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between transition cursor-pointer ${
                            urgency === opt.value
                              ? "bg-[#E4EEEA] text-[#123B36] font-semibold"
                              : "text-[#3E615B] hover:bg-[#E4EEEA]/60"
                          }`}
                        >
                          <span>{opt.label}</span>
                          {urgency === opt.value && <span>✓</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Location */}
            <div className="space-y-3 bg-white/55 border border-[#A9CDB8]/70 rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#3E615B] flex items-center gap-1.5">
                  <MapPin size={13} className="text-[#3E8E7E]" />
                  Request Location
                </span>
                <button
                  type="button"
                  onClick={handleUseGps}
                  disabled={locating}
                  className="text-[11px] font-semibold px-3 py-1 rounded-full bg-[#3E8E7E]/15 hover:bg-[#3E8E7E] text-[#123B36] hover:text-white border border-[#3E8E7E]/50 transition cursor-pointer"
                >
                  {locating
                    ? "Locating..."
                    : coords.lat != null
                    ? `GPS Attached (${coords.lat}, ${coords.lng})`
                    : "Use Current GPS"}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="District / City"
                  className="w-full h-10 px-3.5 rounded-xl bg-white/90 border border-[#A9CDB8] text-sm text-[#123B36] placeholder-[#3E615B]/60 focus:outline-none focus:border-[#3E8E7E]"
                />
                <input
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  placeholder="State"
                  className="w-full h-10 px-3.5 rounded-xl bg-white/90 border border-[#A9CDB8] text-sm text-[#123B36] placeholder-[#3E615B]/60 focus:outline-none focus:border-[#3E8E7E]"
                />
              </div>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, shelter, camp, or nearby landmark..."
                className="w-full h-10 px-3.5 rounded-xl bg-white/90 border border-[#A9CDB8] text-sm text-[#123B36] placeholder-[#3E615B]/60 focus:outline-none focus:border-[#3E8E7E]"
              />
            </div>

            {/* Optional mission fields OR requirement items */}
            {requestType === "mission" ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#3E615B] mb-2">
                    Skills Needed <span className="font-normal normal-case">(optional)</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5 p-3 rounded-2xl bg-white/70 border border-[#A9CDB8]/80">
                    {SKILL_OPTIONS.map((skill) => {
                      const active = selectedSkills.includes(skill);
                      return (
                        <button
                          key={skill}
                          type="button"
                          onClick={() => toggleSkill(skill)}
                          className={`text-xs font-semibold px-3 py-1 rounded-full border transition cursor-pointer ${
                            active
                              ? "bg-[#123B36] text-white border-[#123B36]"
                              : "bg-white/90 text-[#123B36] border-[#A9CDB8] hover:bg-[#E4EEEA]"
                          }`}
                        >
                          {skill}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="sm:w-1/2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#3E615B] mb-1.5">
                    Estimated Volunteers Needed{" "}
                    <span className="font-normal normal-case">(optional)</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="500"
                    value={volunteersNeeded}
                    onChange={(e) => setVolunteersNeeded(e.target.value)}
                    placeholder="Leave blank if unsure"
                    className="w-full h-11 px-4 rounded-xl bg-white/85 border border-[#A9CDB8] text-sm text-[#123B36] placeholder-[#3E615B]/60 focus:outline-none focus:border-[#3E8E7E] focus:ring-2 focus:ring-[#3E8E7E]/20"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#3E615B] mb-1.5">
                  Items / Supplies &amp; Quantities Needed
                </label>
                <input
                  type="text"
                  value={itemsNeeded}
                  onChange={(e) => setItemsNeeded(e.target.value)}
                  placeholder="e.g. 50 water cans, 30 food kits, 20 blankets, first-aid boxes"
                  className="w-full h-11 px-4 rounded-xl bg-white/85 border border-[#A9CDB8] text-sm text-[#123B36] placeholder-[#3E615B]/60 focus:outline-none focus:border-[#3E8E7E] focus:ring-2 focus:ring-[#3E8E7E]/20"
                />
              </div>
            )}

            {/* Typed Details */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#3E615B] mb-1.5">
                Situation Details / Notes
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Type what you observed on the ground, who needs help, and any safety notes..."
                className="w-full px-4 py-2.5 rounded-xl bg-white/85 border border-[#A9CDB8] text-sm text-[#123B36] placeholder-[#3E615B]/60 focus:outline-none focus:border-[#3E8E7E] focus:ring-2 focus:ring-[#3E8E7E]/20 resize-none"
              />
            </div>

            {/* Photos & Videos Upload (up to 100 MB) */}
            <div className="bg-white/55 border border-[#A9CDB8]/70 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#3E615B] flex items-center gap-1.5">
                  <Camera size={13} className="text-[#3E8E7E]" />
                  Photos &amp; Videos <span className="font-normal normal-case">(optional, up to 100 MB each)</span>
                </span>
                <button
                  type="button"
                  disabled={uploadingMedia}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-1.5 rounded-full bg-white hover:bg-[#E4EEEA] border border-[#A9CDB8] text-[#123B36] transition cursor-pointer disabled:opacity-50"
                >
                  <Upload size={13} />
                  {uploadingMedia ? "Uploading..." : "Add Photos / Videos"}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,video/*"
                  multiple
                  onChange={handleMediaSelect}
                  className="hidden"
                />
              </div>

              {mediaItems.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {mediaItems.map((m, idx) => (
                    <div
                      key={`${m.url}-${idx}`}
                      className="relative rounded-xl overflow-hidden border border-[#A9CDB8] bg-white"
                    >
                      {m.type === "video" ? (
                        <video
                          src={getMediaUrl(m.url)}
                          controls
                          className="w-full h-24 object-cover bg-black"
                        />
                      ) : (
                        <img
                          src={getMediaUrl(m.url)}
                          alt={m.name || "Uploaded location"}
                          className="w-full h-24 object-cover"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setMediaItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Remove media"
                        className="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/60 hover:bg-red-600 text-white transition cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                      <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-black/55 text-white">
                        {m.type === "video" ? <Film size={9} /> : <Camera size={9} />}
                        {m.type}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Voice Input (Audio + Transcript) */}
            <div className="bg-white/55 border border-[#A9CDB8]/70 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#3E615B] flex items-center gap-1.5">
                  <Mic size={13} className="text-[#3E8E7E]" />
                  Voice Input <span className="font-normal normal-case">(optional — audio + transcript)</span>
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    className="inline-flex p-0.5 rounded-full bg-white border border-[#A9CDB8]"
                    role="group"
                    aria-label="Transcription language"
                  >
                    {[
                      { value: "en-IN", label: "EN" },
                      { value: "hi-IN", label: "HI" },
                    ].map((lang) => (
                      <button
                        key={lang.value}
                        type="button"
                        disabled={isRecording}
                        onClick={() => setVoiceLang(lang.value)}
                        title={
                          lang.value === "hi-IN"
                            ? "Live transcript language: Hindi"
                            : "Live transcript language: English (India)"
                        }
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition cursor-pointer disabled:opacity-60 ${
                          voiceLang === lang.value
                            ? "bg-[#123B36] text-white"
                            : "text-[#3E615B] hover:text-[#123B36]"
                        }`}
                      >
                        {lang.label}
                      </button>
                    ))}
                  </div>
                  {!isRecording ? (
                    <button
                      type="button"
                      onClick={startRecording}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-1.5 rounded-full bg-[#3E8E7E]/15 hover:bg-[#3E8E7E] text-[#123B36] hover:text-white border border-[#3E8E7E]/60 transition cursor-pointer"
                    >
                      <Mic size={13} />
                      {voicePreviewUrl ? "Record Again" : "Start Recording"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white transition cursor-pointer animate-pulse"
                    >
                      <Square size={11} />
                      Stop Recording
                    </button>
                  )}
                  {(voicePreviewUrl || voiceTranscript) && (
                    <button
                      type="button"
                      onClick={clearVoice}
                      className="text-xs font-semibold px-2.5 py-1.5 rounded-full bg-white hover:bg-red-50 border border-[#A9CDB8] text-[#800020] cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {voicePreviewUrl && (
                <audio src={voicePreviewUrl} controls className="w-full h-9" />
              )}

              {speechStatus && (
                <div
                  className={`rounded-xl border px-3 py-2 text-[11px] leading-snug ${
                    speechStatus.includes("failed")
                      ? "border-amber-200 bg-amber-50/90 text-amber-900"
                      : "border-[#A9CDB8] bg-[#E4EEEA]/80 text-[#123B36]"
                  }`}
                >
                  {speechStatus}
                </div>
              )}

              <textarea
                rows={2}
                value={voiceTranscript}
                onChange={(e) => setVoiceTranscript(e.target.value)}
                placeholder="Live voice transcript appears here (you can also edit it manually)..."
                className="w-full px-3.5 py-2 rounded-xl bg-white/90 border border-[#A9CDB8] text-xs text-[#123B36] placeholder-[#3E615B]/60 focus:outline-none focus:border-[#3E8E7E] resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || uploadingMedia || uploadingAudio}
              className="w-full py-3 rounded-full bg-[#123B36] hover:bg-[#1B4332] disabled:opacity-50 text-white text-sm font-semibold shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Send size={15} />
              {uploadingAudio
                ? "Uploading voice note..."
                : submitting
                ? "Submitting..."
                : requestType === "mission"
                ? "Submit Mission Request"
                : "Submit Requirement Request"}
            </button>
          </form>

          {/* Submitted Requests History */}
          <div className="lg:col-span-2 bg-white/50 backdrop-blur-md border border-white/80 rounded-3xl p-6 space-y-4 shadow-[0_14px_34px_rgba(18,59,54,0.1),inset_0_1px_1px_rgba(255,255,255,0.85)]">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-fraunces font-bold text-[#123B36]">
                My Requests
              </h2>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-white/85 border border-[#A9CDB8] text-[#123B36]">
                {requests.length}
              </span>
            </div>

            {loading ? (
              <p className="text-xs text-[#3E615B]">Loading requests...</p>
            ) : requests.length === 0 ? (
              <div className="bg-white/60 border border-[#A9CDB8]/70 rounded-2xl p-6 text-center text-xs text-[#3E615B]">
                No requests submitted yet. Use the form to report a mission need or supply requirement.
              </div>
            ) : (
              <div className="space-y-3 max-h-[760px] overflow-y-auto pr-1">
                {requests.map((r) => (
                  <div
                    key={r.id}
                    className="bg-white/85 border border-[#A9CDB8]/80 rounded-2xl p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#E4EEEA] border border-[#A9CDB8] text-[#123B36]">
                          {r.request_type === "requirement" ? "Requirement" : "Mission"}
                        </span>
                        {r.urgency && (
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                              URGENCY_BADGE[r.urgency] || URGENCY_BADGE.medium
                            }`}
                          >
                            {r.urgency}
                          </span>
                        )}
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 capitalize text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                          STATUS_BADGE[r.status] || STATUS_BADGE.pending
                        }`}
                      >
                        {r.status === "approved" ? (
                          <CheckCircle2 size={10} />
                        ) : r.status === "rejected" ? (
                          <XCircle size={10} />
                        ) : (
                          <Clock size={10} />
                        )}
                        {r.status}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-[#123B36] leading-snug">
                      {r.title}
                    </h3>

                    {(r.district || r.state || r.address) && (
                      <p className="text-[11px] text-[#3E615B] flex items-center gap-1">
                        <MapPin size={11} className="text-[#3E8E7E] shrink-0" />
                        {[r.address, r.district, r.state].filter(Boolean).join(", ")}
                      </p>
                    )}

                    {r.request_type === "requirement" && r.items_needed && (
                      <p className="text-[11px] text-[#123B36] bg-[#E4EEEA]/70 border border-[#A9CDB8]/60 rounded-lg px-2.5 py-1.5">
                        <span className="font-bold">Items:</span> {r.items_needed}
                      </p>
                    )}

                    {r.request_type === "mission" &&
                      (r.volunteers_needed || r.required_skills) && (
                        <p className="text-[11px] text-[#3E615B]">
                          {r.volunteers_needed
                            ? `Team needed: ${r.volunteers_needed}`
                            : ""}
                          {r.volunteers_needed && r.required_skills ? " • " : ""}
                          {r.required_skills || ""}
                        </p>
                      )}

                    {r.description && (
                      <p className="text-xs text-[#3E615B]">{r.description}</p>
                    )}

                    {Array.isArray(r.media_urls) && r.media_urls.length > 0 && (
                      <div className="grid grid-cols-2 gap-1.5">
                        {r.media_urls.map((m, idx) =>
                          m.type === "video" ? (
                            <video
                              key={idx}
                              src={getMediaUrl(m.url)}
                              controls
                              className="w-full h-24 rounded-lg bg-black object-cover"
                            />
                          ) : (
                            <img
                              key={idx}
                              src={getMediaUrl(m.url)}
                              alt={m.name || "Location"}
                              className="w-full h-24 rounded-lg object-cover border border-[#A9CDB8]/60"
                            />
                          )
                        )}
                      </div>
                    )}

                    {r.voice_audio_url && (
                      <div className="space-y-1.5 bg-[#E4EEEA]/60 border border-[#A9CDB8]/60 rounded-xl p-2.5">
                        <audio
                          src={getMediaUrl(r.voice_audio_url)}
                          controls
                          className="w-full h-8"
                        />
                        {r.voice_transcript && (
                          <p className="text-[11px] text-[#123B36] leading-snug">
                            <span className="font-bold">Transcript: </span>
                            {r.voice_transcript}
                          </p>
                        )}
                      </div>
                    )}

                    {!r.voice_audio_url && r.voice_transcript && (
                      <p className="text-[11px] text-[#123B36] bg-[#E4EEEA]/60 rounded-lg px-2.5 py-1.5">
                        <span className="font-bold">Transcript: </span>
                        {r.voice_transcript}
                      </p>
                    )}

                    {r.review_note && (
                      <p className="text-[11px] text-[#123B36] bg-white border border-[#A9CDB8]/80 rounded-lg px-2.5 py-1.5">
                        <span className="font-bold text-[#3E8E7E]">NGO Note: </span>
                        {r.review_note}
                      </p>
                    )}

                    {r.status === "pending" && (
                      <div className="pt-1 flex justify-end">
                        <button
                          type="button"
                          disabled={withdrawingId === r.id}
                          onClick={() => handleWithdraw(r.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#800020] hover:underline cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 size={11} />
                          {withdrawingId === r.id ? "Withdrawing..." : "Withdraw"}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default VolunteerRequests;
