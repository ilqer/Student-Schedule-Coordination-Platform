async function parseBody(response) {
  const text = await response.text().catch(() => '');
  if (!text) {
    return {};
  }

  try {
    return JSON.parse(text);
  } catch {
    return { error: text };
  }
}

function buildHeaders(studentId) {
  return {
    'Content-Type': 'application/json',
    ...(studentId ? { 'X-Student-Id': String(studentId) } : {}),
  };
}

async function requestJson(url, options = {}) {
  let response;
  try {
    response = await fetch(url, options);
  } catch (error) {
    throw new Error(`Could not connect to API: ${error.message}`);
  }

  const body = await parseBody(response);

  if (!response.ok) {
    const message = body.error || `Request failed with ${response.status} ${response.statusText}.`;
    const error = new Error(message);
    error.status = response.status;
    error.body = body;
    throw error;
  }

  return body;
}

export function apiGet(url, studentId) {
  return requestJson(url, {
    headers: buildHeaders(studentId),
  });
}

export function apiPost(url, studentId, payload) {
  return requestJson(url, {
    method: 'POST',
    headers: buildHeaders(studentId),
    body: JSON.stringify(payload || {}),
  });
}

export function apiPut(url, studentId, payload) {
  return requestJson(url, {
    method: 'PUT',
    headers: buildHeaders(studentId),
    body: JSON.stringify(payload || {}),
  });
}

export function apiDelete(url, studentId, payload) {
  return requestJson(url, {
    method: 'DELETE',
    headers: buildHeaders(studentId),
    body: JSON.stringify(payload || {}),
  });
}
