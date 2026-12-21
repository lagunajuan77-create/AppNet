import { getAuth } from "@/server/security/auth";

function handler(request: Request) {
  return getAuth().handler(request);
}

export { handler as GET, handler as POST };
