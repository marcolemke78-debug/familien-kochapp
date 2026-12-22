import { beforeEach, describe, expect, it, vi } from "vitest";

const { recipes, deletePhoto } = vi.hoisted(() => ({
  recipes: { isPhotoInUse: vi.fn(), findRecipeIdByClientId: vi.fn(), createRecipe: vi.fn(), getPhotoKey: vi.fn(), updateRecipe: vi.fn() },
  deletePhoto: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), RedirectType: { replace: "replace" } }));
vi.mock("@/lib/auth", () => ({ getCurrentUser: async () => ({ id: 1 }) }));
vi.mock("@/lib/recipes", () => recipes);
vi.mock("@/lib/photos", async (original) => ({ ...(await original<typeof import("@/lib/photos")>()), deletePhoto }));

import { saveRecipe } from "./actions";

const KEY = "1b4e28ba-2fa1-4d3b-a3f5-ef19b5a7633b.jpg";
const OLD_KEY = "2b4e28ba-2fa1-4d3b-a3f5-ef19b5a7633b.jpg";

function form(title = "Zwurbelauflauf") {
  const fd = new FormData();
  const fields = { clientId: "3b4e28ba-2fa1-4d3b-a3f5-ef19b5a7633b", title, servings: "4", ingredient: "200 g Zwurbelmehl", ingredient_raw: "", step: "Umrühren.", photoKey: KEY };
  for (const [name, value] of Object.entries(fields)) fd.set(name, value);
  return fd;
}

// Das hochgeladene Foto darf nur gelöscht werden, wenn kein Rezept darauf zeigt
describe("saveRecipe mit Foto", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    recipes.isPhotoInUse.mockResolvedValue(false);
    recipes.findRecipeIdByClientId.mockResolvedValue(null);
  });

  it("speichert den Schlüssel am Rezept und behält das Foto", async () => {
    recipes.isPhotoInUse.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    recipes.createRecipe.mockResolvedValue(7);
    await saveRecipe(null, {}, form());
    expect(recipes.createRecipe).toHaveBeenCalledWith(expect.anything(), 1, KEY);
    expect(deletePhoto).not.toHaveBeenCalled();
  });

  it("löscht beim Ersetzen nur das alte Foto", async () => {
    recipes.isPhotoInUse.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    recipes.getPhotoKey.mockResolvedValue({ exists: true, photoKey: OLD_KEY });
    await saveRecipe(7, {}, form());
    expect(deletePhoto.mock.calls).toEqual([[OLD_KEY]]);
  });

  it("rührt das Foto eines anderen Rezepts nicht an", async () => {
    recipes.isPhotoInUse.mockResolvedValue(true);
    expect((await saveRecipe(null, {}, form())).message).toMatch(/Foto noch einmal/);
    expect(recipes.createRecipe).not.toHaveBeenCalled();
    expect(deletePhoto).not.toHaveBeenCalled();
  });

  it("räumt das neue Foto weg, wenn die Eingaben oder das Speichern scheitern", async () => {
    expect((await saveRecipe(null, {}, form(""))).fieldErrors).toBeDefined();
    recipes.createRecipe.mockRejectedValue(new Error("D1 weg"));
    expect((await saveRecipe(null, {}, form())).message).toMatch(/nicht geklappt/);
    expect(deletePhoto.mock.calls).toEqual([[KEY], [KEY]]);
  });
});
