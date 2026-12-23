import { useState, useEffect, useCallback } from 'react';

/** 토스트 한 개: 3초 뒤 스스로 닫힘 */
function Toast({ id, message, type = 'info', duration = 3000, onClose }) {
  useEffect(() => {
    const timer = setTimeout(() => onClose(id), duration);
    return () => clearTimeout(timer);
  }, [id, duration, onClose]);

  return (
    <div className={`toast toast--${type}`} role="status">
      <span className="toast__msg">{message}</span>
      <button type="button" className="toast__close" onClick={() => onClose(id)} aria-label="알림 닫기">
        &times;
      </button>
    </div>
  );
}

/** 토스트 목록 */
export function ToastContainer({ toasts, onClose }) {
  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((t) => (
        <Toast key={t.id} {...t} onClose={onClose} />
      ))}
    </div>
  );
}

/** 사용 훅 */
export function useToast() {
  const [toasts, setToasts] = useState([]);

  const show = useCallback((message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
  }, []);

  const close = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return { toasts, show, close };
}

/** 데모 */
export default function App() {
  const { toasts, show, close } = useToast();

  return (
    <div style={{ padding: 40 }}>
      <button type="button" onClick={() => show('저장되었습니다.', 'success')}>저장</button>
      <button type="button" onClick={() => show('네트워크 오류가 발생했습니다.', 'error')}>오류</button>
      <ToastContainer toasts={toasts} onClose={close} />

      <style>{`
        .toast-container { position: fixed; left: 50%; bottom: 40px; transform: translateX(-50%); display: flex; flex-direction: column; gap: 8px; z-index: 1000; }
        .toast { display: flex; align-items: center; gap: 12px; min-width: 260px; padding: 14px 16px; border-radius: 8px; color: #fff; background: #333; box-shadow: 0 4px 12px rgba(0,0,0,.25); animation: toast-in .3s ease; }
        .toast--success { background: #1a8f4c; }
        .toast--error { background: #d93025; }
        .toast__msg { flex: 1; }
        .toast__close { border: 0; background: none; color: #fff; font-size: 20px; cursor: pointer; }
        @keyframes toast-in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
      `}</style>
    </div>
  );
}
