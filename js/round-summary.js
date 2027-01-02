// A "tur" is every ROUND_SIZE answered questions in one sitting. Skips do not count: they have no guess.
// The game itself stays endless; the summary is only one line on the receipt that closes a round.
export const ROUND_SIZE = 10;
// 70 is the "good" tier in scoreTier (within about 1.6x of the real price), and the score is printed
// right above the summary, so "70 puan ve üstü" is the plainest way to say what "yakın" means.
export const CLOSE_SCORE = 70;

// Number + possessive accusative, following how the number is read aloud: 1'ini, 2'sini, 3'ünü, 10'unu.
const ACC = ['', 'ini', 'sini', 'ünü', 'ünü', 'ini', 'sını', 'sini', 'ini', 'unu', 'unu'];

/**
 * Adds a score to the running round. Returns the new round and, when the round just filled up,
 * its summary text (the round then starts again empty).
 */
export function addRoundScore(round, score) {
  const scores = [...(Array.isArray(round) ? round : []), score];
  if (scores.length < ROUND_SIZE) return { round: scores, summary: '' };
  return { round: [], summary: roundSummaryText(scores) };
}

/** "Tur bitti: 10 sorudan 7'sini yakın tahmin ettin." Empty for anything but a full round. */
export function roundSummaryText(scores) {
  if (!Array.isArray(scores) || scores.length !== ROUND_SIZE) return '';
  const close = scores.filter((s) => Number.isFinite(s) && s >= CLOSE_SCORE).length;
  const head = `Tur bitti: ${ROUND_SIZE} sorudan `;
  if (close === 0) return `${head}hiçbirini yakın tahmin edemedin, yeni turda şansın açık olsun.`;
  if (close === ROUND_SIZE) return `${head}hepsini yakın tahmin ettin!`;
  return `${head}${close}'${ACC[close]} yakın tahmin ettin.`;
}
