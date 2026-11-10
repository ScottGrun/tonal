import { handleDeezerProxy } from '../../_lib/deezerProxy.ts';

export const onRequest = ({ request }: { request: Request }): Promise<Response> => {
  const url = new URL(request.url);
  return handleDeezerProxy(request.method, url.pathname, url.searchParams);
};
