import { createDispatcher, createReceiver, type Receiver } from "@busly/js";
import { lifeEvents } from "@/game/events";
import {
  applyDelta,
  applyPaint,
  cellKey,
  clampLiveness,
  clampSpeed,
  seedBoard,
  step,
} from "@/game/life";
import { readViewport, type Viewport } from "@/game/screen";
import { publishHud, resetWorld, world } from "@/game/world";

type Peer = { id: string; openedAt: number; viewport: Viewport; seen: number };

type DebugApi = {
  generation: number;
  stableAt: number | null;
  speed: number;
  liveness: number;
  master: boolean;
  windows: number;
  gameId: number;
  alive: number;
  keys: () => number[];
  has: (x: number, y: number) => boolean;
  paint: (x: number, y: number, alive: boolean) => void;
};

const STALE_MS = 1600;
const PRESENCE_MS = 400;
const SNAPSHOT_MS = 2000;
const GRACE_MS = 180;

const g = globalThis as { __latticeStop?: () => void };

let myId = "";
let myOpenedAt = 0;
let readyAt = 0;
let acc = 0;
let lastPresence = 0;
let lastSnapshot = 0;
let lastSnapshotRequest = 0;
let lastFrameAt = 0;
let newGameQueued = false;

const peers = new Map<string, Peer>();
const pending = new Map<number, boolean>();

let bus: ReturnType<typeof createDispatcher<typeof lifeEvents>> | null = null;
let receiver: Receiver | null = null;
let watchdog: ReturnType<typeof setInterval> | null = null;

function livePeers(now = performance.now()): Peer[] {
  const list: Peer[] = [];
  for (const peer of peers.values()) {
    if (now - peer.seen <= STALE_MS) list.push(peer);
  }
  return list;
}

export function getPeers(): Peer[] {
  return livePeers();
}

export function getSelfId(): string {
  return myId;
}

