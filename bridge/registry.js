// AI section: list of project types. To connect a new builder:
//   1. describe its project in bridge/types/<name>.js (schema, example, ai texts, adapter path);
//   2. add it here;
//   3. write its adapter (how to save an imported project and which page opens it).
// Import, checks, ZIP, instructions and the AI page then work for it without changes.
import { spoilerType } from "./types/spoiler.js";
import { creativeType, creativeIssueType } from "./types/creative.js";
import { postType } from "./types/post.js";
import { avatarType } from "./types/avatar.js";
import { rulesType } from "./types/rules.js";
import { chestsType } from "./types/chests.js";

export const TYPES = {
  [postType.id]: postType,
  [spoilerType.id]: spoilerType,
  [rulesType.id]: rulesType,
  [chestsType.id]: chestsType,
  [avatarType.id]: avatarType,
  [creativeType.id]: creativeType,
  [creativeIssueType.id]: creativeIssueType
};

export const getType = id => TYPES[id] || null;
export const aiTypes = () => Object.values(TYPES).filter(t => t.ai);
