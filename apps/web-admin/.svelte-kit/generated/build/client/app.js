export { matchers } from './matchers.js';

export const nodes = [
	() => import('./nodes/0'),
	() => import('./nodes/1'),
	() => import('./nodes/2'),
	() => import('./nodes/3'),
	() => import('./nodes/4'),
	() => import('./nodes/5'),
	() => import('./nodes/6'),
	() => import('./nodes/7'),
	() => import('./nodes/8'),
	() => import('./nodes/9'),
	() => import('./nodes/10'),
	() => import('./nodes/11'),
	() => import('./nodes/12'),
	() => import('./nodes/13'),
	() => import('./nodes/14'),
	() => import('./nodes/15'),
	() => import('./nodes/16'),
	() => import('./nodes/17'),
	() => import('./nodes/18')
];

export const server_loads = [];

export const dictionary = {
		"/": [3],
		"/(app)/allowances": [4,[2]],
		"/(app)/dashboard": [5,[2]],
		"/(app)/expenses": [6,[2]],
		"/(app)/fuel": [7,[2]],
		"/login": [18],
		"/(app)/master/drivers": [8,[2]],
		"/(app)/master/vehicles": [9,[2]],
		"/(app)/profile": [10,[2]],
		"/(app)/services": [11,[2]],
		"/(app)/settings/ai": [12,[2]],
		"/(app)/settings/ota": [13,[2]],
		"/(app)/settings/users": [14,[2]],
		"/(app)/settlements": [15,[2]],
		"/(app)/settlements/[spjId]": [16,[2]],
		"/(app)/spj": [17,[2]]
	};

export const hooks = {
	handleError: (({ kind, error }) => { if (kind === 'unknown') { console.error(error); } }),
	
	reroute: (() => {}),
	transport: {}
};

export const decoders = Object.fromEntries(Object.entries(hooks.transport).map(([k, v]) => [k, v.decode]));
export const encoders = Object.fromEntries(Object.entries(hooks.transport).map(([k, v]) => [k, v.encode]));

export const hash = false;

export const decode = (type, value) => decoders[type](value);

export const get_error_template = () => import('../shared/error-template.js').then(m => m.default);