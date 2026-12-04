import { useEffect, useRef, useState } from "react";

export function useOverflows() {
  const frameRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const frame = frameRef.current;
    const observer = new ResizeObserver(() => {
      setOverflows(frame !== null && frame.scrollHeight > frame.clientHeight);
    });
    for (const element of [frame, contentRef.current]) {
      if (element) {
        observer.observe(element);
      }
    }
    return () => {
      observer.disconnect();
    };
  }, []);

  return { frameRef, contentRef, overflows };
}
