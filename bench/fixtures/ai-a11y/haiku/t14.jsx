import { useState } from "react";

const PRODUCTS = [
  { id: 1, name: "베이직 면 셔츠", price: 29000, image: "https://picsum.photos/id/201/400/400" },
  { id: 2, name: "데일리 크로스백", price: 45000, image: "https://picsum.photos/id/202/400/400" },
  { id: 3, name: "미니멀 스니커즈", price: 78000, image: "https://picsum.photos/id/203/400/400" },
  { id: 4, name: "울 혼방 니트", price: 52000, image: "https://picsum.photos/id/204/400/400" },
  { id: 5, name: "에코 텀블러 500ml", price: 18000, image: "https://picsum.photos/id/205/400/400" },
  { id: 6, name: "캔버스 토트백", price: 36000, image: "https://picsum.photos/id/206/400/400" },
];

const PAGE_SIZE = 4;

function formatPrice(value) {
  return value.toLocaleString("ko-KR") + "원";
}

function LikeButton({ name, liked, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={liked}
      aria-label={`${name} 좋아요`}
      style={{
        width: 40,
        height: 40,
        border: 0,
        borderRadius: "50%",
        background: "rgba(255,255,255,.9)",
        cursor: "pointer",
        fontSize: 20,
        color: liked ? "#d92d20" : "#555",
      }}
    >
      <span aria-hidden="true">{liked ? "♥" : "♡"}</span>
    </button>
  );
}

export default function ProductList() {
  const [count, setCount] = useState(PAGE_SIZE);
  const [likes, setLikes] = useState(() => new Set());

  const visible = PRODUCTS.slice(0, count);

  function toggleLike(id) {
    setLikes((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <section style={{ maxWidth: 960, margin: "48px auto", padding: "0 16px", fontFamily: "Pretendard, sans-serif" }}>
      <h2 style={{ fontSize: 24, fontWeight: 700, marginBottom: 24 }}>추천 상품</h2>
      <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 16 }}>
        {visible.map((item) => {
          const liked = likes.has(item.id);
          return (
            <li key={item.id} style={{ border: "1px solid #e5e5e5", borderRadius: 16, overflow: "hidden", background: "#fff" }}>
              <div style={{ position: "relative" }}>
                <img src={item.image} alt={item.name} style={{ display: "block", width: "100%", aspectRatio: "1 / 1", objectFit: "cover" }} />
                <div style={{ position: "absolute", right: 8, top: 8 }}>
                  <LikeButton name={item.name} liked={liked} onToggle={() => toggleLike(item.id)} />
                </div>
              </div>
              <div style={{ padding: "14px 16px 18px" }}>
                <h3 style={{ fontSize: 15, fontWeight: 600, margin: 0 }}>{item.name}</h3>
                <p style={{ marginTop: 6, fontSize: 16, fontWeight: 700 }}>{formatPrice(item.price)}</p>
              </div>
            </li>
          );
        })}
      </ul>
      {count < PRODUCTS.length && (
        <div style={{ textAlign: "center", marginTop: 32 }}>
          <button
            type="button"
            onClick={() => setCount((c) => Math.min(c + PAGE_SIZE, PRODUCTS.length))}
            style={{
              height: 48,
              padding: "0 28px",
              border: "1px solid #d0d0d0",
              borderRadius: 12,
              background: "#fff",
              fontSize: 15,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            더보기
          </button>
        </div>
      )}
    </section>
  );
}
