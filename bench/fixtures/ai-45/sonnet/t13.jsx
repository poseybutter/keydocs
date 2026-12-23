import { useEffect, useState } from 'react';

const API = 'https://jsonplaceholder.typicode.com/posts';

// 입력이 멈춘 뒤 delay 후 값 반영
function useDebounce(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

export default function SearchBox() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const keyword = useDebounce(query.trim());

  useEffect(() => {
    if (!keyword) {
      setResults([]);
      setError('');
      return;
    }

    // 이전 요청 취소 (늦게 온 응답이 덮어쓰는 문제 방지)
    const controller = new AbortController();
    setLoading(true);
    setError('');

    fetch(`${API}?q=${encodeURIComponent(keyword)}&_limit=10`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        setResults(data);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError('검색 중 오류가 발생했습니다.');
        setLoading(false);
      });

    return () => controller.abort();
  }, [keyword]);

  return (
    <div className="search">
      <label htmlFor="search-input" className="blind">검색어</label>
      <input
        id="search-input"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="검색어를 입력하세요"
        autoComplete="off"
      />

      <div role="status" aria-live="polite">
        {loading && <p>검색 중...</p>}
        {error && <p>{error}</p>}
        {!loading && !error && keyword && results.length === 0 && <p>검색 결과가 없습니다.</p>}
      </div>

      <ul>
        {results.map((item) => (
          <li key={item.id}>{item.title}</li>
        ))}
      </ul>
    </div>
  );
}
