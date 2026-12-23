"use client";

import { useState } from "react";
import { RiShoppingCartLine } from "@remixicon/react";
import { MenuItem } from "@/ui";
import { describeAdded, type AddToGroceryResult } from "@/lib/grocery-client";

/** The "Add to grocery list" row in a recipe's actions menu. The menu stays open so the result shows under it. */
export function AddToGroceryMenuItem({ onAdd }: { onAdd: () => Promise<AddToGroceryResult> }) {
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);

  async function add() {
    setAdding(true);
    setMessage(null);
    try {
      setMessage({ text: describeAdded(await onAdd()), failed: false });
    } catch {
      setMessage({ text: "Couldn’t add it. Try again.", failed: true });
    }
    setAdding(false);
  }

  return (
    <>
      <MenuItem tone="ink" icon={<RiShoppingCartLine size={16} aria-hidden />} disabled={adding} onClick={add}>
        {adding ? "Adding…" : "Add to grocery list"}
      </MenuItem>
      {message && (
        <p role="status" className={`px-2 ${message.failed ? "text-brick" : "text-cocoa"}`}>
          {message.text}
        </p>
      )}
    </>
  );
}
