import "./controls.css";

export const SegmentedControl = ({ options, value, onChange, height = 40, wrap = false, sliding = false }) => (
  <div
    className={`zs-segmented${height < 40 ? " zs-segmented--compact" : ""}${wrap ? " zs-segmented--wrap" : ""}${sliding ? " zs-segmented--sliding" : ""}`}
    role="radiogroup"
    style={{ "--zs-segment-height": `${height}px`, "--zs-segment-count": options.length, "--zs-segment-index": options.findIndex((option) => option.value === value) }}
  >
    {sliding && <span aria-hidden="true" className="zs-segmented__indicator" />}
    {options.map((option, index) => {
      const selected = option.value === value;
      const Icon = option.icon;
      const moveSelection = (event, direction) => {
        let nextIndex = index;
        for (let offset = 1; offset <= options.length; offset += 1) {
          const candidateIndex = (index + direction * offset + options.length) % options.length;
          if (!options[candidateIndex].disabled) {
            nextIndex = candidateIndex;
            break;
          }
        }
        if (nextIndex === index) {
          event.preventDefault();
          return;
        }
        const radios = event.currentTarget.parentElement.querySelectorAll('[role="radio"]');
        event.preventDefault();
        onChange(options[nextIndex].value);
        radios[nextIndex].focus();
      };

      return (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={selected}
          tabIndex={selected ? 0 : -1}
          disabled={option.disabled}
          className={`zs-segmented__option${selected ? " zs-segmented__option--selected" : ""}`}
          onClick={() => onChange(option.value)}
          onKeyDown={(event) => {
            if (event.key === "ArrowRight" || event.key === "ArrowDown") moveSelection(event, 1);
            if (event.key === "ArrowLeft" || event.key === "ArrowUp") moveSelection(event, -1);
          }}
        >
          <span
            className="zs-segmented__surface"
            style={selected && option.color ? {
              background: `color-mix(in srgb, ${option.color} 16%, var(--card))`,
              color: option.color,
              border: `1px solid ${option.color}`,
            } : undefined}
          >
            {option.color && <span className="zs-segmented__dot" style={{ background: option.color }} aria-hidden="true" />}
            {Icon && <Icon aria-hidden="true" size={16} strokeWidth={1.75} />}
            {option.label}
          </span>
        </button>
      );
    })}
  </div>
);
