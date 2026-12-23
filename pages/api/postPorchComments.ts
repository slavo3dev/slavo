import { createWriteHandler, parsePorchSourceId } from "lib/comments/handlers";

/** Porch comments. The post's author is notified by the database (trigger in migration 0400). */
export default createWriteHandler({ table: "porch-comments", parseSourceId: parsePorchSourceId });
