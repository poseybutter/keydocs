import { useEffect, useState } from "react";

// 검색 API 주소 (예시: dummyjson 사용자 검색, 실제 API로 교체)
const API_URL = "https://dummyjson.com/users/search?q=";
const DEBOUNCE_MS = 300;

export default function SearchBox() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const keyword = query.trim();

    if (!keyword) {
      setResults([]);
      setError(null);
      return;
    }

    // 입력이 멈추고 300ms 뒤에만 호출 (글자마다 요청 방지)
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(API_URL + encodeURIComponent(keyword), {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setResults(data.users ?? []);
      } catch (err) {
        if (err.name === "AbortError") return; // 이전 요청 취소는 무시
        setError("검색 중 오류가 발생했습니다.");
        setResults([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, DEBOUNCE_MS);

    // 다음 입력이 들어오면 타이머와 요청 취소
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return (
    <div className="search">
      <label htmlFor="search-input">검색</label>
      <input
        id="search-input"
        type="search"
        value={query}
        placeholder="이름을 입력하세요"
        onChange={(e) => setQuery(e.target.value)}
        autoComplete="off"
      />

      {loading && <p role="status">검색 중...</p>}
      {error && <p role="alert">{error}</p>}

      {!loading && query.trim() && results.length === 0 && !error && (
        <p role="status">검색 결과 없음</p>
      )}

      <ul className="search__list">
        {results.map((user) => (
          <li key={user.id}>
            {user.firstName} {user.lastName} <small>{user.email}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}
