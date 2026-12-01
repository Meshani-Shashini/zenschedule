import React, { useEffect, useId, useRef, useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { Button } from "./Button";
import { IconButton } from "./IconButton";
import "./primitives.css";

export const OverflowMenu = ({ items = [], label = "More options", icon = MoreHorizontal }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return undefined;

    menuRef.current?.querySelector('[role="menuitem"]')?.focus();

    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const onMenuKeyDown = (event) => {
    const menuItems = Array.from(
      menuRef.current?.querySelectorAll('[role="menuitem"]') || []
    );
    const currentIndex = menuItems.indexOf(document.activeElement);

    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }

    if (event.key === "Tab") {
      setOpen(false);
      return;
    }

    let nextIndex;
    if (event.key === "ArrowDown") nextIndex = (currentIndex + 1) % menuItems.length;
    if (event.key === "ArrowUp") nextIndex = (currentIndex - 1 + menuItems.length) % menuItems.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = menuItems.length - 1;

    if (nextIndex !== undefined && menuItems.length) {
      event.preventDefault();
      menuItems[nextIndex]?.focus();
    }
  };

  return (
    <div className="zs-overflow-menu" ref={rootRef}>
      <IconButton
        ref={triggerRef}
        icon={icon}
        label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
      />
      {open && (
        <div
          className="zs-overflow-menu__popover"
          id={menuId}
          role="menu"
          aria-label={label}
          ref={menuRef}
          onKeyDown={onMenuKeyDown}
        >
          {items.map((item, index) => (
            <Button
              key={`${item.label}-${index}`}
              variant={item.danger ? "danger" : "ghost"}
              size="md"
              icon={item.icon}
              className="zs-overflow-menu__item"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                item.onClick?.();
              }}
            >
              {item.label}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
};
