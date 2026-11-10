import { createGetHandler, parsePorchSourceId } from "lib/comments/handlers";

export default createGetHandler({ table: "porch-comments", parseSourceId: parsePorchSourceId });
