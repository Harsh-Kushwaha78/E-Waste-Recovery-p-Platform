// backend/src/services/cvServiceClient.js
//
// Thin HTTP client to the Python cv-service, mirroring mlServiceClient:
// any unconfigured or unreachable-service failure is wrapped into a typed
// error so routes return a clean 503 instead of crashing.

const { getCvServiceUrl } = require("../utils/serviceUrls");

class CvServiceUnavailableError extends Error {
  constructor(message) {
    super(message);
    this.name = "CvServiceUnavailableError";
  }
}

async function detectComponents(imageBuffer, filename, mimetype) {
  const cvServiceUrl = getCvServiceUrl();
  if (!cvServiceUrl) {
    throw new CvServiceUnavailableError(
      "Computer vision service is not configured in this deployment (optional)."
    );
  }

  const formData = new FormData();
  const blob = new Blob([imageBuffer], { type: mimetype });
  formData.append("image", blob, filename);

  let response;
  try {
    response = await fetch(`${cvServiceUrl}/detect`, {
      method: "POST",
      body: formData,
      signal: AbortSignal.timeout(25000),
    });
  } catch (err) {
    throw new CvServiceUnavailableError(
      `CV service is unreachable. (${err.message})`
    );
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new CvServiceUnavailableError("CV service returned an unexpected response.");
  }

  if (!response.ok) {
    const err = new Error(data.message || "CV service returned an error.");
    err.status = response.status;
    err.cvServiceError = data;
    throw err;
  }

  return data;
}

module.exports = { detectComponents, CvServiceUnavailableError };
