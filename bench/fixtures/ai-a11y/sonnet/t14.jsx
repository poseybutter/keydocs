import { useState } from 'react';

const PRODUCTS = Array.from({ length: 24 }, (_, i) => ({
  id: i + 1,
  name: `상품 이름 ${i + 1}`,
  price: 12000 + i * 1500,
  img: `https://picsum.photos/300/300?random=${i + 40}`,
}));

const PAGE_SIZE = 8;

function HeartIcon({ filled }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 2.6 5 6 5c2 0 3.4 1 4 2.2h4C14.6 6 16 5 18 5c3.4 0 5.1 3.4 3.6 6.8C19.500 16.400 12 21 12 21z"
        fill={filled ? '#ff3b5c' : 'none'}
        stroke={filled ? '#ff3b5c' : '#555'}
        strokeWidth="2"
      />
    </svg>
  );
}

function ProductCard({ product, liked, onToggle }) {
  return (
    <li className="card">
      <div className="card__thumb">
        <img src={product.img} alt={product.name} />
        <button
          type="button"
          className="card__like"
          aria-pressed={liked}
          aria-label={`${product.name} 좋아요`}
          onClick={() => onToggle(product.id)}
        >
          <HeartIcon filled={liked} />
        </button>
      </div>
      <p className="card__name">{product.name}</p>
      <p className="card__price">{product.price.toLocaleString()}원</p>
    </li>
  );
}

export default function ProductList() {
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [likes, setLikes] = useState(() => new Set());

  const toggleLike = (id) => {
    setLikes((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const items = PRODUCTS.slice(0, visible);

  return (
    <section className="products">
      <h2>추천 상품</h2>
      <ul className="products__list">
        {items.map((p) => (
          <ProductCard key={p.id} product={p} liked={likes.has(p.id)} onToggle={toggleLike} />
        ))}
      </ul>
      {visible < PRODUCTS.length && (
        <button type="button" className="more" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
          더보기 ({visible}/{PRODUCTS.length})
        </button>
      )}

      <style>{`
        .products { max-width: 1000px; margin: 0 auto; padding: 40px 16px; font-family: 'Pretendard', 'Malgun Gothic', sans-serif; }
        .products__list { list-style: none; margin: 20px 0; padding: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; }
        .card__thumb { position: relative; aspect-ratio: 1; border-radius: 8px; overflow: hidden; }
        .card__thumb img { width: 100%; height: 100%; object-fit: cover; }
        .card__like { position: absolute; right: 8px; top: 8px; width: 40px; height: 40px; border: 0; border-radius: 50%; background: rgba(255,255,255,.9); cursor: pointer; display: flex; align-items: center; justify-content: center; }
        .card__name { margin-top: 10px; font-weight: 600; }
        .card__price { margin-top: 4px; color: #0066ff; }
        .more { display: block; margin: 0 auto; padding: 14px 48px; border: 1px solid #222; border-radius: 28px; background: #fff; font-size: 16px; cursor: pointer; }
        @media (max-width: 768px) { .products__list { grid-template-columns: repeat(2, 1fr); } }
      `}</style>
    </section>
  );
}
