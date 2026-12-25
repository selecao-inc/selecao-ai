import { getContent } from "./index.ts";
export { Consult } from "./schema.ts";
export function getConsults() { return getContent().consults; }
