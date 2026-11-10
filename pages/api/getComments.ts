import { createGetHandler, parseResourceSourceId, RESOURCE_COMMENT_COLUMNS } from "lib/comments/handlers";

export default createGetHandler({ table: "comments", parseSourceId: parseResourceSourceId, columns: RESOURCE_COMMENT_COLUMNS, orderBy: "id" });
