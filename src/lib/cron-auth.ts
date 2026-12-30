import "server-only";

import { hasCronSecret } from "./verifyCron";

export function authorizeCronRequest(request: Request): boolean {
  return hasCronSecret(request);
}
