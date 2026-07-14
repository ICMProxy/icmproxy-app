export namespace main {
	
	export class AppInfo {
	    name: string;
	    version: string;
	    os: string;
	    arch: string;
	
	    static createFrom(source: any = {}) {
	        return new AppInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.version = source["version"];
	        this.os = source["os"];
	        this.arch = source["arch"];
	    }
	}
	export class ConnectConfig {
	    link: string;
	    socksAddr: string;
	    localDns: boolean;
	    systemProxy: boolean;
	    bypassList: string[];
	    debug: boolean;
	
	    static createFrom(source: any = {}) {
	        return new ConnectConfig(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.link = source["link"];
	        this.socksAddr = source["socksAddr"];
	        this.localDns = source["localDns"];
	        this.systemProxy = source["systemProxy"];
	        this.bypassList = source["bypassList"];
	        this.debug = source["debug"];
	    }
	}
	export class LinkInfo {
	    clientId: number;
	    server: string;
	    label: string;
	
	    static createFrom(source: any = {}) {
	        return new LinkInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.clientId = source["clientId"];
	        this.server = source["server"];
	        this.label = source["label"];
	    }
	}
	export class StreamDTO {
	    id: number;
	    target: string;
	    startedAt: number;
	    totalUp: number;
	    totalDown: number;
	    rateUp: number;
	    rateDown: number;
	
	    static createFrom(source: any = {}) {
	        return new StreamDTO(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.target = source["target"];
	        this.startedAt = source["startedAt"];
	        this.totalUp = source["totalUp"];
	        this.totalDown = source["totalDown"];
	        this.rateUp = source["rateUp"];
	        this.rateDown = source["rateDown"];
	    }
	}
	export class MetricsDTO {
	    status: string;
	    rttMs: number;
	    totalUp: number;
	    totalDown: number;
	    rateUp: number;
	    rateDown: number;
	    streams: StreamDTO[];
	
	    static createFrom(source: any = {}) {
	        return new MetricsDTO(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.status = source["status"];
	        this.rttMs = source["rttMs"];
	        this.totalUp = source["totalUp"];
	        this.totalDown = source["totalDown"];
	        this.rateUp = source["rateUp"];
	        this.rateDown = source["rateDown"];
	        this.streams = this.convertValues(source["streams"], StreamDTO);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

