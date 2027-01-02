// Puts a character picture into an avatar in the team's own look. Used by the editor and by the import of AI files.
import { portalCharacter, removePlainBackground, placeCharacter, withPad, withoutPad, trimmedPlace } from "./avatar-style.js";
import { prepareAsset } from "./render.js";
import { store, importImageFile } from "./store.js";

// Takes away a plain background. Returns { source, original }: source.alpha is false when it did not work.
export async function cutOut(asset) {
  if (asset.alpha) return { source: asset, original: null };
  const clean = await removePlainBackground(asset.blob);
  if (!clean) return { source: asset, original: null };
  return { source: await importImageFile(new File([clean], "no-bg.png", { type: "image/png" })), original: asset.id };
}

// Draws the look on the picture. fill: put the character into its place on the template.
export async function paintCharacter(item, sourceId, hue, fill = false) {
  const asset = await store.getAsset(sourceId);
  if (!asset) throw new Error("Картинка не найдена");
  const made = await portalCharacter(asset.blob, { hue });
  const styled = await importImageFile(new File([made.blob], "portal-style.png", { type: "image/png" }));
  await prepareAsset(styled.id);
  let place;
  if (fill && item.slotBox) place = placeCharacter(item.slotBox, made.ratio);
  else place = item.portalStyle ? withoutPad(item, item.portalStyle.pad) : trimmedPlace(item, made.size, made.trim);
  Object.assign(item, withPad(place, made.pad), { assetId: styled.id, fit: "contain", posX: 50, posY: 50, zoom: 1, radius: 0, shadow: false, portalStyle: { hue, pad: made.pad, trim: made.trim, source: { assetId: sourceId } } });
}
