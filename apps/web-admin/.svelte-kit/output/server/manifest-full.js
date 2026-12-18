export const manifest = (() => {
function __memo(fn) {
	let value;
	return () => value ??= (value = fn());
}

return {
	app_dir: "_app",
	app_path: "_app",
	assets: new Set([]),
	mime_types: {},
	client: {start:"_app/immutable/entry/start.-iMaGCjX.js",app:"_app/immutable/entry/app.zYb3b1P0.js",imports:["_app/immutable/entry/start.-iMaGCjX.js","_app/immutable/entry/payload.DSmR2FwN.js","_app/immutable/chunks/R788qrqa.js","_app/immutable/chunks/CnwK59WE.js","_app/immutable/chunks/BjIGaWGz.js","_app/immutable/chunks/B3-bbibx.js","_app/immutable/chunks/yIqK29Rx.js","_app/immutable/entry/app.zYb3b1P0.js"],stylesheets:[],fonts:[],uses_env_dynamic_public:false},
	
	nodes: [
		__memo(() => import('./nodes/0.js')),
		__memo(() => import('./nodes/1.js')),
		__memo(() => import('./nodes/2.js')),
		__memo(() => import('./nodes/3.js')),
		__memo(() => import('./nodes/4.js')),
		__memo(() => import('./nodes/5.js')),
		__memo(() => import('./nodes/6.js')),
		__memo(() => import('./nodes/7.js')),
		__memo(() => import('./nodes/8.js')),
		__memo(() => import('./nodes/9.js')),
		__memo(() => import('./nodes/10.js')),
		__memo(() => import('./nodes/11.js')),
		__memo(() => import('./nodes/12.js')),
		__memo(() => import('./nodes/13.js')),
		__memo(() => import('./nodes/14.js')),
		__memo(() => import('./nodes/15.js')),
		__memo(() => import('./nodes/16.js'))
	],
	remotes: {
		
	},
	routes: [
		{
			id: "/",
			pattern: /^\/$/,
			params: [],
			page: { layouts: [0,], errors: [1,], leaf: 3 },
			endpoint: null
		},
		{
			id: "/(app)/allowances",
			pattern: /^\/allowances\/?$/,
			params: [],
			page: { layouts: [0,2,], errors: [1,,], leaf: 4 },
			endpoint: null
		},
		{
			id: "/(app)/dashboard",
			pattern: /^\/dashboard\/?$/,
			params: [],
			page: { layouts: [0,2,], errors: [1,,], leaf: 5 },
			endpoint: null
		},
		{
			id: "/(app)/expenses",
			pattern: /^\/expenses\/?$/,
			params: [],
			page: { layouts: [0,2,], errors: [1,,], leaf: 6 },
			endpoint: null
		},
		{
			id: "/(app)/fuel",
			pattern: /^\/fuel\/?$/,
			params: [],
			page: { layouts: [0,2,], errors: [1,,], leaf: 7 },
			endpoint: null
		},
		{
			id: "/login",
			pattern: /^\/login\/?$/,
			params: [],
			page: { layouts: [0,], errors: [1,], leaf: 16 },
			endpoint: null
		},
		{
			id: "/(app)/master/drivers",
			pattern: /^\/master\/drivers\/?$/,
			params: [],
			page: { layouts: [0,2,], errors: [1,,], leaf: 8 },
			endpoint: null
		},
		{
			id: "/(app)/master/vehicles",
			pattern: /^\/master\/vehicles\/?$/,
			params: [],
			page: { layouts: [0,2,], errors: [1,,], leaf: 9 },
			endpoint: null
		},
		{
			id: "/(app)/services",
			pattern: /^\/services\/?$/,
			params: [],
			page: { layouts: [0,2,], errors: [1,,], leaf: 10 },
			endpoint: null
		},
		{
			id: "/(app)/settings/ai",
			pattern: /^\/settings\/ai\/?$/,
			params: [],
			page: { layouts: [0,2,], errors: [1,,], leaf: 11 },
			endpoint: null
		},
		{
			id: "/(app)/settings/ota",
			pattern: /^\/settings\/ota\/?$/,
			params: [],
			page: { layouts: [0,2,], errors: [1,,], leaf: 12 },
			endpoint: null
		},
		{
			id: "/(app)/settings/users",
			pattern: /^\/settings\/users\/?$/,
			params: [],
			page: { layouts: [0,2,], errors: [1,,], leaf: 13 },
			endpoint: null
		},
		{
			id: "/(app)/settlements",
			pattern: /^\/settlements\/?$/,
			params: [],
			page: { layouts: [0,2,], errors: [1,,], leaf: 14 },
			endpoint: null
		},
		{
			id: "/(app)/spj",
			pattern: /^\/spj\/?$/,
			params: [],
			page: { layouts: [0,2,], errors: [1,,], leaf: 15 },
			endpoint: null
		}
	],
	prerendered_routes: new Set([]),
	matchers: async () => {
		return {};
	},
	server_assets: {}
}
})();
