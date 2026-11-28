import { ActionService } from "./actions/service.js";
import { AwsMessaging, FakeMessaging, FakeFileLinks, S3FileLinks, type Messaging, type FileLinks } from "./actions/ports.js";
import { AiRuntime } from "./ai/runtime.js";
import { BedrockModel, FakeModel, type ModelClient } from "./ai/model.js";
import { FakeBackend, HttpBackend, SERVICE_ACCOUNT, serviceLogin, type Backend } from "./backend/client.js";
import { EventBridgeBus, MemoryBus, type EventBus } from "./bus/bus.js";
import { FileClassifier, AnyFileBytes, type FileBytes } from "./files/classify.js";
import { DynamoStore } from "./store/dynamo.js";
import { MemoryStore } from "./store/memory.js";
import type { Store } from "./store/types.js";
import { OverlayBackend } from "./backend/overlay.js";
import { Relations } from "./access/relations.js";
import { JobService } from "./jobs/service.js";
import { TimelineWriter } from "./history/timeline.js";
import { BraveWebSearch, ContactFinder, FakeWebSearch, type WebSearch } from "./contacts/finder.js";
import { InvokeCommand, LambdaClient } from "@aws-sdk/client-lambda";
import { processRoofReading } from "./roof/readings.js";
import { MemoryRoofImages, S3RoofImages, type RoofImages } from "./roof/images.js";

let lambda: LambdaClient | null = null;
const lambdaClient = () => (lambda ??= new LambdaClient({ region: process.env.AWS_REGION ?? "ap-southeast-2" }));

export type Container = {
  store: Store;
  bus: EventBus;
  backend: Backend;
  messaging: Messaging;
  files: FileLinks;
  model: ModelClient;
  /** The same client with another smart model (roof model tests). */
  modelFor: (smartModelId: string) => ModelClient;
  actions: ActionService;
  runtime: AiRuntime;
  classifier: FileClassifier;
  contacts: ContactFinder | null;
  relations: Relations;
  timeline: TimelineWriter;
  serviceToken: string;
  /** Shared secret the Next.js server uses to forward visitor events. */
  ingestKey: string;
  /** Reads stored files back (documents, roof images). */
  bytes: FileBytes;
  /** Roof images waiting for the background reader (the platform's own bucket). */
  roofImages: RoofImages;
  /** Hands a roof reading to the background reader (RoofFacesFn in AWS; inline locally and in tests). */
  dispatchRoofReading: (id: string) => Promise<void>;
};

export function buildContainer(
  over: Partial<Pick<Container, "store" | "bus" | "backend" | "messaging" | "files" | "model" | "dispatchRoofReading" | "roofImages">> & { bytes?: FileBytes; web?: WebSearch; serviceToken?: string; ingestKey?: string; now?: () => Date } = {},
): Container {
  const local = process.env.AI_MODE === "local";
  const store = over.store ?? (local ? new MemoryStore() : new DynamoStore(process.env.AI_TABLE ?? "easylink-ai"));
  const bus = over.bus ?? (local ? new MemoryBus() : new EventBridgeBus());
  // Partners (and any type marked storedIn "ai") come from the AI store until the backend has them.
  const backend = new OverlayBackend(over.backend ?? (local ? new FakeBackend() : new HttpBackend()), store);
  const messaging = over.messaging ?? (local ? new FakeMessaging() : new AwsMessaging());
  const files = over.files ?? (local ? new FakeFileLinks() : new S3FileLinks());
  const model = over.model ?? (local ? new FakeModel() : new BedrockModel());
  const serviceToken = over.serviceToken ?? (serviceLogin() ? SERVICE_ACCOUNT : process.env.AI_SERVICE_TOKEN) ?? (local ? "svc-local" : "");
  const ingestKey = over.ingestKey ?? process.env.EVENT_INGEST_KEY ?? (local ? "ingest-local" : "");
  if (!serviceToken) throw new Error("AI_SERVICE_TOKEN is not set");
  const bytes = over.bytes ?? new AnyFileBytes();
  const web = over.web ?? (process.env.SEARCH_API_KEY ? new BraveWebSearch() : local ? new FakeWebSearch() : undefined);
  const contacts = web ? new ContactFinder({ web, model, backend, store, serviceToken, now: over.now }) : null;
  const relations = new Relations({ store, backend, serviceToken });
  let jobsSvc: JobService | null = null;
  const actions = new ActionService({ store, bus, backend, messaging, files, serviceToken, bytes, contacts: contacts ?? undefined, relations, now: over.now, jobs: () => jobsSvc! });
  const classifier = new FileClassifier({ model, backend, actions, store, bytes, serviceToken });
  const runtime = new AiRuntime({ store, actions, model, classifier, now: over.now });
  const timeline = new TimelineWriter({ store, backend, serviceToken });
  // In local mode the bus delivers straight to history and the AI runtime (EventBridge → SQS → Lambda in AWS).
  if (bus instanceof MemoryBus) {
    bus.subscribe((e) => timeline.index(e).then(() => undefined, (err) => console.error("timeline", err)));
    bus.subscribe((e) => void runtime.handle(e));
  }
  const roofImages = over.roofImages ?? (process.env.ROOF_IMAGES_BUCKET && !local ? new S3RoofImages() : new MemoryRoofImages());
  const roofFn = process.env.ROOF_FACES_FN;
  const dispatchRoofReading =
    over.dispatchRoofReading ??
    (roofFn && !local
      ? async (id: string) => {
          // Fire and forget: RoofFacesFn has the time the API doesn't (29 s).
          await lambdaClient().send(new InvokeCommand({ FunctionName: roofFn, InvocationType: "Event", Payload: Buffer.from(JSON.stringify({ id })) }));
        }
      : async (id: string) => {
          await processRoofReading(c, id);
        });
  const modelFor = (smartModelId: string): ModelClient =>
    over.model ?? (local ? new FakeModel() : new BedrockModel({ fast: process.env.MODEL_FAST_ID ?? "", smart: smartModelId }));
  const c: Container = { store, bus, backend, messaging, files, model, modelFor, actions, runtime, classifier, contacts, relations, timeline, serviceToken, ingestKey, bytes, roofImages, dispatchRoofReading };
  jobsSvc = new JobService(c);
  return c;
}
