export type HomeView = "home" | "roof" | "money" | "drive" | "power" | "door" | "clean" | "shop";
export type HomeFlow = { solar?: boolean; home?: boolean; car?: boolean; grid?: number };
export type HomeState = {
  view?: HomeView;
  /** Panels on the roof (the model holds 48). */
  panels?: number;
  /** Show them as a blue plan instead of real panels. */
  plan?: boolean;
  /** 1 = day, 0 = night. */
  light?: number;
  /** Showroom item: panel, inverter, battery, EV charger, heat pump. */
  item?: number;
  flow?: HomeFlow;
  /** Drones washing the panels, dusty to clean. */
  care?: boolean;
};
export type HomeWorld = {
  ready: Promise<unknown>;
  set: (state: HomeState) => void;
  project: (metres: [number, number, number]) => [number, number];
  pause: (paused: boolean) => void;
  step: (seconds: number) => void;
  destroy: () => void;
};
export function createHomeWorld(options: {
  canvas: HTMLCanvasElement;
  root: HTMLElement;
  /** The free part of `root` the subject must fit in, px. */
  area: () => { x: number; y: number; w: number; h: number };
  files: { model: string; day: string; night: string; shared: string; sky: string; leaves: { oak: string; ash: string; aspen: string } };
  onProgress?: (percent: number) => void;
  onFrame?: () => void;
  /** Panels washed so far on this pass. */
  onWash?: (washed: number, total: number) => void;
}): HomeWorld;
