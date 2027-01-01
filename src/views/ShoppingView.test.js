/** @vitest-environment jsdom */

import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizeShoppingQuantityInput, ShoppingView } from "./ShoppingView";

const mount = ({ data = {}, actions = {} } = {}) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(createElement(ShoppingView, {
    data: { items: [], theme: "light", syncStatus: "Local only", ...data },
    actions: {
      onAdd: async () => true,
      onToggle: () => {},
      onQuantity: () => {},
      onDelete: () => {},
      onSettings: () => {},
      onUpdateNote: () => {},
      ...actions,
    },
  })));
  return {
    container,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
};

const setValue = (input, value) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
});

afterEach(() => {
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  document.body.innerHTML = "";
});

describe("ShoppingView", () => {
  it.each([
    ["light", "rgb(248, 250, 252)"],
    ["dark", "rgb(11, 15, 23)"],
    ["oled", "rgb(5, 7, 11)"],
  ])("renders the shopping layout and colors in %s theme", (theme, background) => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount({
      data: {
        theme,
        syncStatus: "Saved to iCloud",
        focusQuickAdd: 1,
        items: [{
          id: "milk",
          item_name: "Milk",
          current_quantity: 2,
          unit: "L",
          category: "Groceries",
          status_tag: "LOW_STOCK",
          is_purchased_today: 0,
        }],
      },
    });

    expect(screen.container.textContent).not.toContain("ZenHome");
    expect(screen.container.querySelector("h2").textContent).toBe("Shopping List");
    expect(screen.container.querySelector('[aria-label="Shopping settings"]')).toBeNull();
    expect(screen.container.textContent).toContain("To Buy");
    expect(screen.container.textContent).toContain("Active shopping list");
    expect(screen.container.textContent).toContain("2 L · + Add note");
    expect(screen.container.textContent).toContain("Groceries");
    expect(screen.container.textContent).toContain("Low Stock");
    expect(screen.container.textContent).toContain("Purchased Today");
    expect(screen.container.textContent).toContain("Checked item");
    expect(screen.container.textContent).toContain("1 item remaining");
    expect(screen.container.textContent).toContain("Saved to iCloud");
    expect(screen.container.firstElementChild.style.background).toBe(background);
    expect(screen.container.firstElementChild.style.paddingBottom).toBe("110px");
    expect(document.activeElement).toBe(screen.container.querySelector('[aria-label="Quick Add shopping item"]'));
    screen.unmount();
  });

  it("parses quick add text and submits on Enter", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onAdd = vi.fn(async () => true);
    const screen = mount({ actions: { onAdd } });
    const input = screen.container.querySelector('[aria-label="Quick Add shopping item"]');
    setValue(input, "Milk 2L low stock");
    await act(async () => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });

    expect(onAdd).toHaveBeenCalledWith({
      name: "Milk",
      qty: 2,
      unit: "L",
      category: "Groceries",
      statusTag: "LOW_STOCK",
      notes: "",
      packCount: 2,
    });
    expect(input.value).toBe("");
    screen.unmount();
  });

  it.each(["light", "dark", "oled"])("adds a noted low-stock Milk row in the required three-line layout in %s theme", async (theme) => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    let id = 0;
    const Harness = () => {
      const [items, setItems] = useState([]);
      return createElement(ShoppingView, {
        data: { items, theme },
        actions: {
          onAdd: async (entry) => {
            setItems((rows) => [{
              id: `milk-${++id}`,
              item_name: entry.name,
              current_quantity: entry.qty,
              pack_count: entry.packCount,
              unit: entry.unit,
              notes: entry.notes,
              category: entry.category,
              status_tag: entry.statusTag,
              is_purchased_today: 0,
            }, ...rows]);
            return true;
          },
          onToggle: () => {},
          onQuantity: () => {},
          onDelete: () => {},
          onUpdateNote: () => {},
        },
      });
    };
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => root.render(createElement(Harness)));
    const getButton = (label) => Array.from(container.querySelectorAll("button"))
      .find((button) => button.textContent.trim() === label);
    setValue(container.querySelector('[aria-label="Quick Add shopping item"]'), "Milk");
    setValue(container.querySelector('[aria-label="Shopping quantity"]'), "2");
    act(() => getButton("L").click());
    act(() => getButton("Low").click());
    setValue(container.querySelector('[aria-label="Shopping item note"]'), "Need by Friday");
    await act(async () => getButton("Add").click());

    const row = container.querySelector("[data-shopping-item-row]");
    const lines = Array.from(row.querySelectorAll("p"));
    expect(lines[0].textContent).toBe("Milk (2L)");
    expect(lines[1].textContent).toBe("2 L · Need by Friday");
    expect(row.textContent).toContain("Low Stock");
    expect(row.textContent).toContain("Groceries");
    expect(row.querySelector('[aria-label="Decrease Milk quantity"]').disabled).toBe(false);
    expect(row.querySelector('[aria-label="Increase Milk quantity"]').parentElement.textContent).toContain("2");
    act(() => root.unmount());
    container.remove();
  });

  it("auto-selects units, allows manual overrides, and saves then resets quantity", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    expect(normalizeShoppingQuantityInput("2kg")).toBe("2");
    expect(normalizeShoppingQuantityInput("2.50.5")).toBe("2.505");
    const onAdd = vi.fn(async () => true);
    const screen = mount({ actions: { onAdd } });
    const input = screen.container.querySelector('[aria-label="Quick Add shopping item"]');
    const unitButton = (name) => Array.from(screen.container.querySelectorAll("button"))
      .find((button) => button.textContent === name);

    setValue(input, "milk");
    expect(unitButton("L").getAttribute("aria-pressed")).toBe("true");
    await act(async () => unitButton("Add").click());
    expect(onAdd).toHaveBeenNthCalledWith(1, expect.objectContaining({
      name: "milk",
      qty: 1,
      unit: "L",
    }));
    expect(input.value).toBe("");

    setValue(input, "milk");
    act(() => unitButton("g").click());
    expect(unitButton("g").getAttribute("aria-pressed")).toBe("true");
    act(() => unitButton("kg").click());
    const quantity = screen.container.querySelector('[aria-label="Shopping quantity"]');
    setValue(quantity, "2");
    await act(async () => unitButton("Add").click());

    expect(onAdd).toHaveBeenNthCalledWith(2, expect.objectContaining({
      name: "milk",
      qty: 2,
      unit: "kg",
      statusTag: "IN_STOCK",
    }));
    expect(input.value).toBe("");
    expect(quantity.value).toBe("1");
    expect(unitButton("pcs").getAttribute("aria-pressed")).toBe("true");
    screen.unmount();
  });

  it("allows a water add while the previous rice save is still pending", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    let id = 0;
    let resolveRiceSave;
    const riceSave = new Promise((resolve) => {
      resolveRiceSave = resolve;
    });
    const Harness = () => {
      const [items, setItems] = useState([]);
      return createElement(ShoppingView, {
        data: { items, theme: "light" },
        actions: {
          onAdd: (entry) => {
            setItems((rows) => [{
              id: `item-${++id}`,
              item_name: entry.name,
              current_quantity: entry.qty,
              unit: entry.unit,
              category: entry.category,
              status_tag: entry.statusTag,
              is_purchased_today: 0,
            }, ...rows]);
            return entry.name === "rice" ? riceSave : Promise.resolve(true);
          },
          onToggle: () => {},
          onQuantity: () => {},
          onDelete: () => {},
          onToast: () => {},
        },
      });
    };
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => root.render(createElement(Harness)));
    const input = container.querySelector('[aria-label="Quick Add shopping item"]');
    const add = () => container.querySelector('[aria-label="Add shopping item"]');

    setValue(input, "rice");
    expect(add().disabled).toBe(false);
    await act(async () => {
      add().click();
      await Promise.resolve();
    });
    expect(add().disabled).toBe(true);

    setValue(input, "water");
    expect(add().disabled).toBe(false);
    await act(async () => add().click());

    const toBuySection = container.querySelector('[aria-labelledby="to-buy-heading"]');
    expect(toBuySection.textContent).toContain("rice");
    expect(toBuySection.textContent).toContain("water");
    expect(toBuySection.textContent).toContain("1 L · + Add note");
    await act(async () => resolveRiceSave(true));
    act(() => root.unmount());
    container.remove();
  });

  it("re-enables Add and shows an error when persistence rejects", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onAdd = vi.fn(async () => {
      throw new Error("storage unavailable");
    });
    const onToast = vi.fn();
    const screen = mount({ actions: { onAdd, onToast } });
    const input = screen.container.querySelector('[aria-label="Quick Add shopping item"]');
    const add = screen.container.querySelector('[aria-label="Add shopping item"]');
    setValue(input, "milk");

    await act(async () => add.click());

    expect(onToast).toHaveBeenCalledWith("Shopping item could not be saved: storage unavailable");
    expect(add.disabled).toBe(false);
    expect(input.value).toBe("milk");
    screen.unmount();
  });

  it.each(["light", "dark", "oled"])("keeps all six compact quantity chips in the row at 375px in %s theme", (theme) => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount({ data: { theme } });
    const row = screen.container.querySelector('[aria-label="Shopping quick add quantity and units"]');
    const chips = Array.from(row.querySelectorAll("button"));

    expect(row.style.width).toBe("100%");
    expect(row.style.overflow).toBe("hidden");
    expect(row.style.gap).toBe("4px");
    expect(chips.map((button) => button.textContent)).toEqual(["pcs", "kg", "g", "L", "ml", "Low"]);
    for (const chip of chips) {
      expect(chip.style.height).toBe("28px");
      expect(chip.style.minHeight).toBe("28px");
      expect(chip.style.flex).toBe("1 1 0px");
      expect(chip.style.minWidth).toBe("0px");
      expect(chip.style.whiteSpace).toBe("nowrap");
    }
    const quantity = screen.container.querySelector('[aria-label="Shopping quantity"]');
    expect(quantity.style.width).toBe("38px");
    expect(quantity.style.height).toBe("28px");
    expect(quantity.style.minHeight).toBe("28px");
    screen.unmount();
  });

  it("uses 50-unit steps for grams and milliliters", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onQuantity = vi.fn();
    const screen = mount({
      data: {
        items: [{
          id: "coffee",
          item_name: "Coffee",
          current_quantity: 500,
          unit: "g",
          category: "Groceries",
          status_tag: "IN_STOCK",
          is_purchased_today: 0,
        }],
      },
      actions: { onQuantity },
    });

    act(() => Array.from(screen.container.querySelectorAll("button"))
      .find((button) => button.getAttribute("aria-label") === "Increase Coffee quantity").click());
    expect(onQuantity).toHaveBeenCalledWith(expect.objectContaining({ id: "coffee" }), 550);
    screen.unmount();
  });

  it("captures voice input and parses spoken quantity and units", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const originalSpeechRecognition = window.SpeechRecognition;
    const recognition = { start: vi.fn(), stop: vi.fn(), abort: vi.fn() };
    window.SpeechRecognition = vi.fn(() => recognition);
    const screen = mount();
    const microphone = screen.container.querySelector('[aria-label="Start voice input"]');

    act(() => microphone.click());
    expect(recognition.start).toHaveBeenCalledOnce();
    expect(screen.container.querySelector('[aria-label="Stop voice input"]').getAttribute("aria-pressed")).toBe("true");

    act(() => screen.container.querySelector('[aria-label="Stop voice input"]').click());
    expect(recognition.stop).toHaveBeenCalledOnce();
    act(() => screen.container.querySelector('[aria-label="Start voice input"]').click());
    act(() => recognition.onresult({ results: [[{ transcript: "sugar 500 grams" }]] }));
    expect(screen.container.querySelector('[aria-label="Quick Add shopping item"]').value).toBe("sugar 500 g");
    expect(screen.container.querySelector('[aria-label="Shopping quantity"]').value).toBe("500");
    expect(Array.from(screen.container.querySelectorAll("button")).find((button) => button.textContent === "g")
      .getAttribute("aria-pressed")).toBe("true");

    act(() => screen.container.querySelector('[aria-label="Start voice input"]').click());
    act(() => recognition.onresult({ results: [[{ transcript: "milk 2 liters" }]] }));
    expect(screen.container.querySelector('[aria-label="Quick Add shopping item"]').value).toBe("milk 2 L");
    expect(screen.container.querySelector('[aria-label="Shopping quantity"]').value).toBe("2");
    expect(Array.from(screen.container.querySelectorAll("button")).find((button) => button.textContent === "L")
      .getAttribute("aria-pressed")).toBe("true");
    screen.unmount();
    if (originalSpeechRecognition === undefined) delete window.SpeechRecognition;
    else window.SpeechRecognition = originalSpeechRecognition;
  });

  it("shows a toast when voice capture is unavailable", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const originalSpeechRecognition = window.SpeechRecognition;
    const originalWebkitSpeechRecognition = window.webkitSpeechRecognition;
    delete window.SpeechRecognition;
    delete window.webkitSpeechRecognition;
    const onToast = vi.fn();
    const screen = mount({ actions: { onToast } });

    act(() => screen.container.querySelector('[aria-label="Start voice input"]').click());
    expect(onToast).toHaveBeenCalledWith("Voice input isn't supported in this browser.");
    screen.unmount();
    if (originalSpeechRecognition !== undefined) window.SpeechRecognition = originalSpeechRecognition;
    if (originalWebkitSpeechRecognition !== undefined) window.webkitSpeechRecognition = originalWebkitSpeechRecognition;
  });

  it("sends purchase, quantity, uncheck, and delete actions for inventory rows", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onToggle = vi.fn();
    const onQuantity = vi.fn();
    const onDelete = vi.fn();
    const item = {
      id: "rice",
      item_name: "Rice",
      current_quantity: 2,
      unit: "kg",
      category: "Groceries",
      status_tag: "IN_STOCK",
      is_purchased_today: 0,
    };
    const screen = mount({ data: { items: [item] }, actions: { onToggle, onQuantity, onDelete } });
    const buttons = Array.from(screen.container.querySelectorAll("button"));

    act(() => buttons.find((button) => button.getAttribute("aria-label") === "Mark Rice purchased").click());
    act(() => buttons.find((button) => button.getAttribute("aria-label") === "Increase Rice quantity").click());
    expect(onToggle).toHaveBeenCalledWith(item);
    expect(onQuantity).toHaveBeenCalledWith(item, 3);

    screen.unmount();
    const purchasedScreen = mount({
      data: {
        items: [{ ...item, is_purchased_today: 1, purchased_at: Date.now(), previous_status_tag: "LOW_STOCK" }],
      },
      actions: { onToggle, onDelete },
    });
    const purchasedButtons = Array.from(purchasedScreen.container.querySelectorAll("button"));
    act(() => purchasedButtons.find((button) => button.getAttribute("aria-label") === "Move Rice back to To Buy").click());
    act(() => purchasedButtons.find((button) => button.getAttribute("aria-label") === "Delete Rice").click());
    expect(purchasedScreen.container.textContent).toContain("In Stock");
    expect(purchasedScreen.container.textContent).toContain("Restocked just now");
    expect(onToggle).toHaveBeenLastCalledWith(expect.objectContaining({ is_purchased_today: 1 }));
    expect(onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: "rice" }));
    purchasedScreen.unmount();
  });

  it("saves a note edited inline on an existing item", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const item = {
      id: "milk",
      item_name: "Milk",
      current_quantity: 2,
      pack_count: 2,
      unit: "L",
      notes: "",
      category: "Groceries",
      status_tag: "LOW_STOCK",
      is_purchased_today: 0,
    };
    const onUpdateNote = vi.fn();
    const screen = mount({ data: { items: [item] }, actions: { onUpdateNote } });

    act(() => screen.container.querySelector('[aria-label="Add note for Milk"]').click());
    const input = screen.container.querySelector('[aria-label="Note for Milk"]');
    setValue(input, "Need by Friday");
    act(() => input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));

    expect(onUpdateNote).toHaveBeenCalledOnce();
    expect(onUpdateNote).toHaveBeenCalledWith(item, "Need by Friday");
    screen.unmount();
  });

  it("shows a brief purchased/restocked confirmation before the undo toast", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const item = {
      id: "milk",
      item_name: "Milk",
      current_quantity: 2,
      pack_count: 2,
      unit: "L",
      notes: "Need by Friday",
      category: "Groceries",
      status_tag: "LOW_STOCK",
      is_purchased_today: 0,
    };
    const Harness = () => {
      const [items, setItems] = useState([item]);
      return createElement(ShoppingView, {
        data: { items, theme: "light" },
        actions: {
          onAdd: async () => true,
          onToggle: (row) => setItems((rows) => rows.map((entry) => entry.id === row.id
            ? { ...entry, is_purchased_today: 1, status_tag: "IN_STOCK", purchased_at: Date.now() }
            : entry)),
          onQuantity: () => {},
          onDelete: () => {},
          onUpdateNote: () => {},
        },
      });
    };
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => root.render(createElement(Harness)));

    act(() => container.querySelector('[aria-label="Mark Milk purchased"]').click());

    const purchasedSection = container.querySelector('[aria-labelledby="purchased-heading"]');
    expect(purchasedSection.textContent).toContain("✓ Purchased · Restocked");
    expect(purchasedSection.querySelector('[role="status"]').textContent)
      .toBe("Moved to Home Inventory · Tag updated to In Stock");
    act(() => root.unmount());
    container.remove();
  });

  it("moves an item to Purchased Today in response to a state update", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const item = {
      id: "milk",
      item_name: "Milk",
      current_quantity: 2,
      unit: "L",
      category: "Groceries",
      status_tag: "LOW_STOCK",
      is_purchased_today: 0,
    };
    const Harness = () => {
      const [items, setItems] = useState([item]);
      return createElement(ShoppingView, {
        data: { items, theme: "light" },
        actions: {
          onAdd: async () => true,
          onToggle: (row) => setItems((rows) => rows.map((entry) => entry.id === row.id
            ? {
              ...entry,
              is_purchased_today: entry.is_purchased_today ? 0 : 1,
              status_tag: "IN_STOCK",
              purchased_at: Date.now(),
              previous_status_tag: entry.status_tag,
            }
            : entry)),
          onQuantity: () => {},
          onDelete: () => {},
          onSettings: () => {},
        },
      });
    };
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => root.render(createElement(Harness)));
    act(() => Array.from(container.querySelectorAll("button"))
      .find((button) => button.getAttribute("aria-label") === "Mark Milk purchased").click());

    expect(container.textContent).toContain("0 items remaining");
    expect(container.textContent).toContain("1 item completed");
    expect(container.textContent).toContain("Milk");
    expect(container.textContent).toContain("In Stock");
    expect(container.textContent).not.toContain("Low Stock");
    act(() => root.unmount());
    container.remove();
  });
});
