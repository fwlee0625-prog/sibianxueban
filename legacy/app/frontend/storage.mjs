function recordsKey(scope) {
  return 'sibian-v1-' + scope;
}
function composerDraftKey(scope, record) {
  return (
    'sibian-composer-v1:' +
    JSON.stringify([
      scope,
      record.learnerId || 'unbound',
      record.studentCode,
      record.id,
    ])
  );
}
export function loadCachedRecords(scope) {
  return JSON.parse(localStorage.getItem(recordsKey(scope)) || '[]');
}
export function loadCachedProfile(scope) {
  return localStorage.getItem(recordsKey(scope) + '-profile');
}
export function saveCachedRecords(scope, records, confirmedCode) {
  const key = recordsKey(scope);
  localStorage.setItem(key, JSON.stringify(records));
  if (confirmedCode !== undefined)
    localStorage.setItem(key + '-profile', confirmedCode);
}
export function loadComposerDraft(scope, record) {
  return localStorage.getItem(composerDraftKey(scope, record)) || '';
}
export function saveComposerDraft(scope, record, text) {
  const key = composerDraftKey(scope, record);
  if (text) localStorage.setItem(key, text);
  else localStorage.removeItem(key);
}
