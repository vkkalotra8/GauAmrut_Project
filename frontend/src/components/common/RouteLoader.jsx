function RouteLoader() {
  return (
    <div className="flex min-h-32 items-center justify-center" role="status" aria-label="Loading page">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-purple-600" />
    </div>
  );
}

export default RouteLoader;
