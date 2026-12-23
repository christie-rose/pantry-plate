export type AddToGroceryResult = { added: string[]; alreadyOnList: string[] };

/** Adds a whole recipe to the grocery list, or only `ingredientIds` when given. Throws when it could not be saved. */
export async function addToGroceryList(request: {
  recipeId: string;
  servings?: number;
  ingredientIds?: string[];
}): Promise<AddToGroceryResult> {
  const res = await fetch("/api/grocery/add-recipe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
  if (!res.ok) throw new Error("Could not add to the grocery list");
  return res.json();
}

/** What happened after adding a whole recipe, such as "Added 6 ingredients. 2 were already on your list." */
export function describeAdded({ added, alreadyOnList }: AddToGroceryResult): string {
  if (added.length === 0) return "Everything is already on your list.";
  const count = `Added ${added.length} ${added.length === 1 ? "ingredient" : "ingredients"}.`;
  if (alreadyOnList.length === 0) return count;
  return `${count} ${alreadyOnList.length} ${alreadyOnList.length === 1 ? "was" : "were"} already on your list.`;
}
