import covers from "./reading-cover-files.json";

// Tie artwork to stable IDs so a changed title or slug keeps the original cover.
const byId = new Map(Object.entries(covers));

export function readingCoverFor(skill: "reading" | "listening", kind: "single" | "full", id: string) {
  if (skill !== "reading") return undefined;
  return kind === "full" ? "full-test-hardcover" : byId.get(id);
}

// Catalogue numbers are independent of volume labels and access tiers.
// Keep existing IDs stable and assign the next number when adding a full test.
export const fullReadingNumbers: Readonly<Record<string, number>> = {
  "61e7153c-79b0-47d1-87c4-0f1c6c1a4b0a": 1, // Reading Test 1
  "559923dc-fca9-4926-a853-76b6099e198e": 2, // Reading Test 2
  "324b6776-ac00-4621-bb05-004ebfa6c6a2": 3, // Reading Test 3
  "5e17816f-a119-4943-a104-f3ed913cab98": 4, // Reading Test 4
  "9ae1e352-080a-4082-93fa-5a731a2b22ee": 5, // Reading Test 5
  "efdd3769-7bf4-4c76-9b36-bdd615d79230": 6, // Reading Test 6
  "b1d10ac6-29bb-4b4c-8f16-0e9474530ee9": 7, // Mock Test 1
  "535d54e7-440f-4510-8308-538fd2d1c54a": 8, // Volume 7, Test 1
  "4006bdb3-5024-4896-ba0d-8effbcf0cad8": 9, // Volume 10, Test 1
  "dcaf763a-e2cf-47fb-a552-614bf73ecdf5": 10, // Volume 10, Test 2
  "d0647cf9-5e42-4f53-88e2-a60d65ec187c": 11, // Volume 10, Test 3
  "a523a27a-6a47-4c48-9ffe-4dcb9ba49f9f": 12, // Socotra Island, Television & Multitasking
  "9a1a0cb2-749a-4359-8e38-3c8f683d83a2": 13, // Volume 9, Test 4
  "f0d04455-32df-4d61-96ad-27361007354b": 14, // Academic Reading — Full Test
  "801e35be-3f72-48a8-977a-86805860512c": 15, // Clarence Birdseye and the Development of Frozen Food
  "a9b652aa-8faa-4f74-9cfe-1b1823b94edd": 16, // Volume 1 Test 3
  "e65bb0c1-6bd1-4325-b1b3-5607b55cadb3": 17, // Volume 1 Test 1
  "ad5bcadb-2c54-40b3-8f84-0c590030eb7b": 18, // Renewable Energy, The Fruit Book, Petrol Power
  "ef869ce1-38b1-4c95-811c-77c499ae4e61": 19, // Sleep Study on Modern-Day Hunter-Gatherers, Goya's Portraits, Sir Francis Ronalds
  "65a15030-79a7-4acc-962c-2e2f008bcba9": 20, // The culture of Chimpanzee, Numeracy - can animals tell numbers, Elephant communication
  "b33d54fe-ac4f-43a1-a506-4ed21b121b6f": 21, // Animal minds - Parrot Alex, Can we call it Art, Making of Olympic Torch
  "0baee9a1-fdc9-40d7-8d0e-6ee482a5a45e": 22, // Full reading test
};
