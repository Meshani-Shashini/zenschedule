import { useEffect, useRef } from "react";
import { Chip } from "./Chip";

export const CategoryChips = ({ categories, value, onChange }) => {
  const rowRef = useRef(null);

  useEffect(() => {
    const selected = rowRef.current?.querySelector(`[data-category-code="${value}"]`);
    selected?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [value]);

  return (
    <div
      ref={rowRef}
      className="zs-category-chip-row"
      style={{ gap: 8, padding: "0 12px", overflowX: "auto", minWidth: 0, width: "100%", scrollSnapType: "x proximity" }}
    >
      {categories.map(({ code, label, icon: Icon }) => (
        <Chip
          key={code}
          size="sm"
          on={value === code}
          data-category-code={code}
          className="zs-category-chip"
          style={{ scrollSnapAlign: "start" }}
          onClick={() => onChange(code)}
        >
          <Icon aria-hidden="true" size={16} strokeWidth={1.75} />
          <span className="zs-category-chip__name">{label}</span>
          {value === code && <span className="zs-category-chip__code">{code}</span>}
        </Chip>
      ))}
    </div>
  );
};
