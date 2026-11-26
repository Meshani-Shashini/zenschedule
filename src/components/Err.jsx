export const Err = ({ m, color = "var(--red)" }) => (
  m ? <p className="text-[11px]" style={{ color }}>{m}</p> : null
);
