import { User } from "../models/User.js";
import { Counter } from "../models/Counter.js";

async function maxNumericId() {
  const u = await User.findOne().sort({ numericId: -1 }).select("numericId").lean();
  return u?.numericId ?? 0;
}

/**
 * Следующий numeric id: счётчик не ниже max(User.numericId), затем +1.
 */
export async function nextUserNumericId() {
  const max = await maxNumericId();
  let c = await Counter.findById("user");
  if (!c) {
    await Counter.create({ _id: "user", seq: max });
    c = await Counter.findById("user");
  } else if (c.seq < max) {
    c.seq = max;
    await c.save();
  }
  c = await Counter.findByIdAndUpdate("user", { $inc: { seq: 1 } }, { new: true });
  return c.seq;
}
