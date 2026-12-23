import { useState } from 'react';

const ALL_PRODUCTS = Array.from({ length: 20 }, (_, i) => ({
  id: i + 1,
  name: `베이직 코튼 티셔츠 ${i + 1}`,
  price: 19000 + i * 1000,
  image: `https://picsum.photos/seed/product${i + 1}/400/400`,
}));

const PAGE_SIZE = 8;

function HeartIcon({ filled }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M12 21s-7.5-4.6-10-9.3C.4 8.4 2.3 4 6.3 4c2.3 0 3.8 1.3 4.7 2.6C11.9 5.3 13.4 4 15.7 4c4 0 5.9 4.4 4.3 7.7C19.5 16.4 12 21 12 21z"
        fill={filled ? '#e53935' : 'none'}
        stroke={filled ? '#e53935' : '#555'}
        strokeWidth="2"
      />
    </svg>
  );
}

function ProductCard({ product, liked, onToggleLike }) {
  return (
    <li className="product-card" style={styles.card}>
      <div style={styles.thumb}>
        <img src={product.image} alt="" style={styles.img} />
        <button
          type="button"
          onClick={() => onToggleLike(product.id)}
          aria-pressed={liked}
          aria-label={`${product.name} 좋아요`}
          style={styles.like}
        >
          <HeartIcon filled={liked} />
        </button>
      </div>
      <h3 style={styles.name}>
        <a href={`/product/${product.id}`} style={styles.link}>{product.name}</a>
      </h3>
      <p style={styles.price}>{product.price.toLocaleString()}원</p>
    </li>
  );
}

export default function ProductList() {
  const [count, setCount] = useState(PAGE_SIZE);
  const [likes, setLikes] = useState(() => new Set());

  const visible = ALL_PRODUCTS.slice(0, count);
  const hasMore = count < ALL_PRODUCTS.length;

  const toggleLike = (id) => {
    setLikes((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  return (
    <section style={styles.section}>
      <h2 style={styles.title}>신상품</h2>
      <ul style={styles.grid}>
        {visible.map((p) => (
          <ProductCard key={p.id} product={p} liked={likes.has(p.id)} onToggleLike={toggleLike} />
        ))}
      </ul>
      <p role="status" style={styles.status}>
        전체 {ALL_PRODUCTS.length}개 중 {visible.length}개 표시
      </p>
      {hasMore && (
        <div style={{ textAlign: 'center' }}>
          <button type="button" onClick={() => setCount((c) => c + PAGE_SIZE)} style={styles.more}>
            더보기
          </button>
        </div>
      )}
    </section>
  );
}

const styles = {
  section: { maxWidth: 1200, margin: '0 auto', padding: '40px 20px' },
  title: { marginBottom: 24, fontSize: 28 },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
    gap: 24,
    listStyle: 'none',
    padding: 0,
    margin: 0,
  },
  card: {},
  thumb: { position: 'relative', borderRadius: 10, overflow: 'hidden', background: '#f2f2f2' },
  img: { display: 'block', width: '100%', aspectRatio: '1', objectFit: 'cover' },
  like: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    width: 40,
    height: 40,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: 0,
    borderRadius: '50%',
    background: 'rgba(255,255,255,.9)',
    cursor: 'pointer',
  },
  name: { marginTop: 12, fontSize: 16, fontWeight: 500 },
  link: { color: '#222', textDecoration: 'none' },
  price: { marginTop: 4, fontWeight: 700 },
  status: { margin: '24px 0 12px', textAlign: 'center', color: '#666', fontSize: 14 },
  more: {
    padding: '12px 40px',
    border: '1px solid #ccc',
    borderRadius: 8,
    background: '#fff',
    fontSize: 15,
    cursor: 'pointer',
  },
};
