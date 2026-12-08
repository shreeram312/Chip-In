import { randomInt } from "node:crypto";
import { TRIP_CODE_LENGTH } from "@repo/shared";

// No 0/O, 1/I/L — codes get read out loud and typed on phones.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function generateTripCode(): string {
  let code = "";
  for (let i = 0; i < TRIP_CODE_LENGTH; i++) {
    code += ALPHABET[randomInt(ALPHABET.length)];
  }
  return code;
}
