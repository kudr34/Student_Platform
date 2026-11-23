import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "../../../lib/auth";

const { GET, POST } = toNextJsHandler(async (request: Request) => {
  try {
    return await getAuth().handler(request);
  } catch {
    console.error("Authentication request failed before a response could be sent. Check auth configuration and the database connection.");
    return Response.json({ code: "AUTH_UNAVAILABLE" }, { status: 503 });
  }
});
export { GET, POST };
