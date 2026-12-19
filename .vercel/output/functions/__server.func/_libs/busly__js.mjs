import { n as emit, r as subscribe, t as detectServer } from "./busly__core.mjs";
// node_modules/@busly/js/dist/dispatcher.js
var DEFAULT_SOURCE = "busly-js";
/**
* Emits one event. No-op on the server.
* Payload must be structured-cloneable: it is broadcast to other contexts.
*
* @param event - The event to dispatch.
* @param options - The options for the dispatch. options.server checks the server environment. if not provided the server will be detected on every call to dispatch
*/
function dispatch(event, options) {
	if (options?.server ?? detectServer()) return;
	emit(event.type, event.payload, { source: options?.source ?? DEFAULT_SOURCE });
}
/**
* Creates self-dispatching events for an event group, like `injectBusDispatch` in @busly/angular.
* Methods are plain closures: safe to pass around unbound (`btn.onclick = d.reset`).
*
* @param events - The event group to create a dispatcher for.
* @param options - The options for the dispatcher. options.server checks the server environment. if not provided the server will be detected on every call to dispatch
* @returns A self-dispatching events for the event group.
*/
function createDispatcher(events, options) {
	const opts = {
		...options,
		server: options?.server ?? detectServer()
	};
	const out = {};
	for (const [name, creator] of Object.entries(events)) out[name] = (payload) => dispatch(creator(payload), opts);
	return out;
}
// node_modules/@busly/js/dist/receiver.js
/**
* Runs handlers from a snapshot: added mid-delivery → wait for next event;
* removed mid-delivery → skipped. A throwing handler is reported async
* and never stops the others (same as RxJS `Subject.next` in @busly/angular).
*/
function run(handlers, event) {
	for (const hd of [...handlers]) {
		if (!handlers.has(hd)) continue;
		try {
			hd(event);
		} catch (err) {
			queueMicrotask(() => {
				throw err;
			});
		}
	}
}
/**
* Module-level on purpose: ONE bridge per type for the whole module instance, shared by
* every receiver. Two bridges for one type = two independent pushers = no `on` → `lazy`
* ordering between them. Ordering is app-wide; cleanup is per receiver.
*/
var bridges = /* @__PURE__ */ new Map();
function bridgeFor(type) {
	const cached = bridges.get(type);
	if (cached) return cached;
	const on = /* @__PURE__ */ new Set();
	const lazy = /* @__PURE__ */ new Set();
	const bridge = {
		on,
		lazy,
		off: subscribe(type, (event) => {
			run(on, event);
			run(lazy, event);
		})
	};
	bridges.set(type, bridge);
	return bridge;
}
/** Drops the bridge (and its core subscription) once its last handler leaves. */
function release(type, bridge) {
	if (bridge.on.size + bridge.lazy.size > 0 || bridges.get(type) !== bridge) return;
	bridge.off();
	bridges.delete(type);
}
/**
* Listens to bus events.
*
* Guarantee: for each event, every `on` handler runs before any `lazy` handler,
* across ALL receivers, regardless of subscription order: receivers share one
* core handler per type, which runs `on` then `lazy`.
*
* A receiver is a lightweight scope: `dispose()` removes only its own handlers.
* Create as many as you like (e.g. one per component).
*
* Limit: the guarantee spans one copy of this module. Separately bundled copies
* (e.g. microfrontends each shipping their own @busly/js) order independently.
*
* SSR: on the server `on`/`lazy` register nothing and return a no-op.
*/
function createReceiver(options) {
	const isServer = options?.server ?? detectServer();
	const scope = /* @__PURE__ */ new Set();
	function listen(cohort, events, handler) {
		const list = Array.isArray(events) ? events : [events];
		if (list.length === 0) throw new Error(`receiver.${cohort}() requires at least one event creator`);
		if (isServer) return () => {};
		const entries = [...new Set(list.map((e) => e.type))].map((type) => {
			const hd = (event) => handler(event);
			const bridge = bridgeFor(type);
			bridge[cohort].add(hd);
			return {
				type,
				bridge,
				hd
			};
		});
		const off = () => {
			if (!scope.delete(off)) return;
			for (const { type, bridge, hd } of entries) {
				bridge[cohort].delete(hd);
				release(type, bridge);
			}
		};
		scope.add(off);
		return off;
	}
	return {
		on: (events, handler) => listen("on", events, handler),
		lazy: (events, handler) => listen("lazy", events, handler),
		dispose: () => {
			for (const off of [...scope]) off();
		}
	};
}
export { createDispatcher as n, createReceiver as t };
