export type InstallationWorldFiles = {
  shared: string;
  sky: string;
  leaves: { oak: string; ash: string; aspen: string };
  sites: { model: string; day: string; night: string }[];
};

export type InstallationWorld = {
  /** Settles when every site has loaded. */
  ready: Promise<unknown>;
  select: (index: number) => void;
  hover: (index: number) => void;
  /**
   * Fly in to the chosen site (true) or back out (false). `side` moves the site off
   * centre, as a share of the screen: { x: 0.2, y: 0 } puts it 20% to the right.
   */
  dive: (into: boolean, side?: { x: number; y: number }) => void;
  /** Start close to the chosen site, without the flight. */
  jump: (side: { x: number; y: number }) => void;
  step: (seconds: number) => void;
  destroy: () => void;
};

export function createInstallationWorld(options: {
  canvas: HTMLCanvasElement;
  /** The element the canvas fills. */
  root: HTMLElement;
  /** The part of it the sites must fit in. */
  stage: HTMLElement;
  /** One label per site, moved with it. */
  labels: HTMLElement[];
  files: InstallationWorldFiles;
  start?: number;
  onPick: (index: number) => void;
  onProgress?: (percent: number) => void;
  /** A site could not load. */
  onError?: (error: unknown) => void;
}): InstallationWorld;
