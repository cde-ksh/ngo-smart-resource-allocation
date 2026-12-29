const BASE_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const parseErrorDetail = async (res, fallbackMessage) => {
  try {
    const body = await res.json();
    if (typeof body?.detail === "string") {
      return body.detail;
    }
    if (Array.isArray(body?.detail) && body.detail[0]?.msg) {
      return body.detail[0].msg;
    }
    if (typeof body?.message === "string") {
      return body.message;
    }
  } catch {
    // ignore JSON parse failure
  }
  return fallbackMessage;
};

const getActiveToken = () => {
  const ngoToken = localStorage.getItem("impactsync_ngo_token");
  const volToken = localStorage.getItem("impactsync_volunteer_token");
  const legacyToken = localStorage.getItem("impactsync_token");
  const path = typeof window !== "undefined" ? window.location.pathname : "";
  if (path.startsWith("/volunteer") || path === "/field-report") {
    return volToken || ngoToken || legacyToken;
  }
  return ngoToken || volToken || legacyToken;
};

const requestJson = async (path, options = {}, fallbackError = "Request failed") => {
  const token = getActiveToken();
  const headers = {
    ...(options.headers || {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  if (!res.ok) {
    const detail = await parseErrorDetail(res, fallbackError);
    throw new Error(detail);
  }
  if (res.status === 204) {
    return null;
  }
  return res.json();
};

export const setStoredToken = (token, role = null) => {
  const key =
    role === "ngo"
      ? "impactsync_ngo_token"
      : role === "volunteer"
      ? "impactsync_volunteer_token"
      : "impactsync_token";
  if (token) {
    localStorage.setItem(key, token);
  } else {
    localStorage.removeItem(key);
  }
};

export const getStoredNgoToken = () =>
  localStorage.getItem("impactsync_ngo_token") ||
  localStorage.getItem("impactsync_token");

export const getStoredVolunteerToken = () =>
  localStorage.getItem("impactsync_volunteer_token") ||
  localStorage.getItem("impactsync_token");

export const revokeToken = async (role = null) => {
  const token =
    role === "ngo"
      ? getStoredNgoToken()
      : role === "volunteer"
      ? getStoredVolunteerToken()
      : getActiveToken();
  if (!token) return;
  try {
    await fetch(`${BASE_URL}/auth/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Ignore network errors on logout; local session will still be cleared.
  } finally {
    if (role === "ngo" || role === "volunteer") {
      setStoredToken(null, role);
    }
  }
};

export const subscribeToEvents = (onUpdate) => {
  if (typeof EventSource === "undefined") return () => {};
  const source = new EventSource(`${BASE_URL}/events`);
  source.onmessage = (event) => {
    if (event.data && event.data !== "connected") {
      onUpdate(event.data);
    }
  };
  return () => source.close();
};

/*
====================================
SESSION STORAGE HELPERS
====================================
*/

export const getStoredNgo = () => {
  try {
    const raw = localStorage.getItem("impactsync_ngo");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const setStoredNgo = (ngo) => {
  if (ngo) {
    localStorage.setItem("impactsync_ngo", JSON.stringify(ngo));
    if (ngo.token) setStoredToken(ngo.token, "ngo");
  } else {
    localStorage.removeItem("impactsync_ngo");
    setStoredToken(null, "ngo");
  }
};

export const getStoredVolunteer = () => {
  try {
    const raw = localStorage.getItem("impactsync_volunteer");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const setStoredVolunteer = (volunteer) => {
  if (volunteer) {
    localStorage.setItem("impactsync_volunteer", JSON.stringify(volunteer));
  } else {
    localStorage.removeItem("impactsync_volunteer");
  }
};

/*
====================================
REQUEST APIs
====================================
*/

export const getRequests = async (ngoId = null) => {
  const qs = ngoId != null ? `?ngo_id=${encodeURIComponent(ngoId)}` : "";
  return requestJson(`/requests/${qs}`, {}, "Failed to fetch requests");
};

export const searchRequests = async (query, ngoId = null) => {
  const ngoParam = ngoId != null ? `&ngo_id=${encodeURIComponent(ngoId)}` : "";
  return requestJson(
    `/requests/search/?q=${encodeURIComponent(query)}${ngoParam}`,
    {},
    "Failed to search requests"
  );
};

export const getMediaUrl = (path) => {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `${BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
};

export const uploadRequestImage = async (file) => {
  const formData = new FormData();
  formData.append("file", file);
  return requestJson(
    "/requests/upload-image",
    {
      method: "POST",
      body: formData,
    },
    "Failed to upload location image"
  );
};

export const createRequest = async (data) =>
  requestJson(
    "/requests/",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
    "Failed to create request"
  );

export const updateRequest = async (id, data) =>
  requestJson(
    `/requests/${id}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
    "Failed to update request"
  );

export const deleteRequest = async (id) =>
  requestJson(
    `/requests/${id}`,
    { method: "DELETE" },
    "Failed to delete request"
  );

/*
====================================
VOLUNTEER APIs
====================================
*/

export const getVolunteers = async () =>
  requestJson("/volunteers/", {}, "Failed to fetch volunteers");

export const getVolunteerById = async (id) =>
  requestJson(`/volunteers/${id}`, {}, "Failed to fetch volunteer profile");

export const createVolunteer = async (data) => {
  const res = await requestJson(
    "/volunteers/",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
    "Failed to register volunteer"
  );
  if (res?.token) setStoredToken(res.token, "volunteer");
  return res;
};

export const updateVolunteer = async (id, data) =>
  requestJson(
    `/volunteers/${id}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
    "Failed to update volunteer profile"
  );

export const getVolunteerRecommendations = async (id) =>
  requestJson(
    `/volunteers/${id}/recommendations`,
    {},
    "Failed to fetch volunteer recommendations"
  );

export const loginVolunteer = async (payload) => {
  const res = await requestJson(
    "/volunteers/login",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "Volunteer login failed"
  );
  if (res?.token) setStoredToken(res.token, "volunteer");
  return res;
};

/*
====================================
SMART ALLOCATION / MATCH / ASSIGN
====================================
*/

export const allocateRequest = async (requestId, volunteerIds = null) =>
  requestJson(
    `/allocation/${requestId}`,
    volunteerIds
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ volunteer_ids: volunteerIds }),
        }
      : { method: "POST" },
    "Smart allocation failed"
  );

export const matchVolunteers = async (requestId) =>
  requestJson(
    `/match-volunteers/${requestId}`,
    {},
    "Failed to match volunteers"
  );

export const assignVolunteer = async (requestId, volunteerId) =>
  requestJson(
    `/assign/${requestId}/${volunteerId}`,
    { method: "POST" },
    "Volunteer assignment failed"
  );

export const getResourceRecommendations = async (resourceId) =>
  requestJson(
    `/resources/${resourceId}/recommendations`,
    {},
    "Failed to fetch supply recommendations"
  );

export const allocateResource = async (resourceId, requestId, quantity) =>
  requestJson(
    `/resources/${resourceId}/allocate/${requestId}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantity: Number(quantity) }),
    },
    "Failed to allocate resource"
  );

export const getResources = async () =>
  requestJson("/resources/", {}, "Failed to fetch resources");

export const createResource = async (data) =>
  requestJson(
    "/resources/",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
    "Failed to add resource"
  );

export const updateResource = async (resourceId, data) =>
  requestJson(
    `/resources/${resourceId}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
    "Failed to update resource"
  );

export const deleteResource = async (resourceId) =>
  requestJson(
    `/resources/${resourceId}`,
    { method: "DELETE" },
    "Failed to delete resource"
  );

export const markFulfilled = async (requestId) =>
  requestJson(
    `/mark-fulfilled/${requestId}`,
    { method: "POST" },
    "Failed to mark request fulfilled"
  );

/*
====================================
NGO APIs
====================================
*/

export const registerNgo = async (payload) =>
  requestJson(
    "/ngos/register",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "NGO registration failed"
  );

export const loginNgo = async (payload) =>
  requestJson(
    "/ngos/login",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "NGO login failed"
  );

export const getNgos = async () =>
  requestJson("/ngos/", {}, "Failed to fetch NGOs");

export const uploadNgoImage = async (file) => {
  const formData = new FormData();
  formData.append("file", file);
  return requestJson(
    "/ngos/upload-image",
    {
      method: "POST",
      body: formData,
    },
    "Failed to upload NGO profile image"
  );
};

export const updateNgo = async (id, data) =>
  requestJson(
    `/ngos/${id}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
    "Failed to update NGO profile"
  );

export const getNgoById = async (id) =>
  requestJson(`/ngos/${id}`, {}, "Failed to fetch NGO profile");

/*
====================================
FIELD REPORT APIs
====================================
*/

export const getFieldReports = async () =>
  requestJson("/field-reports/", {}, "Failed to fetch field reports");

export const uploadFieldReportImage = async (file) => {
  const formData = new FormData();
  formData.append("file", file);
  return requestJson(
    "/field-reports/upload-image",
    {
      method: "POST",
      body: formData,
    },
    "Failed to upload proof photo"
  );
};

export const createFieldReport = async (payload) =>
  requestJson(
    "/field-reports/",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "Failed to submit field report"
  );

/*
====================================
VOLUNTEER REQUEST APIs
(Mission proposals & requirement requests)
====================================
*/

export const getVolunteerRequests = async (statusFilter = null) => {
  const qs = statusFilter ? `?status_filter=${encodeURIComponent(statusFilter)}` : "";
  return requestJson(`/volunteer-requests/${qs}`, {}, "Failed to fetch volunteer requests");
};

export const createVolunteerRequest = async (payload) =>
  requestJson(
    "/volunteer-requests/",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "Failed to submit request"
  );

export const deleteVolunteerRequest = async (id) =>
  requestJson(
    `/volunteer-requests/${id}`,
    { method: "DELETE" },
    "Failed to withdraw request"
  );

export const reviewVolunteerRequest = async (id, payload) =>
  requestJson(
    `/volunteer-requests/${id}/review`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "Failed to review volunteer request"
  );

export const uploadVolunteerRequestMedia = async (file) => {
  const formData = new FormData();
  formData.append("file", file);
  return requestJson(
    "/volunteer-requests/upload-media",
    {
      method: "POST",
      body: formData,
    },
    "Failed to upload media file"
  );
};

export const uploadVolunteerRequestAudio = async (
  fileOrBlob,
  filename = "voice.webm",
  language = "en-IN"
) => {
  const formData = new FormData();
  formData.append("file", fileOrBlob, filename);
  formData.append("language", language);
  return requestJson(
    "/volunteer-requests/upload-audio",
    {
      method: "POST",
      body: formData,
    },
    "Failed to upload voice recording"
  );
};
