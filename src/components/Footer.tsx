import Link from "next/link";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div>
          <Link className="brand brand--footer" href="/">
            <span className="brand-mark" aria-hidden="true"><i /></span>
            <span>Origamoo</span>
          </Link>
          <p>A quiet place to think with your hands.</p>
        </div>
        <div className="footer-links">
          <Link href="/studio">3D Studio</Link>
          <Link href="/learn">Lessons</Link>
          <Link href="/#gallery">Gallery</Link>
          <Link href="/#philosophy">Our philosophy</Link>
        </div>
        <div className="footer-note">
          <span>Made for curious folders.</span>
          <span>© 2026 Origamoo</span>
        </div>
      </div>
    </footer>
  );
}