function electedId(): string {
  const list = livePeers();
  if (list.length === 0) return myId;
  list.sort((a, b) => a.openedAt - b.openedAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return list[0]?.id ?? myId;
}

function refreshRole() {
  const master = electedId() === myId;
  const was = world.isMaster;
  world.isMaster = master;
  if (was && !master) requestSnapshot();
  publishHud(Math.max(1, livePeers().length));
}

function notePeer(id: string, openedAt: number, viewport?: Viewport) {
  const now = performance.now();
  const prev = peers.get(id);
  peers.set(id, {
    id,
    openedAt,
    viewport: viewport ?? prev?.viewport ?? { x: 0, y: 0, w: 0, h: 0 },
    seen: now,
  });
}

function regions(): Viewport[] {
  const list: Viewport[] = [];
  for (const peer of livePeers()) {
    if (peer.viewport.w >= 2 && peer.viewport.h >= 2) list.push(peer.viewport);
  }
  if (list.length === 0 && world.viewport.w >= 2) list.push(world.viewport);
  return list;
}

function broadcastSnapshot() {
  if (!bus || !world.isMaster || world.gameId === 0) return;
  lastSnapshot = performance.now();
  bus.snapshot({
    openedAt: myOpenedAt,
    gameId: world.gameId,
    generation: world.generation,
    stableAt: world.stableAt,
    speed: world.speed,
    liveness: world.liveness,
    cells: [...world.cells],
  });
}

function beginGame() {
  if (!bus) return;
  const vp = readViewport();
  world.viewport = vp;
  if (vp.w < 2 || vp.h < 2) {
    newGameQueued = true;
    return;
  }
  notePeer(myId, myOpenedAt, vp);
  world.cells = seedBoard(regions(), world.liveness);
  world.generation = 0;
  world.stableAt = null;
  world.gameId = Date.now() * 1000 + Math.floor(Math.random() * 1000);
  acc = 0;
  publishHud(Math.max(1, livePeers().length));
  broadcastSnapshot();
  syncDebug();
}

function stepMaster() {
  if (!bus) return;
  const result = step(world.cells);
  if (!result.changed) {
    world.stableAt = world.generation;
    publishHud(Math.max(1, livePeers().length));
    bus.stabilized({ gameId: world.gameId, generation: world.generation });
    syncDebug();
    return;
  }
  world.cells = result.next;
  world.generation += 1;
  publishHud(Math.max(1, livePeers().length));
  bus.advanced({
    gameId: world.gameId,
    generation: world.generation,
    births: result.births,
    deaths: result.deaths,
  });
  syncDebug();
}

function simulate(dt: number) {
  if (!world.isMaster || world.gameId === 0 || world.stableAt !== null) return;
  acc += Math.min(Math.max(dt, 0), 0.25);
  const interval = 1 / world.speed;
  let guard = 0;
  while (acc >= interval && guard < 3) {
    acc -= interval;
    stepMaster();
    guard += 1;
    if (world.stableAt !== null) break;
  }
  if (acc > interval) acc = 0;
}

function maybePresence(force = false) {
  if (!bus || !myId) return;
  const now = performance.now();
  if (!force && now - lastPresence < PRESENCE_MS) return;
  lastPresence = now;
  const viewport = world.viewport.w > 0 ? world.viewport : readViewport();
  world.viewport = viewport;
  notePeer(myId, myOpenedAt, viewport);
  bus.presence({ id: myId, openedAt: myOpenedAt, viewport });
  refreshRole();
}

function maybePeriodicSnapshot() {
  if (!world.isMaster || world.gameId === 0) return;
  if (performance.now() - lastSnapshot < SNAPSHOT_MS) return;
  broadcastSnapshot();
}

function requestSnapshot() {
  if (!bus || world.isMaster) return;
  const now = performance.now();
  if (now - lastSnapshotRequest < 250) return;
  lastSnapshotRequest = now;
  bus.requestSnapshot({ id: myId });
}

function sweep() {
  const now = performance.now();
  let dropped = false;
  for (const [id, peer] of peers) {
    if (id !== myId && now - peer.seen > STALE_MS) {
      peers.delete(id);
      dropped = true;
    }
  }
  if (dropped) refreshRole();
}

export function setSpeedNow(speed: number) {
  world.speed = clampSpeed(speed);
  publishHud(Math.max(1, peers.size || 1, livePeers().length));
}

export function setLivenessNow(liveness: number) {
  world.liveness = clampLiveness(liveness);
  publishHud(Math.max(1, peers.size || 1, livePeers().length));
}

export function queuePaint(key: number, alive: boolean) {
  if (world.gameId === 0) return;
  pending.set(key, alive);
}

export function flushPaint() {
  if (!bus || pending.size === 0 || world.gameId === 0) return;
  const on: number[] = [];
  const off: number[] = [];
  for (const [key, alive] of pending) (alive ? on : off).push(key);
  pending.clear();
  if (world.isMaster) {
    applyPaint(world.cells, on, off);
    world.stableAt = null;
    publishHud(Math.max(1, livePeers().length));
    bus.paintApplied({
      gameId: world.gameId,
      generation: world.generation,
      on,
      off,
    });
    syncDebug();
    return;
  }
  bus.paintRequest({ on, off });
}

function tryStart() {
  if (!world.isMaster || performance.now() < readyAt) return;
  if (world.gameId !== 0 && !newGameQueued) return;
  newGameQueued = false;
  beginGame();
}

/** Called once per animation frame from the board. */
export function frame(dt: number) {
  lastFrameAt = performance.now();
  maybePresence(false);
  flushPaint();
  tryStart();
  simulate(dt);
  maybePeriodicSnapshot();
  syncDebug();
}

function syncDebug() {
  if (typeof window === "undefined") return;
  const api: DebugApi = {
    get generation() {
      return world.generation;
    },
    get stableAt() {
      return world.stableAt;
    },
    get speed() {
      return world.speed;
    },
    get liveness() {
      return world.liveness;
    },
    get master() {
      return world.isMaster;
    },
    get windows() {
      return livePeers().length;
    },
    get gameId() {
      return world.gameId;
    },
    get alive() {
      return world.cells.size;
    },
    keys: () => [...world.cells],
    has: (x, y) => world.cells.has(cellKey(x, y)),
    paint: (x, y, alive) => {
      queuePaint(cellKey(x, y), alive);
      flushPaint();
    },
  };
  window.__lattice = api;
}

function onLeave() {
  bus?.leave({ id: myId });
}

export function startEngine(): () => void {
  g.__latticeStop?.();

  resetWorld();
  peers.clear();
  pending.clear();
  acc = 0;
  newGameQueued = false;
  lastPresence = 0;
  lastSnapshot = 0;
  lastSnapshotRequest = 0;

  myId = crypto.randomUUID();
  myOpenedAt = performance.timeOrigin;
  readyAt = performance.now() + GRACE_MS;
  world.viewport = readViewport();
  notePeer(myId, myOpenedAt, world.viewport);

  bus = createDispatcher(lifeEvents, { source: myId });
  receiver = createReceiver();
  const current = bus;

  receiver.on(lifeEvents.presence, ({ payload }) => {
    notePeer(payload.id, payload.openedAt, payload.viewport);
    refreshRole();
    if (!world.isMaster && world.gameId === 0) requestSnapshot();
  });

  receiver.on(lifeEvents.leave, ({ payload }) => {
    if (payload.id === myId) return;
    peers.delete(payload.id);
    refreshRole();
    if (world.isMaster && world.gameId === 0 && performance.now() >= readyAt) beginGame();
  });

  receiver.on(lifeEvents.setSpeed, ({ payload }) => {
    world.speed = clampSpeed(payload.speed);
    publishHud(Math.max(1, livePeers().length));
  });

  receiver.on(lifeEvents.setLiveness, ({ payload }) => {
    world.liveness = clampLiveness(payload.liveness);
    publishHud(Math.max(1, livePeers().length));
  });

  receiver.on(lifeEvents.newGame, ({ payload }) => {
    world.speed = clampSpeed(payload.speed);
    world.liveness = clampLiveness(payload.liveness);
    publishHud(Math.max(1, livePeers().length));
    if (!world.isMaster) return;
    newGameQueued = true;
    tryStart();
  });

  receiver.on(lifeEvents.snapshot, (event) => {
    if (event.source === myId) return;
    notePeer(event.source, event.payload.openedAt);
    if (electedId() !== event.source) return;
    const payload = event.payload;
    if (
      world.authorityId === event.source &&
      world.gameId !== 0 &&
      payload.gameId < world.gameId
    ) {
      return;
    }
    if (payload.gameId === world.gameId && payload.generation < world.generation) return;
    world.authorityId = event.source;
    world.gameId = payload.gameId;
    world.generation = payload.generation;
    world.stableAt = payload.stableAt;
    world.speed = clampSpeed(payload.speed);
    world.liveness = clampLiveness(payload.liveness);
    world.cells = new Set(payload.cells);
    acc = 0;
    refreshRole();
    syncDebug();
  });

  receiver.on(lifeEvents.advanced, (event) => {
    if (event.source === myId || world.isMaster) return;
    if (electedId() !== event.source) {
      requestSnapshot();
      return;
    }
    const payload = event.payload;
    if (payload.gameId !== world.gameId || payload.generation !== world.generation + 1) {
      requestSnapshot();
      return;
    }
    applyDelta(world.cells, payload.births, payload.deaths);
    world.generation = payload.generation;
    world.stableAt = null;
    publishHud(Math.max(1, livePeers().length));
    syncDebug();
  });

  receiver.on(lifeEvents.stabilized, (event) => {
    if (event.source === myId || world.isMaster) return;
    if (electedId() !== event.source) return;
    const payload = event.payload;
    if (payload.gameId !== world.gameId || payload.generation !== world.generation) {
      requestSnapshot();
      return;
    }
    world.stableAt = payload.generation;
    publishHud(Math.max(1, livePeers().length));
    syncDebug();
  });

  receiver.on(lifeEvents.paintRequest, (event) => {
    if (!world.isMaster || world.gameId === 0 || !current) return;
    applyPaint(world.cells, event.payload.on, event.payload.off);
    world.stableAt = null;
    publishHud(Math.max(1, livePeers().length));
    current.paintApplied({
      gameId: world.gameId,
      generation: world.generation,
      on: event.payload.on,
      off: event.payload.off,
    });
    syncDebug();
  });

  receiver.on(lifeEvents.paintApplied, (event) => {
    if (event.source === myId || world.isMaster) return;
    if (electedId() !== event.source) return;
    const payload = event.payload;
    if (payload.gameId !== world.gameId || payload.generation !== world.generation) {
      requestSnapshot();
      return;
    }
    applyPaint(world.cells, payload.on, payload.off);
    world.stableAt = null;
    publishHud(Math.max(1, livePeers().length));
    syncDebug();
  });

  receiver.on(lifeEvents.requestSnapshot, (event) => {
    if (!world.isMaster || event.payload.id === myId) return;
    broadcastSnapshot();
  });

  const onHide = () => onLeave();
  window.addEventListener("pagehide", onHide);
  const onResize = () => {
    world.viewport = readViewport();
    maybePresence(true);
  };
  window.addEventListener("resize", onResize);

  maybePresence(true);
  lastFrameAt = performance.now();
  syncDebug();

  watchdog = setInterval(() => {
    sweep();
    maybePresence(false);
    tryStart();
    const lag = performance.now() - lastFrameAt;
    if (lag > 350) {
      const dt = Math.min(0.25, lag / 1000);
      lastFrameAt = performance.now();
      flushPaint();
      simulate(dt);
      maybePeriodicSnapshot();
      syncDebug();
    }
  }, 200);

  const stop = () => {
    window.removeEventListener("pagehide", onHide);
    window.removeEventListener("resize", onResize);
    if (watchdog !== null) clearInterval(watchdog);
    watchdog = null;
    onLeave();
    receiver?.dispose();
    receiver = null;
    bus = null;
    if (typeof window !== "undefined") delete window.__lattice;
    if (g.__latticeStop === stop) g.__latticeStop = undefined;
  };

  g.__latticeStop = stop;
  return stop;
}

declare global {
  interface Window {
    __lattice?: DebugApi;
  }
}
