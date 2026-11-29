// No external dependencies. Does not authorize an action or bypass the IROS policy gate.
export function nextRoute(update: any, hop: string): any {
  const previous = update?._iros_route;
  const route: string[] = Array.isArray(previous) && previous.every((v: any) => typeof v === 'string') ? previous : [];
  if (route.includes(hop) || route.length >= 4) throw new Error('iros_route_cycle_blocked');
  return {...update, _iros_route: [...route, hop]};
}
export async function boundedFetch(input: any, init: RequestInit = {}): Promise<Response> {
  const deadline = AbortSignal.timeout(20000);
  const signal = init.signal ? AbortSignal.any([init.signal, deadline]) : deadline;
  return fetch(input, {...init, signal});
}
