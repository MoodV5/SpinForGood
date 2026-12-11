import { SlotLog } from './gameState';

/** Cumulative actual donations at the end of each local calendar day. */
export function getDonationHistory(logs: SlotLog[], now = new Date(), days = 14) {
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(now);
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - days + 1 + index);
    const end = new Date(date);
    end.setDate(end.getDate() + 1);
    return {
      date: `${date.getMonth() + 1}/${date.getDate()}`,
      amount: logs.reduce((total, log) =>
        log.timestamp < end ? total + log.donation : total, 0),
    };
  });
}
