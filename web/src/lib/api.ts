import { jsonError } from "./errors";

export async function handle(fn: () => Promise<Response>) {
  try {
    return await fn();
  } catch (error) {
    return jsonError(error);
  }
}
