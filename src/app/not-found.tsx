import Link from "next/link";

export default function NotFound() {
  return (
    <div className="m-auto px-6 py-20 text-center">
      <h1 className="text-2xl font-bold">We couldn&apos;t find that page</h1>
      <p className="mt-2 text-mute">Check the address, or search for the token above.</p>
      <Link href="/" className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-brand px-5 font-semibold hover:bg-brand-up">
        See trending tokens
      </Link>
    </div>
  );
}
