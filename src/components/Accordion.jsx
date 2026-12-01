import { useId, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown } from "./icons";
import "./controls.css";

export const Accordion = ({ title, icon, defaultOpen = false, children }) => {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const contentRef = useRef(null);
  const Icon = icon;

  useLayoutEffect(() => {
    if (contentRef.current) contentRef.current.inert = !open;
  }, [open]);

  return (
    <section className="zs-accordion" data-open={open}>
      <button
        type="button"
        className="zs-accordion__header"
        aria-expanded={open}
        aria-controls={`${id}-content`}
        id={`${id}-header`}
        onClick={() => setOpen((current) => !current)}
      >
        {Icon && <Icon className="zs-accordion__icon" aria-hidden="true" size={20} strokeWidth={1.75} />}
        <span className="zs-accordion__title">{title}</span>
        <ChevronDown className="zs-accordion__chevron" aria-hidden="true" size={20} strokeWidth={1.75} />
      </button>
      <div className="zs-accordion__content">
        <div
          ref={contentRef}
          id={`${id}-content`}
          role="region"
          aria-labelledby={`${id}-header`}
          aria-hidden={!open}
          className="zs-accordion__inner"
        >
          {children}
        </div>
      </div>
    </section>
  );
};
