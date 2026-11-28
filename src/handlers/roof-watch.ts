import { DynamoStore } from "../store/dynamo.js";
import { roofWatch } from "../roof/watch.js";

const store = new DynamoStore(process.env.AI_TABLE ?? "easylink-ai");

/** RoofWatchFn: run on a timer. Marks stuck roof readings as failed and raises an alert. */
export const handler = async () => roofWatch(store);
