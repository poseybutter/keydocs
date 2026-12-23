import { useEffect, useState, useCallback } from "react";

// 토스트 알림: 3초 뒤 자동으로 사라짐
export default function Toast({ message, type = "info", onClose, duration = 3000 }) {
  const [visible, setVisible] = useState(Boolean(message));

  const handleClose = useCallback(() => {
    setVisible(false);
    if (onClose) onClose();
  }, [onClose]);

  useEffect(() => {
    if (!message) return undefined;
    setVisible(true);
    const timer = setTimeout(handleClose, duration);
    return () => clearTimeout(timer);
  }, [message, duration, handleClose]);

  if (!visible || !message) return null;

  return (
    <div
      className={`toast toast--${type}`}
      role="status"
      aria-live="polite"
      style={styles.wrap}
    >
      <p style={styles.text}>{message}</p>
      <button
        type="button"
        onClick={handleClose}
        aria-label="알림 닫기"
        style={styles.close}
      >
        &times;
      </button>
    </div>
  );
}

const styles = {
  wrap: {
    position: "fixed",
    left: "50%",
    bottom: 32,
    transform: "translateX(-50%)",
    display: "flex",
    alignItems: "center",
    gap: 12,
    minWidth: 240,
    maxWidth: "calc(100% - 32px)",
    padding: "14px 16px",
    borderRadius: 16,
    background: "#111",
    color: "#fff",
    boxShadow: "0 8px 24px rgba(0,0,0,.16)",
    fontFamily: "Pretendard, sans-serif",
    fontSize: 15,
    zIndex: 1000,
  },
  text: {
    flex: 1,
    margin: 0,
    lineHeight: 1.5,
  },
  close: {
    width: 36,
    height: 36,
    border: 0,
    borderRadius: 8,
    background: "transparent",
    color: "#fff",
    fontSize: 20,
    cursor: "pointer",
  },
};
