import { foodCount, linkedFoodCount } from "./counts";
import { triggers } from "./search";

// Idempotent, so that `search:rebuild` can count the records from before the count.
triggers.register("foods", foodCount.idempotentTrigger());
triggers.register("ingredients", linkedFoodCount.idempotentTrigger());

/** Everything that follows from a write. `functions.ts` adds it to each `ctx.db`. */
export { triggers };
