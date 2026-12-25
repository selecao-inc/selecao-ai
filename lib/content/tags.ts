import { getContent } from "./index.ts";
export { Tag } from "./schema.ts";
export function getTags() { return getContent().tags; }
