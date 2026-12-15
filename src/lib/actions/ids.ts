// Next ids for new rows: deals D31, D32...; properties P031, P032...
export function nextDealId(existing: string[]): string {
  return "D" + String(maxNumber(existing) + 1).padStart(2, "0");
}

export function nextPropertyId(existing: string[]): string {
  return "P" + String(maxNumber(existing) + 1).padStart(3, "0");
}

function maxNumber(ids: string[]): number {
  return ids.reduce((max, id) => Math.max(max, Number(id.slice(1)) || 0), 0);
}
