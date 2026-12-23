import { useEffect, useId, useState } from "react";

const API_URL = "/api/search";
const DEBOUNCE_MS = 300;

// 입력이 멈춘 뒤에만 값 갱신
function useDebouncedValue(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

export default function SearchBox() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState("idle"); // idle | loading | success | error
  const debouncedQuery = useDebouncedValue(query.trim(), DEBOUNCE_MS);
  const inputId = useId();
  const listId = useId();

  useEffect(() => {
    if (!debouncedQuery) {
      setResults([]);
      setStatus("idle");
      return;
    }

    // 이전 요청 취소 (늦게 온 응답이 덮어쓰지 않게)
    const controller = new AbortController();
    setStatus("loading");

    fetch(`${API_URL}?q=${encodeURIComponent(debouncedQuery)}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        setResults(Array.isArray(data) ? data : data.items ?? []);
        setStatus("success");
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        setResults([]);
        setStatus("error");
      });

    return () => controller.abort();
  }, [debouncedQuery]);

  return (
    <div className="search">
      <label htmlFor={inputId} className="search__label">
        검색
      </label>
      <input
        id={inputId}
        type="search"
        className="search__input"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="검색어를 입력하세요"
        autoComplete="off"
        aria-controls={listId}
      />

      <p className="search__status" role="status" aria-live="polite">
        {status === "loading" && "검색 중..."}
        {status === "error" && "검색 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요."}
        {status === "success" && results.length === 0 && "검색 결과가 없습니다."}
        {status === "success" && results.length > 0 && `검색 결과 ${results.length}건`}
      </p>

      {results.length > 0 && (
        <ul id={listId} className="search__list">
          {results.map((item) => (
            <li key={item.id} className="search__item">
              <a href={item.url}>{item.title}</a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
