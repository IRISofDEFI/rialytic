export function Skeleton() {
  return (
    <div aria-busy="true" className="p-6">
      <span className="sr-only">Loading</span>
      <div className="shimmer h-10 w-60" />
      <div className="shimmer mt-6 h-96 w-full" />
    </div>
  );
}
