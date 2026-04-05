/** Битва смайликов: очки только на сервере */

export const POINTS = {
  text: 1,
  voice: 2,
  video: 3,
  file: 1,
  call: 5,
};

export function pointsForType(type) {
  return POINTS[type] ?? 0;
}
