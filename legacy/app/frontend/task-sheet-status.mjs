export function getDraftStatus(syncStatus, hasPendingChanges) {
  switch (syncStatus) {
    case '同步失败':
    case '仅本机保存':
      return '同步失败 · 未提交';
    case '连接失败':
      return '尚未同步 · 未提交';
    case '保存中':
      return '正在保存 · 未提交';
  }

  if (hasPendingChanges) return '修改待保存 · 未提交';
  if (syncStatus === '已同步') return '已自动保存 · 未提交';
  return '尚未同步 · 未提交';
}

export function getLessonStatus(recordStatus, draftStatus) {
  if (recordStatus === 'submitted') return '本课已提交';
  if (recordStatus === 'empty') return '先写初答，再开始交流';
  return draftStatus;
}

export function getTaskSheetStatus(recordStatus, draftStatus) {
  return recordStatus === 'submitted' ? '已提交' : draftStatus;
}
