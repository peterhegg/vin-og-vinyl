// Tests only: Node's Web Crypto lacks timingSafeEqual, which the Workers runtime has.
import { timingSafeEqual } from "node:crypto";

crypto.subtle.timingSafeEqual ??= (a, b) => timingSafeEqual(new Uint8Array(a), new Uint8Array(b));
