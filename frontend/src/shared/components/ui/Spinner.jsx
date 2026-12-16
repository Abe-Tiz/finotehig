export function Spinner({ size = 20 }) {
  return (
    <span
      className="inline-block animate-spin rounded-full border-2 border-ink-300 border-t-brand-500"
      style={{ width: size, height: size }}
      aria-label="Loading"
    />
  );
}

export default Spinner;


// export function RollingLoader() {
//   return (
//     <div className="relative w-20 h-20 flex items-center justify-center">
//       <div className="absolute inset-0 rounded-full border-4 border-brand-500/20 animate-ping" style={{ animationDuration: '2s' }} />
//       <div className="absolute w-16 h-16 rounded-full border-4 border-transparent border-t-brand-500 border-r-brand-500 animate-spin" style={{ animationDuration: '1s' }} />
//       <div className="absolute w-10 h-10 rounded-full border-4 border-transparent border-b-amber-500 border-l-amber-500 animate-spin" style={{ animationDuration: '1.5s', animationDirection: 'reverse' }} />
//       <div className="w-3 h-3 bg-brand-500 rounded-full animate-pulse" />
//     </div>
//   );
// }


// export default RollingLoader;