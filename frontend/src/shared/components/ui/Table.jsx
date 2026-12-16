export function Table({ children, className = '' }) {
  return (
    <div className="overflow-x-auto -mx-4 sm:mx-0">
      <div className="inline-block min-w-full align-middle">
        <table className={`w-full text-sm ${className}`}>
          {children}
        </table>
      </div>
    </div>
  );
}