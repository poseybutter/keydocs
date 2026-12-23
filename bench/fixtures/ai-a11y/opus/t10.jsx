import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const ToastContext = createContext(null);

let toastId = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message, type = 'info') => {
    const id = ++toastId;
    setToasts((prev) => [...prev, { id, message, type }]);
  }, []);

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      <div className="toast-container" role="status" aria-live="polite" style={styles.container}>
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onClose={removeToast} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastItem({ toast, onClose, duration = 3000 }) {
  const timerRef = useRef(null);

  const start = useCallback(() => {
    timerRef.current = setTimeout(() => onClose(toast.id), duration);
  }, [toast.id, onClose, duration]);

  const clear = () => clearTimeout(timerRef.current);

  useEffect(() => {
    start();
    return clear;
  }, [start]);

  return (
    <div
      className={`toast toast--${toast.type}`}
      style={{ ...styles.toast, ...styles[toast.type] }}
      onMouseEnter={clear}
      onMouseLeave={start}
    >
      <span>{toast.message}</span>
      <button type="button" onClick={() => onClose(toast.id)} aria-label="알림 닫기" style={styles.close}>
        ×
      </button>
    </div>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast는 ToastProvider 안에서 써야 합니다.');
  return ctx;
}

const styles = {
  container: {
    position: 'fixed',
    left: '50%',
    bottom: 32,
    transform: 'translateX(-50%)',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    zIndex: 1000,
  },
  toast: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    minWidth: 280,
    padding: '14px 16px 14px 20px',
    borderRadius: 10,
    color: '#fff',
    fontSize: 15,
    boxShadow: '0 6px 20px rgba(0,0,0,.15)',
  },
  info: { background: '#222' },
  success: { background: '#1a7f37' },
  error: { background: '#c62828' },
  close: {
    marginLeft: 'auto',
    width: 28,
    height: 28,
    border: 0,
    background: 'none',
    color: '#fff',
    fontSize: 20,
    cursor: 'pointer',
  },
};

// 사용 예시
export default function App() {
  return (
    <ToastProvider>
      <Demo />
    </ToastProvider>
  );
}

function Demo() {
  const showToast = useToast();
  return (
    <div style={{ padding: 40, display: 'flex', gap: 8 }}>
      <button type="button" onClick={() => showToast('저장되었습니다.', 'success')}>저장</button>
      <button type="button" onClick={() => showToast('네트워크 오류가 발생했습니다.', 'error')}>오류</button>
      <button type="button" onClick={() => showToast('새 알림이 있습니다.')}>알림</button>
    </div>
  );
}
