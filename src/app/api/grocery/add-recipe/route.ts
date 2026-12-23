import { NextRequest, NextResponse } from "next/server";
import { addRecipeToGroceryList } from "@/lib/grocery";

/** Adds a whole recipe to the grocery list, or only some of its ingredients when `ingredientIds` is given. */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body.recipeId !== "string") {
    return NextResponse.json({ error: "recipeId is required" }, { status: 400 });
  }
  const { ingredientIds } = body;
  if (
    ingredientIds !== undefined &&
    !(Array.isArray(ingredientIds) && ingredientIds.every((id: unknown) => typeof id === "string"))
  ) {
    return NextResponse.json({ error: "ingredientIds must be a list of ids" }, { status: 400 });
  }

  const targetServings = typeof body.servings === "number" && body.servings > 0 ? body.servings : undefined;
  const result = await addRecipeToGroceryList(body.recipeId, { targetServings, ingredientIds });
  if (!result) return NextResponse.json({ error: "Recipe not found" }, { status: 404 });

  return NextResponse.json({ added: result.added, alreadyOnList: result.alreadyOnList });
}
