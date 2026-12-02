export function toggleSplitBefore(beforePageIds: string[], pageId: string): string[] {
  return beforePageIds.includes(pageId)
    ? beforePageIds.filter((id) => id !== pageId)
    : [...beforePageIds, pageId]
}
