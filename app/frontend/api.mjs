function sendJson(path, method, payload) {
  return fetch(path, {
    method,
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
}
export const fetchStatus = () => fetch('/api/status');
export const fetchRecords = () => fetch('/api/records');
export const putRecord = (payload) => sendJson('/api/records', 'PUT', payload);
export const postChat = (payload) => sendJson('/api/chat', 'POST', payload);
export const redeemRecoveryCode = (payload) =>
  sendJson('/api/recovery', 'POST', payload);
export const fetchTeacherRecords = () =>
  fetch('/api/teacher/records', {
    cache: 'no-store',
  });
export const postTeacherLogin = (payload) =>
  sendJson('/api/auth/login', 'POST', payload);
export const postTeacherLogout = () =>
  fetch('/api/auth/logout', {
    method: 'POST',
  });
export const postTeacherRecovery = (payload) =>
  sendJson('/api/teacher/recovery', 'POST', payload);
