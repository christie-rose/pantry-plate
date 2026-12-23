import { prisma } from "@/lib/prisma";
import { formatAmountAsFraction, scaleAmount } from "@/lib/recipes";

/** There is a single grocery list for all time; it lives in the GroceryList row with this key. */
export const GROCERY_LIST_KEY = "main";

export type GroceryItem = {
  id: string;
  name: string;
  note?: string | null;
  checked?: boolean;
  /** Free-form label, e.g. a store name. Created on the fly. */
  tag?: string | null;
};

function formatQuantity(amount: number | null, unit: string | null): string | null {
  if (amount == null) return null;
  return [formatAmountAsFraction(amount), unit].filter(Boolean).join(" ");
}

type RecipeIngredientLine = { name: string; amount: number | null; unit: string | null };

export type AddIngredientsResult = {
  items: GroceryItem[];
  added: string[];
  alreadyOnList: string[];
};

/**
 * Adds ingredients to a grocery list, scaling amounts by `ratio`. One that is already on the list is left as it is;
 * one that was checked off is needed again, so it is unchecked and takes the new amount (it keeps its tag).
 */
export function mergeIngredients(
  existingItems: GroceryItem[],
  ingredients: RecipeIngredientLine[],
  ratio = 1,
): AddIngredientsResult {
  const items = [...existingItems];
  const added: string[] = [];
  const alreadyOnList: string[] = [];

  for (const ingredient of ingredients) {
    const key = ingredient.name.trim().toLowerCase();
    const matches = (item: GroceryItem) => item.name.trim().toLowerCase() === key;
    if (items.some((item) => matches(item) && !item.checked)) {
      alreadyOnList.push(ingredient.name);
      continue;
    }

    const amount = ingredient.amount != null ? scaleAmount(ingredient.amount, ratio) : null;
    const note = formatQuantity(amount, ingredient.unit);
    const checkedIndex = items.findIndex(matches);
    if (checkedIndex >= 0) items[checkedIndex] = { ...items[checkedIndex], checked: false, note };
    else items.push({ id: crypto.randomUUID(), name: ingredient.name, note });
    added.push(ingredient.name);
  }

  return { items, added, alreadyOnList };
}

/**
 * Adds a recipe's ingredients to the saved grocery list: all of them, or only `ingredientIds` when given, scaled to
 * `targetServings` when given. Returns null when the recipe doesn't exist.
 */
export async function addRecipeToGroceryList(
  recipeId: string,
  { targetServings, ingredientIds }: { targetServings?: number; ingredientIds?: string[] } = {},
): Promise<AddIngredientsResult | null> {
  const recipe = await prisma.recipe.findUnique({ where: { id: recipeId }, include: { ingredients: true } });
  if (!recipe) return null;

  const ingredients = ingredientIds
    ? recipe.ingredients.filter((ingredient) => ingredientIds.includes(ingredient.id))
    : recipe.ingredients;
  const ratio = targetServings && recipe.servings ? targetServings / recipe.servings : 1;

  // Makes sure the list exists, so there is a row to lock below.
  await loadGroceryItems();

  // Lock the list while changing it: tapping several ingredients quickly sends overlapping requests.
  return prisma.$transaction(async (tx) => {
    const [row] = await tx.$queryRaw<{ items: GroceryItem[] | null }[]>`
      SELECT "items" FROM "GroceryList" WHERE "weekKey" = ${GROCERY_LIST_KEY} FOR UPDATE`;
    const result = mergeIngredients(row?.items ?? [], ingredients, ratio);
    await tx.groceryList.update({ where: { weekKey: GROCERY_LIST_KEY }, data: { items: result.items } });
    return result;
  });
}

/**
 * Returns the items on the one grocery list. The first time it's needed, the list is created by
 * merging every older per-week list (de-duplicated by name), so nothing from before is lost.
 */
export async function loadGroceryItems(): Promise<GroceryItem[]> {
  const main = await prisma.groceryList.findUnique({ where: { weekKey: GROCERY_LIST_KEY } });
  if (main) return (main.items as unknown as GroceryItem[]) ?? [];

  const older = await prisma.groceryList.findMany({ orderBy: { weekKey: "asc" } });
  const merged: GroceryItem[] = [];
  const byName = new Map<string, GroceryItem>();
  for (const list of older) {
    for (const item of (list.items as unknown as GroceryItem[]) ?? []) {
      const key = item.name.trim().toLowerCase();
      const existing = byName.get(key);
      if (existing) {
        // Keep the first copy, but don't lose a tag the later copy had.
        if (!existing.tag && item.tag) existing.tag = item.tag;
        continue;
      }
      const copy = { ...item };
      byName.set(key, copy);
      merged.push(copy);
    }
  }

  const created = await prisma.groceryList.upsert({
    where: { weekKey: GROCERY_LIST_KEY },
    create: { weekKey: GROCERY_LIST_KEY, items: merged as unknown as object[] },
    update: {},
  });
  return (created.items as unknown as GroceryItem[]) ?? [];
}
