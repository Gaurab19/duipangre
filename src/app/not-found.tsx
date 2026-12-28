import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-x grid min-h-[60vh] place-items-center py-16 text-center">
      <div>
        <p className="eyebrow">404</p>
        <h1 className="display mt-3 text-5xl">Wrong turn</h1>
        <p className="mt-2 text-muted">That page isn&apos;t in the garage.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/" className="btn btn-primary">Home</Link>
          <Link href="/explore" className="btn">Explore bikes</Link>
        </div>
      </div>
    </div>
  );
}
