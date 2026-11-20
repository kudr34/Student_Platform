import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "../../../lib/auth";

const { GET, POST } = toNextJsHandler((request: Request) => getAuth().handler(request));
export { GET, POST };
