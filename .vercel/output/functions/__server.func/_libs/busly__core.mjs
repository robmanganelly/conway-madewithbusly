// node_modules/@busly/core/dist/channel.js
var CHANNEL_NAME = "@busly/core";
var channel;
var isChannelAvailable = () => typeof BroadcastChannel !== "undefined";
/**
* Shared channel for cross-context delivery, created on first use.
* Returns null where BroadcastChannel is unavailable (e.g. during SSR).
*/
function getChannel() {
	if (channel !== void 0) return channel;
	channel = isChannelAvailable() ? new BroadcastChannel(CHANNEL_NAME) : null;
	if (channel && "unref" in channel && typeof channel.unref === "function") channel.unref();
	return channel;
}
/**
* checks if data is envelope,
* guards against accidental collision, don't use for security checks
* @param data
* @returns
*/
function isEnvelope(data) {
	if (typeof data !== "object" || data === null) return false;
	const candidate = data;
	return candidate["v"] === 1 && typeof candidate["type"] === "string" && typeof candidate["source"] === "string" && typeof candidate["ts"] === "number" && "payload" in candidate;
}
// node_modules/@busly/core/dist/observer.js
var registry = /* @__PURE__ */ new Map();
var activeChannel = null;
/**
* Queues each handler of the envelope's type as its own microtask.
* A handler unsubscribed before its turn is skipped.
*/
function dispatch(envelope) {
	const set = registry.get(envelope.type);
	if (!set) return;
	for (const hd of set) queueMicrotask(() => void (set.has(hd) && hd(envelope)));
}
function activateChannel() {
	if (activeChannel) return;
	activeChannel = getChannel();
	activeChannel?.addEventListener("message", (ev) => {
		if (isEnvelope(ev.data)) dispatch(ev.data);
	});
}
/**
* Registers a handler for an event type.
* @returns A function that removes the handler.
*/
function subscribe(type, handler) {
	activateChannel();
	let set = registry.get(type);
	if (!set) {
		set = /* @__PURE__ */ new Set();
		registry.set(type, set);
	}
	set.add(handler);
	return () => {
		set.delete(handler);
		if (set.size === 0 && registry.get(type) === set) registry.delete(type);
	};
}
// node_modules/@busly/core/dist/bus.js
var DEFAULT_SOURCE = "default";
/**
* Emits an event to other contexts, then to handlers in this context.
* Throws a DataCloneError, without delivering anywhere, if the payload can't be structured-cloned.
*/
function emit(type, payload, options) {
	const envelope = {
		v: 1,
		type,
		ts: Date.now(),
		payload,
		source: options?.source ?? DEFAULT_SOURCE
	};
	const localCopy = structuredClone(envelope);
	getChannel()?.postMessage(envelope);
	dispatch(localCopy);
}
// node_modules/@busly/core/dist/env.js
/**
* Server = no window and not a worker (workers are legit Busly contexts).
* Core's registry is process-global in Node, so on the server listeners would
* receive other requests' events: adapters no-op there.
*/
function detectServer() {
	return typeof window === "undefined" && typeof globalThis.WorkerGlobalScope === "undefined";
}
export { emit as n, subscribe as r, detectServer as t };
