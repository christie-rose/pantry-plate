"use client";

import { useState } from "react";
import Link from "next/link";
import { RiCheckLine, RiShoppingCartLine } from "@remixicon/react";
import { Button, CheckMark, DividedList, SectionHeading } from "@/ui";
import { describeAdded, type AddToGroceryResult } from "@/lib/grocery-client";
import { formatAmountAsFraction } from "@/lib/recipes";

export type Ingredient = {
  id: string;
  name: string;
  amount: number | null;
  unit: string | null;
};

type AddState = "adding" | "added" | "already" | "failed";

function formatAmount(ingredient: Ingredient): string {
  return [ingredient.amount != null ? formatAmountAsFraction(ingredient.amount) : null, ingredient.unit]
    .filter(Boolean)
    .join(" ");
}

/** The ingredients card on a recipe: tick them off while cooking, or send one or all of them to the grocery list. */
export function RecipeIngredients({
  ingredients,
  checked,
  onToggle,
  onAdd,
}: {
  ingredients: Ingredient[];
  checked: Set<string>;
  onToggle: (id: string) => void;
  /** Adds the given ingredients to the grocery list, or the whole recipe when no ids are given. Rejects on failure. */
  onAdd: (ingredientIds?: string[]) => Promise<AddToGroceryResult>;
}) {
  const [rows, setRows] = useState<Record<string, AddState>>({});
  const [addingAll, setAddingAll] = useState(false);
  const [allMessage, setAllMessage] = useState<{ text: string; failed: boolean } | null>(null);

  async function addOne(id: string) {
    if (rows[id] === "adding") return;
    setRows((prev) => ({ ...prev, [id]: "adding" }));
    let state: AddState;
    try {
      const result = await onAdd([id]);
      state = result.added.length > 0 ? "added" : "already";
    } catch {
      state = "failed";
    }
    setRows((prev) => ({ ...prev, [id]: state }));
  }

  async function addAll() {
    setAddingAll(true);
    setAllMessage(null);
    try {
      const result = await onAdd();
      setRows(Object.fromEntries(ingredients.map((ingredient) => [ingredient.id, "added" as const])));
      setAllMessage({ text: describeAdded(result), failed: false });
    } catch {
      setAllMessage({ text: "Couldn’t add to your grocery list. Try again.", failed: true });
    }
    setAddingAll(false);
  }

  return (
    <div className="card flex flex-col gap-2 p-4">
      <SectionHeading>Ingredients</SectionHeading>
      <DividedList>
        {ingredients.map((ingredient) => {
          const isChecked = checked.has(ingredient.id);
          const amount = formatAmount(ingredient);
          const state = rows[ingredient.id];
          const onList = state === "added" || state === "already";
          return (
            <li key={ingredient.id}>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-pressed={isChecked}
                  onClick={() => onToggle(ingredient.id)}
                  className="flex min-h-[44px] min-w-0 flex-1 items-center gap-3 py-2 text-left"
                >
                  <CheckMark checked={isChecked} />
                  <span className={`min-w-0 break-words text-base ${isChecked ? "text-cocoa line-through" : "text-ink"}`}>
                    {amount && <span className="font-medium">{amount} </span>}
                    {ingredient.name}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => addOne(ingredient.id)}
                  aria-label={onList ? `${ingredient.name} is on the grocery list` : `Add ${ingredient.name} to grocery list`}
                  title={onList ? "On the grocery list" : "Add to grocery list"}
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md hover:bg-cocoa/10 ${
                    onList ? "text-sage" : "text-cocoa"
                  } ${state === "adding" ? "opacity-50" : ""}`}
                >
                  {onList ? <RiCheckLine size={20} aria-hidden /> : <RiShoppingCartLine size={20} aria-hidden />}
                </button>
              </div>
              {(state === "already" || state === "failed") && (
                <p role="status" className={`pb-2 pl-9 text-sm ${state === "failed" ? "text-brick" : "text-cocoa"}`}>
                  {state === "failed" ? "Couldn’t add it. Try again." : "Already on your list."}
                </p>
              )}
            </li>
          );
        })}
      </DividedList>
      <Button variant="secondary" onClick={addAll} disabled={addingAll} className="mt-2">
        <RiShoppingCartLine size={18} aria-hidden />
        {addingAll ? "Adding…" : "Add all to grocery list"}
      </Button>
      {allMessage && (
        <p role="status" className={`text-sm ${allMessage.failed ? "text-brick" : "text-cocoa"}`}>
          {allMessage.text}{" "}
          {!allMessage.failed && (
            <Link href="/grocery" className="underline">
              View list
            </Link>
          )}
        </p>
      )}
    </div>
  );
}
