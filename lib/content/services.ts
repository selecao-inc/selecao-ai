import { getContent } from "./index.ts";
export { Service } from "./schema.ts";
export function getServices() { return getContent().services; }
