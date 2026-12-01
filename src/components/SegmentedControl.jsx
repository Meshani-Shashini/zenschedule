import "./controls.css";

export const SegmentedControl = ({ options, value, onChange }) => (
  <div className="zs-segmented" role="radiogroup">
    {options.map((option, index) => {
      const selected = option.value === value;
      const Icon = option.icon;
      const moveSelection = (event, direction) => {
        const nextIndex = (index + direction + options.length) % options.length;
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
          className={`zs-segmented__option${selected ? " zs-segmented__option--selected" : ""}`}
          onClick={() => onChange(option.value)}
          onKeyDown={(event) => {
            if (event.key === "ArrowRight" || event.key === "ArrowDown") moveSelection(event, 1);
            if (event.key === "ArrowLeft" || event.key === "ArrowUp") moveSelection(event, -1);
          }}
        >
          <span className="zs-segmented__surface">
            {Icon && <Icon aria-hidden="true" size={16} strokeWidth={1.75} />}
            {option.label}
          </span>
        </button>
      );
    })}
  </div>
);
