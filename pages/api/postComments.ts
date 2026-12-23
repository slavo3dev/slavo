import { createWriteHandler, parseResourceSourceId, RESOURCE_COMMENT_COLUMNS } from "lib/comments/handlers";

export default createWriteHandler({ table: "comments", parseSourceId: parseResourceSourceId, columns: RESOURCE_COMMENT_COLUMNS, orderBy: "id" });
