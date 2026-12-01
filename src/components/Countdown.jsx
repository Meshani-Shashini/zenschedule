import { useNow } from "../hooks/useNow";

const pad2 = (value) => String(value).padStart(2, "0");

export const Countdown = ({ targetMs }) => {
  const now = useNow();
  const remainingMs = targetMs - now;
  const remainingSeconds = Math.ceil(remainingMs / 1000);

  if (remainingMs <= 0) {
    return <span role="timer" style={{ color: "var(--red)" }}>Now</span>;
  }

  if (remainingSeconds < 3600) {
    const minutes = Math.floor(remainingSeconds / 60);
    const seconds = remainingSeconds % 60;
    return (
      <span role="timer" style={{ color: "var(--accent, var(--t3))" }}>
        {pad2(minutes)}:{pad2(seconds)}
      </span>
    );
  }

  const totalMinutes = Math.ceil(remainingSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return (
    <span role="timer" style={{ color: "var(--accent, var(--t3))" }}>
      {hours}h {minutes}m
    </span>
  );
};
