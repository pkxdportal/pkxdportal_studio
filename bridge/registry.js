// PORTAL AI Bridge: list of project types. To connect a new builder:
//   1. describe its project in bridge/types/<name>.js (schema, example, ai texts, adapter path);
//   2. add it here;
//   3. write its adapter (how to save an imported project and which page opens it).
// Import, checks, ZIP, instructions and the AI Bridge page then work for it without changes.
import { spoilerType } from "./types/spoiler.js";
import { creativeType, creativeIssueType } from "./types/creative.js";
import { postType } from "./types/post.js";

export const TYPES = {
  [spoilerType.id]: spoilerType,
  [postType.id]: postType,
  [creativeType.id]: creativeType,
  [creativeIssueType.id]: creativeIssueType
};

export const getType = id => TYPES[id] || null;
export const aiTypes = () => Object.values(TYPES).filter(t => t.ai);
