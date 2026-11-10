import type { PublicPorch } from "lib/porch/public";

/**
 * A Porch update as the browser sees it: display fields, a like count and
 * viewer flags. Author emails and the likes list stay on the server.
 */
export type PorchType = PublicPorch;
