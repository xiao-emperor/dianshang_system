import { useEffect, useState, useRef } from 'react';

export default function GlobalLoading({ pathname }: { pathname: string }) {
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval>>(undefined);

  useEffect(() => {
    // Start loading on route change
    setVisible(true);
    setProgress(20);

    timerRef.current = setInterval(() => {
      setProgress(prev => {
        if (prev >= 90) { clearInterval(timerRef.current); return 90; }
        return prev + Math.random() * 15;
      });
    }, 150);

    // Complete after a short delay (simulating page load)
    const doneTimer = setTimeout(() => {
      clearInterval(timerRef.current);
      setProgress(100);
      setTimeout(() => { setVisible(false); setProgress(0); }, 300);
    }, 400);

    return () => { clearInterval(timerRef.current); clearTimeout(doneTimer); };
  }, [location.pathname]);

  if (!visible && progress === 0) return null;

  return (
    <div
      className="global-loading-bar"
      style={{ width: `${progress}%`, opacity: progress >= 100 ? 0 : 1 }}
    />
  );
}
