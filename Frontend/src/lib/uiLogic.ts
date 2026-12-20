export const CONCEPT_CANVAS_WIDTH = 540;
export const CONCEPT_CANVAS_HEIGHT = 460;
export const CONCEPT_NODE_MIN_X = 20;
export const CONCEPT_NODE_MAX_X = 520;
export const CONCEPT_NODE_MIN_Y = 20;
export const CONCEPT_NODE_MAX_Y = 440;

export function clientPointToConceptCanvas(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number }
): { x: number; y: number } {
  const width = rect.width || CONCEPT_CANVAS_WIDTH;
  const height = rect.height || CONCEPT_CANVAS_HEIGHT;
  const x = ((clientX - rect.left) / width) * CONCEPT_CANVAS_WIDTH;
  const y = ((clientY - rect.top) / height) * CONCEPT_CANVAS_HEIGHT;
  return {
    x: Math.round(Math.max(CONCEPT_NODE_MIN_X, Math.min(CONCEPT_NODE_MAX_X, x))),
    y: Math.round(Math.max(CONCEPT_NODE_MIN_Y, Math.min(CONCEPT_NODE_MAX_Y, y))),
  };
}

export function formatQuizTimeLimit(seconds: number): string {
  const safeSeconds = Math.max(1, Math.round(seconds || 60));
  if (safeSeconds % 60 === 0) {
    const minutes = safeSeconds / 60;
    return `${minutes} ${minutes === 1 ? 'Minute' : 'Minutes'}`;
  }
  if (safeSeconds < 60) {
    return `${safeSeconds} ${safeSeconds === 1 ? 'Second' : 'Seconds'}`;
  }
  const minutes = Math.floor(safeSeconds / 60);
  const remainder = safeSeconds % 60;
  return `${minutes}m ${remainder}s`;
}

export function splitSearchExcerpt(
  matchSegment: string,
  highlightText: string
): [string, string, string] {
  const match = highlightText.trim();
  if (!match) return [matchSegment, '', ''];
  const normalizedSegment = matchSegment.toLowerCase();
  const normalizedMatch = match.toLowerCase();
  const index = normalizedSegment.indexOf(normalizedMatch);
  if (index === -1 || normalizedSegment.slice(index, index + match.length) !== normalizedMatch) {
    return [matchSegment, '', ''];
  }
  return [
    matchSegment.slice(0, index),
    matchSegment.slice(index, index + match.length),
    matchSegment.slice(index + match.length),
  ];
}
