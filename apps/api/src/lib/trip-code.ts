import { randomInt } from "node:crypto";
import { TRIP_CODE_ALPHABET as ALPHABET, TRIP_CODE_LENGTH } from "@repo/shared";

export function generateTripCode(): string {
  let code = "";
  for (let i = 0; i < TRIP_CODE_LENGTH; i++) {
    code += ALPHABET[randomInt(ALPHABET.length)];
  }
  return code;
}
