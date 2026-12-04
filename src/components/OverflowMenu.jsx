import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
  const [popoverStyle, setPopoverStyle] = useState(null);

  useLayoutEffect(() => {
    if (!open) {
      setPopoverStyle(null);
      return undefined;
    }

    const positionMenu = () => {
      const trigger = triggerRef.current;
      const menu = menuRef.current;
      const frame = trigger?.closest(".zs");
      if (!trigger || !menu || !frame) return;

      const frameRect = frame.getBoundingClientRect();
      const nav = Array.from(frame.children).find((child) => child.tagName === "NAV");
      const navTop = nav ? nav.getBoundingClientRect().top : frameRect.bottom;
      const leftBound = Math.max(frameRect.left, 0) + 8;
      const rightBound = Math.min(frameRect.right, window.innerWidth) - 8;
      const topBound = Math.max(frameRect.top, 0) + 8;
      const bottomBound = Math.min(frameRect.bottom, navTop, window.innerHeight) - 8;
      const maxWidth = Math.max(0, rightBound - leftBound);
      const maxHeight = Math.max(0, bottomBound - topBound);

      menu.style.maxWidth = `${maxWidth}px`;
      menu.style.minWidth = `${Math.min(192, maxWidth)}px`;
      const menuRect = menu.getBoundingClientRect();
      const width = Math.min(menuRect.width, maxWidth);
      const height = Math.min(menu.scrollHeight, maxHeight);
      const triggerRect = trigger.getBoundingClientRect();
      const aboveTop = triggerRect.top - height - 8;
      const belowTop = triggerRect.bottom + 8;
      const top = belowTop + height > bottomBound && aboveTop >= topBound
        ? aboveTop
        : Math.max(topBound, Math.min(belowTop, bottomBound - height));
      const left = Math.max(leftBound, Math.min(triggerRect.right - width, rightBound - width));
      const fontFamily = window.getComputedStyle(frame).fontFamily;

      setPopoverStyle({
        position: "fixed",
        top,
        left,
        minWidth: `${Math.min(192, maxWidth)}px`,
        maxWidth: `${maxWidth}px`,
        maxHeight: `${maxHeight}px`,
        overflowY: "auto",
        fontFamily,
        visibility: "visible",
      });
    };

    positionMenu();
    window.addEventListener("resize", positionMenu);
    window.addEventListener("scroll", positionMenu, true);
    return () => {
      window.removeEventListener("resize", positionMenu);
      window.removeEventListener("scroll", positionMenu, true);
    };
  }, [open, items.length]);

  useEffect(() => {
    if (!open) return undefined;

    menuRef.current?.querySelector('[role="menuitem"]')?.focus();

    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) setOpen(false);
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
        createPortal(
          <div
            className="zs-overflow-menu__popover"
            id={menuId}
            role="menu"
            aria-label={label}
            ref={menuRef}
            onKeyDown={onMenuKeyDown}
            style={popoverStyle || { visibility: "hidden" }}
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
          </div>,
          rootRef.current?.closest(".zs")?.parentElement || document.body,
        )
      )}
    </div>
  );
};
