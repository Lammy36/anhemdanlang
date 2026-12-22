/** Vanilla shows the christmas panorama on Dec 24-26 */
export const isChristmasPanorama = (date = new Date()) => date.getMonth() === 11 && date.getDate() >= 24 && date.getDate() <= 26
