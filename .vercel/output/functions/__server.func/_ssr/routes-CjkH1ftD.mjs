import { r as __toESM } from "../_runtime.mjs";
import { n as BusProvider, r as require_react, t as useBusDispatch } from "../_libs/busly__react+react.mjs";
import { n as createDispatcher, t as createReceiver } from "../_libs/busly__js.mjs";
import { n as type, t as eventGroup } from "../_libs/busly__events.mjs";
import { y as require_jsx_runtime } from "../_libs/@tanstack/react-router+[...].mjs";
import { n as SlidersHorizontal } from "../_libs/lucide-react.mjs";
// node_modules/.nitro/vite/services/ssr/assets/routes-CjkH1ftD.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
/** Cross-tab contract. Payloads stay structured-cloneable for BroadcastChannel. */
var lifeEvents = eventGroup({
	source: "Lattice",
	events: {
		presence: /* @__PURE__ */ type(),
		leave: /* @__PURE__ */ type(),
		setSpeed: /* @__PURE__ */ type(),
		setLiveness: /* @__PURE__ */ type(),
		newGame: /* @__PURE__ */ type(),
		snapshot: /* @__PURE__ */ type(),
		advanced: /* @__PURE__ */ type(),
		stabilized: /* @__PURE__ */ type(),
		paintRequest: /* @__PURE__ */ type(),
		paintApplied: /* @__PURE__ */ type(),
		requestSnapshot: /* @__PURE__ */ type()
	}
});
/**
* Content-viewport origin in screen CSS pixels.
* Side borders split the extra width; the rest of the chrome sits on top.
* Every window uses the same function, so shared screen pixels map to one cell.
*/
function contentOrigin(m) {
	const outerW = m.outerWidth > 0 ? m.outerWidth : m.innerWidth;
	const outerH = m.outerHeight > 0 ? m.outerHeight : m.innerHeight;
	const side = Math.max(0, outerW - m.innerWidth) / 2;
	const chromeY = Math.max(0, outerH - m.innerHeight - side);
	return {
		x: Math.round(m.screenX + side),
		y: Math.round(m.screenY + chromeY)
	};
}
function cellIndex(originX, originY, localX, localY) {
	return {
		x: Math.floor((originX + localX) / 20),
		y: Math.floor((originY + localY) / 20)
	};
}
function readViewport() {
	const sx = Number.isFinite(window.screenX) ? window.screenX : window.screenLeft;
	const sy = Number.isFinite(window.screenY) ? window.screenY : window.screenTop;
	const origin = contentOrigin({
		screenX: sx || 0,
		screenY: sy || 0,
		outerWidth: window.outerWidth,
		outerHeight: window.outerHeight,
		innerWidth: window.innerWidth,
		innerHeight: window.innerHeight
	});
	return {
		x: origin.x,
		y: origin.y,
		w: window.innerWidth,
		h: window.innerHeight
	};
}
var BIAS = 1 << 20;
var STRIDE = 1 << 21;
function cellKey(x, y) {
	return (x + BIAS) * STRIDE + (y + BIAS);
}
function cellXY(key) {
	return [Math.floor(key / STRIDE) - BIAS, key % STRIDE - BIAS];
}
function clampSpeed(n) {
	if (!Number.isFinite(n)) return 5;
	return Math.min(10, Math.max(1, Math.round(n)));
}
function clampLiveness(n) {
	if (!Number.isFinite(n)) return 30;
	return Math.min(100, Math.max(1, Math.round(n)));
}
/** B3/S23 on an infinite sparse board. Does not mutate `alive`. */
function step(alive) {
	const counts = /* @__PURE__ */ new Map();
	for (const key of alive) {
		const [x, y] = cellXY(key);
		for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
			if (dx === 0 && dy === 0) continue;
			const neighbor = cellKey(x + dx, y + dy);
			counts.set(neighbor, (counts.get(neighbor) ?? 0) + 1);
		}
	}
	const next = /* @__PURE__ */ new Set();
	const births = [];
	for (const [key, count] of counts) {
		const live = alive.has(key);
		if (count === 3 || count === 2 && live) {
			next.add(key);
			if (!live) births.push(key);
		}
	}
	const deaths = [];
	for (const key of alive) if (!next.has(key)) deaths.push(key);
	return {
		next,
		births,
		deaths,
		changed: births.length > 0 || deaths.length > 0
	};
}
function applyDelta(cells, births, deaths) {
	for (const key of deaths) cells.delete(key);
	for (const key of births) cells.add(key);
}
function applyPaint(cells, on, off) {
	for (const key of off) cells.delete(key);
	for (const key of on) cells.add(key);
}
var SEED_MARGIN = 8;
/** Random soup over the union of portal rectangles. Overlaps are rolled once. */
function seedBoard(regions, liveness, random = Math.random) {
	const cells = /* @__PURE__ */ new Set();
	const seen = /* @__PURE__ */ new Set();
	const density = clampLiveness(liveness);
	for (const region of regions) {
		if (!Number.isFinite(region.x) || !Number.isFinite(region.y)) continue;
		if (region.w < 2 || region.h < 2 || region.w > 12e3 || region.h > 12e3) continue;
		const x0 = Math.floor(region.x / 20) - SEED_MARGIN;
		const y0 = Math.floor(region.y / 20) - SEED_MARGIN;
		const x1 = Math.ceil((region.x + region.w) / 20) + SEED_MARGIN;
		const y1 = Math.ceil((region.y + region.h) / 20) + SEED_MARGIN;
		for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
			const key = cellKey(x, y);
			if (seen.has(key)) continue;
			seen.add(key);
			if (random() * 100 < density) cells.add(key);
		}
	}
	return cells;
}
var INITIAL = {
	generation: 0,
	stableAt: null,
	speed: 5,
	liveness: 30,
	master: true,
	windows: 1,
	alive: 0,
	linked: false
};
var world = {
	gameId: 0,
	generation: 0,
	stableAt: null,
	speed: INITIAL.speed,
	liveness: INITIAL.liveness,
	isMaster: true,
	cells: /* @__PURE__ */ new Set(),
	viewport: {
		x: 0,
		y: 0,
		w: 0,
		h: 0
	},
	authorityId: ""
};
var hud = INITIAL;
var subs = /* @__PURE__ */ new Set();
function getHud() {
	return hud;
}
function subscribeHud(cb) {
	subs.add(cb);
	return () => {
		subs.delete(cb);
	};
}
function publishHud(windows) {
	const next = {
		generation: world.generation,
		stableAt: world.stableAt,
		speed: world.speed,
		liveness: world.liveness,
		master: world.isMaster,
		windows,
		alive: world.cells.size,
		linked: world.gameId !== 0
	};
	if (next.generation === hud.generation && next.stableAt === hud.stableAt && next.speed === hud.speed && next.liveness === hud.liveness && next.master === hud.master && next.windows === hud.windows && next.alive === hud.alive && next.linked === hud.linked) return;
	hud = next;
	for (const sub of subs) sub();
}
function resetWorld() {
	world.gameId = 0;
	world.generation = 0;
	world.stableAt = null;
	world.speed = INITIAL.speed;
	world.liveness = INITIAL.liveness;
	world.isMaster = true;
	world.cells = /* @__PURE__ */ new Set();
	world.viewport = {
		x: 0,
		y: 0,
		w: 0,
		h: 0
	};
	world.authorityId = "";
	hud = { ...INITIAL };
	for (const sub of subs) sub();
}
var STALE_MS = 1600;
var PRESENCE_MS = 400;
var SNAPSHOT_MS = 2e3;
var GRACE_MS = 180;
var g = globalThis;
var myId = "";
var myOpenedAt = 0;
var readyAt = 0;
var acc = 0;
var lastPresence = 0;
var lastSnapshot = 0;
var lastSnapshotRequest = 0;
var lastFrameAt = 0;
var newGameQueued = false;
var peers = /* @__PURE__ */ new Map();
var pending = /* @__PURE__ */ new Map();
var bus = null;
var receiver = null;
var watchdog = null;
function livePeers(now = performance.now()) {
	const list = [];
	for (const peer of peers.values()) if (now - peer.seen <= STALE_MS) list.push(peer);
	return list;
}
function getPeers() {
	return livePeers();
}
function getSelfId() {
	return myId;
}
function electedId() {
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
function notePeer(id, openedAt, viewport) {
	const now = performance.now();
	const prev = peers.get(id);
	peers.set(id, {
		id,
		openedAt,
		viewport: viewport ?? prev?.viewport ?? {
			x: 0,
			y: 0,
			w: 0,
			h: 0
		},
		seen: now
	});
}
function regions() {
	const list = [];
	for (const peer of livePeers()) if (peer.viewport.w >= 2 && peer.viewport.h >= 2) list.push(peer.viewport);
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
		cells: [...world.cells]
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
	world.gameId = Date.now() * 1e3 + Math.floor(Math.random() * 1e3);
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
		bus.stabilized({
			gameId: world.gameId,
			generation: world.generation
		});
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
		deaths: result.deaths
	});
	syncDebug();
}
function simulate(dt) {
	if (!world.isMaster || world.gameId === 0 || world.stableAt !== null) return;
	acc += Math.min(Math.max(dt, 0), .25);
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
	bus.presence({
		id: myId,
		openedAt: myOpenedAt,
		viewport
	});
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
	for (const [id, peer] of peers) if (id !== myId && now - peer.seen > STALE_MS) {
		peers.delete(id);
		dropped = true;
	}
	if (dropped) refreshRole();
}
function setSpeedNow(speed) {
	world.speed = clampSpeed(speed);
	publishHud(Math.max(1, peers.size || 1, livePeers().length));
}
function setLivenessNow(liveness) {
	world.liveness = clampLiveness(liveness);
	publishHud(Math.max(1, peers.size || 1, livePeers().length));
}
function queuePaint(key, alive) {
	if (world.gameId === 0) return;
	pending.set(key, alive);
}
function flushPaint() {
	if (!bus || pending.size === 0 || world.gameId === 0) return;
	const on = [];
	const off = [];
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
			off
		});
		syncDebug();
		return;
	}
	bus.paintRequest({
		on,
		off
	});
}
function tryStart() {
	if (!world.isMaster || performance.now() < readyAt) return;
	if (world.gameId !== 0 && !newGameQueued) return;
	newGameQueued = false;
	beginGame();
}
/** Called once per animation frame from the board. */
function frame(dt) {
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
	window.__lattice = {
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
		}
	};
}
function onLeave() {
	bus?.leave({ id: myId });
}
function startEngine() {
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
		if (world.authorityId === event.source && world.gameId !== 0 && payload.gameId < world.gameId) return;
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
			off: event.payload.off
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
			const dt = Math.min(.25, lag / 1e3);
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
		if (g.__latticeStop === stop) g.__latticeStop = void 0;
	};
	g.__latticeStop = stop;
	return stop;
}
function paintColors() {
	const style = getComputedStyle(document.documentElement);
	return {
		bg: style.getPropertyValue("--color-background").trim() || "#0a0a0b",
		cell: style.getPropertyValue("--color-cell").trim() || "#e6e7eb"
	};
}
function draw(canvas, colors) {
	const ctx = canvas.getContext("2d", { alpha: false });
	if (!ctx) return;
	const dpr = Math.min(window.devicePixelRatio || 1, 3);
	const w = canvas.clientWidth;
	const h = canvas.clientHeight;
	if (w < 2 || h < 2) return;
	const bw = Math.max(1, Math.round(w * dpr));
	const bh = Math.max(1, Math.round(h * dpr));
	if (canvas.width !== bw || canvas.height !== bh) {
		canvas.width = bw;
		canvas.height = bh;
	}
	ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	ctx.fillStyle = colors.bg;
	ctx.fillRect(0, 0, w, h);
	const vp = world.viewport;
	ctx.beginPath();
	ctx.strokeStyle = "rgba(244,244,245,0.06)";
	ctx.lineWidth = 1;
	const x0 = Math.floor(vp.x / 20) * 20 - vp.x;
	const y0 = Math.floor(vp.y / 20) * 20 - vp.y;
	for (let x = x0; x <= w; x += 20) {
		const px = Math.round(x) + .5;
		ctx.moveTo(px, 0);
		ctx.lineTo(px, h);
	}
	for (let y = y0; y <= h; y += 20) {
		const py = Math.round(y) + .5;
		ctx.moveTo(0, py);
		ctx.lineTo(w, py);
	}
	ctx.stroke();
	ctx.beginPath();
	ctx.fillStyle = colors.cell;
	const minX = vp.x - 20;
	const maxX = vp.x + w + 20;
	const minY = vp.y - 20;
	const maxY = vp.y + h + 20;
	for (const key of world.cells) {
		const [x, y] = cellXY(key);
		const sx = x * 20;
		const sy = y * 20;
		if (sx > maxX || sy > maxY || sx + 20 < minX || sy + 20 < minY) continue;
		ctx.rect(sx - vp.x + 1, sy - vp.y + 1, 18, 18);
	}
	ctx.fill();
	const self = getSelfId();
	ctx.lineWidth = 1;
	ctx.font = "500 12px Avenir Next, Segoe UI, sans-serif";
	for (const peer of getPeers()) {
		if (peer.id === self || peer.viewport.w < 2 || peer.viewport.h < 2) continue;
		const left = peer.viewport.x - vp.x;
		const top = peer.viewport.y - vp.y;
		if (left > w || top > h || left + peer.viewport.w < 0 || top + peer.viewport.h < 0) continue;
		ctx.strokeStyle = "rgba(244,244,245,0.38)";
		ctx.strokeRect(Math.round(left) + .5, Math.round(top) + .5, Math.max(0, peer.viewport.w - 1), Math.max(0, peer.viewport.h - 1));
		ctx.fillStyle = "rgba(244,244,245,0.72)";
		const labelX = Math.min(Math.max(8, left + 8), w - 72);
		const labelY = Math.min(Math.max(16, top + 18), h - 8);
		ctx.fillText("Portal", labelX, labelY);
	}
}
function LatticeBoard() {
	const canvasRef = (0, import_react.useRef)(null);
	const stroke = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		const stop = startEngine();
		const canvas = canvasRef.current;
		let raf = 0;
		let last = performance.now();
		const colors = paintColors();
		const loop = (now) => {
			const dt = Math.min(.1, (now - last) / 1e3);
			last = now;
			world.viewport = readViewport();
			frame(dt);
			if (canvas && !document.hidden) draw(canvas, colors);
			raf = requestAnimationFrame(loop);
		};
		raf = requestAnimationFrame(loop);
		return () => {
			cancelAnimationFrame(raf);
			stop();
		};
	}, []);
	function cellFromEvent(event) {
		const rect = event.currentTarget.getBoundingClientRect();
		const vp = readViewport();
		return cellIndex(vp.x, vp.y, event.clientX - rect.left, event.clientY - rect.top);
	}
	function pointerDown(event) {
		if (event.button !== 0 && event.button !== 2) return;
		event.preventDefault();
		event.currentTarget.setPointerCapture(event.pointerId);
		const { x, y } = cellFromEvent(event);
		const key = cellKey(x, y);
		const alive = event.button === 2 || event.altKey ? false : !world.cells.has(key);
		stroke.current = alive;
		queuePaint(key, alive);
		flushPaint();
	}
	function pointerMove(event) {
		if (stroke.current === null) return;
		const { x, y } = cellFromEvent(event);
		queuePaint(cellKey(x, y), stroke.current);
	}
	function pointerUp() {
		stroke.current = null;
		flushPaint();
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("canvas", {
		ref: canvasRef,
		className: "absolute inset-0 h-full w-full touch-none",
		"aria-label": "Game of Life board. Click or drag to draw cells.",
		onPointerDown: pointerDown,
		onPointerMove: pointerMove,
		onPointerUp: pointerUp,
		onPointerCancel: pointerUp,
		onContextMenu: (event) => event.preventDefault()
	});
}
function useHud() {
	return (0, import_react.useSyncExternalStore)(subscribeHud, getHud, getHud);
}
function LatticeDock() {
	const hud = useHud();
	const bus = useBusDispatch(lifeEvents, { source: "lattice-ui" });
	const [open, setOpen] = (0, import_react.useState)(false);
	const stable = hud.stableAt === null ? "—" : String(hud.stableAt);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
			className: "pointer-events-auto w-full max-w-md rounded-3xl border border-border bg-elevated p-4 text-foreground shadow-dock",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-baseline justify-between gap-3 text-sm text-muted",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: hud.master ? "Master" : "Portal" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "tabular-nums",
						children: [
							hud.windows,
							" ",
							hud.windows === 1 ? "window" : "windows"
						]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "mt-3 font-mono text-base tabular-nums",
					children: ["Generation: ", hud.generation]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "mt-1 font-mono text-base tabular-nums",
					children: ["Stable at ", stable]
				}),
				!hud.linked && hud.windows > 1 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-2 text-sm text-muted",
					children: "Syncing with the master window."
				}) : null,
				open ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					id: "lattice-controls",
					className: "lattice-menu mt-4 flex flex-col gap-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "flex flex-col gap-1",
							htmlFor: "lattice-speed",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "flex items-baseline justify-between text-sm",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Speed" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono text-muted tabular-nums",
									children: [hud.speed, " / s"]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								id: "lattice-speed",
								className: "lattice-range",
								type: "range",
								min: 1,
								max: 10,
								step: 1,
								value: hud.speed,
								"aria-valuemin": 1,
								"aria-valuemax": 10,
								"aria-valuenow": hud.speed,
								"aria-valuetext": `${hud.speed} generations per second`,
								onChange: (event) => {
									const speed = clampSpeed(Number(event.target.value));
									setSpeedNow(speed);
									bus.setSpeed({ speed });
								}
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm text-muted",
							children: "1 is one generation a second. 10 is ten."
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "flex flex-col gap-1",
							htmlFor: "lattice-liveness",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "flex items-baseline justify-between text-sm",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Liveness" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono text-muted tabular-nums",
									children: [hud.liveness, "%"]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								id: "lattice-liveness",
								className: "lattice-range",
								type: "range",
								min: 1,
								max: 100,
								step: 1,
								value: hud.liveness,
								"aria-valuemin": 1,
								"aria-valuemax": 100,
								"aria-valuenow": hud.liveness,
								"aria-valuetext": `${hud.liveness} percent alive at the start`,
								onChange: (event) => {
									const liveness = clampLiveness(Number(event.target.value));
									setLivenessNow(liveness);
									bus.setLiveness({ liveness });
								}
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm text-muted",
							children: "Share of cells alive when a game starts. Applies on New game."
						})
					]
				}) : null,
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-4 flex gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						className: "inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-border bg-transparent text-sm font-medium text-foreground transition-opacity duration-150 hover:opacity-80",
						"aria-expanded": open,
						"aria-controls": "lattice-controls",
						onClick: () => setOpen((value) => !value),
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SlidersHorizontal, {
							className: "size-4",
							"aria-hidden": "true"
						}), "Controls"]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "inline-flex h-11 flex-1 items-center justify-center rounded-lg bg-accent text-sm font-medium text-accent-foreground transition-opacity duration-150 hover:opacity-90",
						onClick: () => bus.newGame({
							speed: hud.speed,
							liveness: hud.liveness
						}),
						children: "New game"
					})]
				})
			]
		})
	});
}
function Home() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BusProvider, {
		source: "lattice-ui",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
			className: "relative h-dvh w-full select-none overflow-hidden bg-background text-foreground",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LatticeBoard, {}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
					className: "pointer-events-none absolute top-0 left-0 z-10 max-w-sm p-4 pt-[max(1rem,env(safe-area-inset-top))]",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
							className: "text-lg font-medium tracking-tight",
							children: "Lattice"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-1 text-sm text-muted",
							children: "Conway's Game of Life"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-3 max-w-[36ch] text-sm leading-normal text-muted",
							children: "Each window is a portal onto one infinite board. Move a window to slide the view. Overlap two and the cells match. The first window is master and runs the rules."
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LatticeDock, {})
			]
		})
	});
}
export { Home as component };
