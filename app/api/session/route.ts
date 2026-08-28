import { accessErrorResponse, getAccessPrincipal } from "@/app/lib/server-access";

export async function GET(request: Request) {
  const hostname = new URL(request.url).hostname;
  const local = hostname === "localhost" || hostname === "127.0.0.1";
  if (!local && (!request.headers.get("oai-authenticated-user-id") || !request.headers.get("oai-authenticated-user-email"))) {
    return Response.json({ authenticated: false }, { headers: { "cache-control": "private, no-store" } });
  }
  try {
    const principal = await getAccessPrincipal(request);
    return Response.json({
      authenticated: true,
      displayName: principal.displayName,
      role: principal.role,
    }, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    const accessResponse = accessErrorResponse(error);
    if (accessResponse) return Response.json({ authenticated: false }, { headers: { "cache-control": "private, no-store" } });
    return Response.json({ authenticated: false }, { status: 500, headers: { "cache-control": "private, no-store" } });
  }
}
