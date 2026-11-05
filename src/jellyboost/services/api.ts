/** A service that announced itself to Jellyboost (`GET Jellyboost/Services`, camelCase). */
export interface ServiceInfo {
    name: string
    url: string
    version?: string | null
    /** `GET {url}/health` answered within 2 seconds. */
    reachable: boolean
    /** When its announcement was last read (ISO date). */
    lastSeen: string
    /** The version this build of Jellyboost was made for (jellyboost-grab only). */
    expectedVersion?: string | null
}

/** The part of the SDK `Api` this module needs (so tests do not need a real one). */
export interface ServicesApiTransport {
    basePath: string
    authorizationHeader: string
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Whether a service runs another version than the one this build expects. */
export function versionDiffers(service: ServiceInfo): boolean {
    return !!service.expectedVersion && !!service.version && service.version !== service.expectedVersion;
}

/** Creates the client of the admin list of services. */
export function createServicesApi(
    getApi: () => ServicesApiTransport | undefined,
    fetchFn: FetchLike = (input, init) => fetch(input, init)
) {
    return {
        list: async (): Promise<ServiceInfo[]> => {
            const api = getApi();
            if (!api) throw new Error('not signed in');

            let base = api.basePath;
            while (base.endsWith('/')) base = base.slice(0, -1);
            const res = await fetchFn(`${base}/Jellyboost/Services`, {
                headers: { Authorization: api.authorizationHeader, Accept: 'application/json; profile="CamelCase"' }
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);

            return await res.json() as ServiceInfo[];
        }
    };
}
