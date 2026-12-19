// node_modules/@busly/events/dist/group.js
/**
* Captures a payload type for an event definition.
* The value is unused at runtime.
*/
function type() {}
function event(type) {
	const creator = (payload) => ({
		type,
		payload
	});
	creator.type = type;
	return creator;
}
/**
* Creates event creators named `[source] eventName`.
* Payload types come from `type()`.
*/
function eventGroup(config) {
	return Object.entries(config.events).reduce((acc, [eventName]) => {
		const eventType = `[${config.source}] ${eventName}`;
		return {
			...acc,
			[eventName]: event(eventType)
		};
	}, {});
}
export { type as n, eventGroup as t };
