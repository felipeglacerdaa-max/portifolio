import { verifyAccessRequest } from './lib/access.js';

export async function onRequest(context) {
    const pathname = new URL(context.request.url).pathname;
    if (!pathname.startsWith('/api/admin/')) {
        return context.next();
    }

    const result = await verifyAccessRequest(context.request, context.env);
    if (!result.authorized) {
        return Response.json({ error: result.message }, { status: result.status });
    }

    return context.next();
}
