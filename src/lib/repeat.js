import { addDays, addMon } from "./dates";

export const repeatDates = (startDate, cadence, count) => Array.from(
  { length: count },
  (_, index) => cadence === "monthly"
    ? addMon(startDate, index)
    : addDays(startDate, index * (cadence === "daily" ? 1 : 7)),
);
